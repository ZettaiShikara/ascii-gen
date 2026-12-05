import * as THREE from 'three';
import type { MediaMode } from '../state/types';
import {
  ANIMATABLE_IMAGE_EXT_REGEX,
  decodeNetpbm,
  decodeTga,
  guessImageMimeType,
  isVideoMediaFile,
  type DecodedRasterImage,
} from './mediaDecoders';

export type MediaKind = 'image' | 'video' | 'webcam';

export interface ActiveMediaSource {
  kind: MediaKind;
  label: string;
  aspect: number;
  texture: THREE.Texture;
  isAnimated?: boolean;
  animatedDataUrl?: string;
  update?: (dtSeconds: number) => void;
  seekPhase?: (phase01: number) => void | Promise<void>;
  setPlaying?: (playing: boolean) => void;
  isPlaying?: () => boolean;
  setSpeed?: (speed: number) => void;
  getPhase?: () => number;
  dispose: () => void;
}

function makeCanvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function rasterToMediaSource(label: string, raster: DecodedRasterImage): ActiveMediaSource {
  const canvas = document.createElement('canvas');
  canvas.width = raster.width;
  canvas.height = raster.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context for decoded image.');
  ctx.putImageData(
    new ImageData(new Uint8ClampedArray(raster.rgba), raster.width, raster.height),
    0,
    0,
  );
  const texture = makeCanvasTexture(canvas);
  return {
    kind: 'image',
    label,
    aspect: raster.width / Math.max(1, raster.height),
    texture,
    dispose: () => texture.dispose(),
  };
}

interface DecodedAnimFrame {
  bitmap: ImageBitmap;
  endMs: number;
}

function bufferToDataUrl(buffer: ArrayBuffer, mime: string): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

export async function createAnimatedCanvasFromBuffer(
  buffer: ArrayBuffer,
  mime: string,
): Promise<{
  texture: THREE.CanvasTexture;
  aspect: number;
  update: (dtSeconds: number) => void;
  seekPhase: (phase01: number) => void;
  setPlaying: (playing: boolean) => void;
  isPlaying: () => boolean;
  setSpeed: (speed: number) => void;
  getPhase: () => number;
  dispose: () => void;
} | null> {
  if (typeof ImageDecoder === 'undefined') return null;
  const supported = await ImageDecoder.isTypeSupported(mime).catch(() => false);
  if (!supported) return null;

  const decoder = new ImageDecoder({ data: new Uint8Array(buffer), type: mime });
  try {
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    if (!track || track.frameCount <= 1) {
      return null;
    }

    const totalFrames = track.frameCount;
    const step = Math.max(1, Math.ceil(totalFrames / 300));
    const frames: DecodedAnimFrame[] = [];
    let cumulativeMs = 0;

    for (let i = 0; i < totalFrames; i += step) {
      const result = await decoder.decode({ frameIndex: i });
      const videoFrame = result.image;
      try {
        const bitmap = await createImageBitmap(videoFrame);
        const rawDurMs =
          typeof videoFrame.duration === 'number' && videoFrame.duration > 0
            ? videoFrame.duration / 1000
            : 80;
        const durMs = Math.max(20, rawDurMs) * step;
        cumulativeMs += durMs;
        frames.push({ bitmap, endMs: cumulativeMs });
      } finally {
        videoFrame.close();
      }
    }

    if (frames.length <= 1) {
      frames.forEach((f) => f.bitmap.close());
      return null;
    }

    const first = frames[0].bitmap;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, first.width);
    canvas.height = Math.max(1, first.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      frames.forEach((f) => f.bitmap.close());
      return null;
    }

    ctx.drawImage(first, 0, 0);
    const texture = makeCanvasTexture(canvas);
    const totalMs = Math.max(20, cumulativeMs);

    let elapsedMs = 0;
    let lastFrameIdx = 0;
    let playing = true;
    let speed = 1.0;

    const drawAtMs = (ms: number) => {
      const wrapped = ((ms % totalMs) + totalMs) % totalMs;
      let idx = frames.length - 1;
      for (let i = 0; i < frames.length; i++) {
        if (wrapped < frames[i].endMs) {
          idx = i;
          break;
        }
      }
      if (idx !== lastFrameIdx) {
        lastFrameIdx = idx;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(frames[idx].bitmap, 0, 0);
        texture.needsUpdate = true;
      }
    };

    return {
      texture,
      aspect: canvas.width / Math.max(1, canvas.height),
      update: (dtSeconds) => {
        if (!playing) return;
        elapsedMs = (elapsedMs + dtSeconds * 1000 * speed) % totalMs;
        drawAtMs(elapsedMs);
      },
      seekPhase: (phase01) => {
        const clamped = ((phase01 % 1) + 1) % 1;
        elapsedMs = clamped * totalMs;
        drawAtMs(elapsedMs);
      },
      setPlaying: (next) => {
        playing = next;
      },
      isPlaying: () => playing,
      setSpeed: (spd) => {
        speed = Math.min(3, Math.max(0.25, spd));
      },
      getPhase: () => (elapsedMs / totalMs) % 1,
      dispose: () => {
        texture.dispose();
        frames.forEach((f) => f.bitmap.close());
      },
    };
  } catch {
    return null;
  } finally {
    try {
      decoder.close();
    } catch {
      // Ignore already-closed decoder
    }
  }
}

