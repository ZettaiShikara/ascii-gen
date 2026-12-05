import type { AsciiEngine } from '../engine/AsciiEngine';
import type { AsciiState } from '../state/types';
import { applyDesktopWallpaper, saveWithDialog } from './exportService';
import { exportRotationVideo, type VideoFormat } from './videoExporter';
import { buildStandaloneLiveWallpaperHtml } from './htmlExporter';

export type WallpaperOutput = 'windows-png' | 'png' | 'mp4' | 'webm' | 'html';

export interface WallpaperEngineOptions {
  width: number;
  height: number;
  /** `windows-png` renders + applies static wallpaper; others render/save. */
  output?: WallpaperOutput;
  /** frames for animated outputs */
  frames?: number;
  fps?: number;
  /** default filename */
  name?: string;
  /** video encode quality for mp4/webm outputs */
  quality?: 'balanced' | 'high' | 'ultra' | 'max';
}

function wallpaperDims(state: AsciiState, width?: number, height?: number): { width: number; height: number } {
  return {
    width: Math.round(Math.min(7680, Math.max(320, width ?? state.wallpaper.width ?? 1920))),
    height: Math.round(Math.min(7680, Math.max(320, height ?? state.wallpaper.height ?? 1080))),
  };
}

/**
 * Wallpaper Engine: render the *current* source (image / video frame / 3D scene / animated scene)
 * at wallpaper resolution, then either apply static wallpaper to Windows or export PNG/MP4/WebM/HTML.
 */
export class WallpaperEngine {
  constructor(
    private readonly engine: AsciiEngine,
    private readonly state: AsciiState,
  ) {}

  /** Current wallpaper dimensions (rounded/clamped). */
  dims(width?: number, height?: number): { width: number; height: number } {
    return wallpaperDims(this.state, width, height);
  }

  /** Render a high-res opaque PNG of the current source. */
  async renderPng(width?: number, height?: number): Promise<Uint8Array> {
    const { width: w, height: h } = this.dims(width, height);
    return this.engine.renderOffscreenPngBytes(w, h, true);
  }

  /** Render + apply static wallpaper to Windows. Returns output path. */
  async applyWindowsWallpaper(width?: number, height?: number): Promise<string> {
    const png = await this.renderPng(width, height);
    return applyDesktopWallpaper(png);
  }

  /** Render PNG + show save dialog. */
  async savePng(name = 'ascii-wallpaper.png', width?: number, height?: number): Promise<{ canceled: boolean; filePath?: string }> {
    const { width: w, height: h } = this.dims(width, height);
    const bytes = await this.renderPng(w, h);
    return saveWithDialog(name, [{ name: 'PNG Image', extensions: ['png'] }], bytes);
  }

  /** Render a seamless looping video wallpaper + show save dialog. */
  async saveVideo(
    format: VideoFormat = 'mp4',
    width?: number,
    height?: number,
    opts: { frames?: number; fps?: number; name?: string; quality?: 'balanced' | 'high' | 'ultra' | 'max' } = {},
  ): Promise<{ canceled: boolean; filePath?: string }> {
    const { width: w, height: h } = this.dims(width, height);
    const bytes = await exportRotationVideo(this.engine, {
      format,
      width: w,
      height: h,
      frames: opts.frames ?? 90,
      fps: opts.fps ?? 30,
      axes: this.state.rotateAxes,
      direction: this.state.autoRotateSpeed,
      quality: opts.quality ?? 'high',
    });
    const name = opts.name ?? `ascii-wallpaper.${format}`;
    return saveWithDialog(name, [{ name: format === 'mp4' ? 'MP4 Video' : 'WebM Video', extensions: [format] }], bytes);
  }

  /** Render a standalone offline `.html` live wallpaper + show save dialog. */
  async saveHtml(name = 'ascii-live-wallpaper.html', width?: number, height?: number): Promise<{ canceled: boolean; filePath?: string }> {
    void width;
    void height;
    const html = await buildStandaloneLiveWallpaperHtml(this.engine, this.state);
    return saveWithDialog(name, [{ name: 'HTML Live Wallpaper', extensions: ['html'] }], html);
  }

  /** One entry: customize first (caller mutates state), then "make wallpaper". */
  async makeWallpaper(options: WallpaperEngineOptions = { width: 1920, height: 1080 }): Promise<unknown> {
    const output = options.output ?? 'windows-png';
    const { width, height } = this.dims(options.width, options.height);
    switch (output) {
      case 'windows-png':
        return this.applyWindowsWallpaper(width, height);
      case 'png':
        return this.savePng(options.name, width, height);
      case 'mp4':
        return this.saveVideo('mp4', width, height, { frames: options.frames, fps: options.fps, name: options.name, quality: options.quality ?? 'high' });
      case 'webm':
        return this.saveVideo('webm', width, height, { frames: options.frames, fps: options.fps, name: options.name, quality: options.quality ?? 'balanced' });
      case 'html':
        return this.saveHtml(options.name, width, height);
    }
  }
}

export function createWallpaperEngine(engine: AsciiEngine, state: AsciiState): WallpaperEngine {
  return new WallpaperEngine(engine, state);
}