async function tryCreateAnimatedRasterSource(
  file: File,
  buffer: ArrayBuffer,
): Promise<ActiveMediaSource | null> {
  const mime = guessImageMimeType(file);
  const ctrl = await createAnimatedCanvasFromBuffer(buffer, mime);
  if (!ctrl) return null;

  // Preserve animated raster bytes (<= 6 MB) for offline HTML live wallpaper export
  const animatedDataUrl =
    buffer.byteLength <= 6 * 1024 * 1024 ? bufferToDataUrl(buffer, mime) : undefined;

  return {
    kind: 'image',
    label: `${file.name} (Anim)`,
    aspect: ctrl.aspect,
    texture: ctrl.texture,
    isAnimated: true,
    animatedDataUrl,
    update: ctrl.update,
    seekPhase: ctrl.seekPhase,
    setPlaying: ctrl.setPlaying,
    isPlaying: ctrl.isPlaying,
    setSpeed: ctrl.setSpeed,
    getPhase: ctrl.getPhase,
    dispose: ctrl.dispose,
  };
}

/**
 * Loads a still or animated image (GIF/WebP/APNG/AVIF/SVG/TGA/PPM/PNG/JPG/BMP/ICO).
 */
export async function createImageMediaSource(file: File): Promise<ActiveMediaSource> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.tga')) {
    return rasterToMediaSource(file.name, decodeTga(await file.arrayBuffer()));
  }

  if (/\.(ppm|pgm|pbm)$/i.test(lower)) {
    return rasterToMediaSource(file.name, decodeNetpbm(await file.arrayBuffer()));
  }

  if (ANIMATABLE_IMAGE_EXT_REGEX.test(lower) || /^image\/(gif|webp|apng|png|avif)$/i.test(file.type)) {
    const buffer = await file.arrayBuffer();
    const animated = await tryCreateAnimatedRasterSource(file, buffer);
    if (animated) return animated;
  }

  const objectUrl = URL.createObjectURL(file);
  const img = new Image();

  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Failed to decode image "${file.name}".`));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);
  const aspect = natW / natH;

  // Rasterize vector SVGs onto a crisp high-res canvas so dense ASCII grids stay sharp
  if (lower.endsWith('.svg') || file.type === 'image/svg+xml') {
    const targetMax = 1280;
    const w = aspect >= 1 ? targetMax : Math.max(1, Math.round(targetMax * aspect));
    const h = aspect >= 1 ? Math.max(1, Math.round(targetMax / aspect)) : targetMax;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
      const texture = makeCanvasTexture(canvas);
      return {
        kind: 'image',
        label: file.name,
        aspect,
        texture,
        dispose: () => texture.dispose(),
      };
    }
  }

  const texture = new THREE.Texture(img);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return {
    kind: 'image',
    label: file.name,
    aspect,
    texture,
    dispose: () => {
      texture.dispose();
    },
  };
}

/**
 * Loads a video File into a looping muted VideoTexture with safe resource cleanup.
 */
export async function createVideoMediaSource(file: File): Promise<ActiveMediaSource> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  video.src = objectUrl;

  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanupListeners();
      resolve();
    };
    const onError = () => {
      cleanupListeners();
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load video "${file.name}".`));
    };
    const cleanupListeners = () => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
    };
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
  });

  await video.play().catch(() => {
    // Autoplay may resolve asynchronously; muted playback is allowed in Electron
  });

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const aspect = video.videoWidth > 0 && video.videoHeight > 0
    ? video.videoWidth / video.videoHeight
    : 16 / 9;

  return {
    kind: 'video',
    label: file.name,
    aspect,
    texture,
    isAnimated: true,
    seekPhase: async (phase01) => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const target = Math.min(video.duration - 0.001, Math.max(0, (((phase01 % 1) + 1) % 1) * video.duration));
      if (Math.abs(video.currentTime - target) < 0.002) {
        texture.needsUpdate = true;
        return;
      }
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          video.removeEventListener('seeked', finish);
          window.clearTimeout(timer);
          texture.needsUpdate = true;
          resolve();
        };
        const timer = window.setTimeout(finish, 400);
        video.addEventListener('seeked', finish, { once: true });
        video.currentTime = target;
      });
    },
    setPlaying: (playing) => {
      if (playing) void video.play().catch(() => {});
      else video.pause();
    },
    isPlaying: () => !video.paused,
    setSpeed: (spd) => {
      video.playbackRate = Math.min(3, Math.max(0.25, spd));
    },
    getPhase: () => (video.duration > 0 ? (video.currentTime / video.duration) % 1 : 0),
    dispose: () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      texture.dispose();
    },
  };
}

export async function createMediaSource(file: File): Promise<ActiveMediaSource> {
  return isVideoMediaFile(file)
    ? createVideoMediaSource(file)
    : createImageMediaSource(file);
}

/**
 * Starts the user's webcam and streams frames into a VideoTexture.
 * Always stops all MediaStream tracks when disposed.
 */
export async function createWebcamMediaSource(): Promise<ActiveMediaSource> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Webcam API is unavailable in this environment.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  });

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = stream;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
        resolve();
      };
      const onError = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
        reject(new Error('Could not read frames from webcam stream.'));
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);
    });
    await video.play();
  } catch (err) {
    stream.getTracks().forEach((track) => track.stop());
    throw err;
  }

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const aspect = video.videoWidth > 0 && video.videoHeight > 0
    ? video.videoWidth / video.videoHeight
    : 16 / 9;

  return {
    kind: 'webcam',
    label: 'Live Webcam',
    aspect,
    texture,
    dispose: () => {
      video.pause();
      video.srcObject = null;
      stream.getTracks().forEach((track) => track.stop());
      texture.dispose();
    },
  };
}

/**
 * Builds either a direct flat plane or a subdivided 3D relief mesh for a media texture.
 */
export function buildMediaMesh(
  source: ActiveMediaSource,
  mode: MediaMode,
  reliefDepth: number,
): THREE.Mesh {
  const maxWidth = 3.2;
  const maxHeight = 2.4;
  let width = maxWidth;
  let height = width / Math.max(0.1, source.aspect);
  if (height > maxHeight) {
    height = maxHeight;
    width = height * source.aspect;
  }

  if (mode === 'relief') {
    const segX = Math.round(140 * Math.min(1.4, Math.max(0.7, source.aspect)));
    const segY = 140;
    const geometry = new THREE.PlaneGeometry(width, height, segX, segY);
    const material = new THREE.MeshStandardMaterial({
      map: source.texture,
      displacementMap: source.texture,
      displacementScale: reliefDepth,
      roughness: 0.45,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = -reliefDepth * 0.35;
    return mesh;
  }

  const geometry = new THREE.PlaneGeometry(width, height, 1, 1);
  const material = new THREE.MeshBasicMaterial({
    map: source.texture,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geometry, material);
}
