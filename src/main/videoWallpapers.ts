import { app, screen } from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  applyVideoWallpaperSet,
  getLiveWallpaperKind,
  getLiveWallpaperSettings,
  isLiveWallpaperActive,
  isSupportedVideoWallpaper,
  setLiveWallpaperSound,
  setVideoWallpaperOptions,
  stopLiveWallpaper,
  normalizeVideoWallpaperOptions,
  type VideoWallpaperEffect,
  type VideoWallpaperFit,
  type VideoWallpaperOptions,
} from './liveWallpaperHost';

export interface VideoWallpaperEntry {
  path: string;
  name: string;
}

export interface VideoWallpaperLibrarySettings {
  rotationEnabled: boolean;
  /** Minutes between two automatic video changes (1..720). */
  rotationMinutes: number;
  shuffle: boolean;
  sound: boolean;
  volume: number;
  fit: VideoWallpaperFit;
  speed: number;
  zoom: number;
  positionX: number;
  positionY: number;
  effect: VideoWallpaperEffect;
}

export interface VideoWallpaperDisplayInfo {
  id: number;
  label: string;
  primary: boolean;
  width: number;
  height: number;
  /** Explicitly assigned playlist video path, or null for the current video. */
  assignedPath: string | null;
}

export interface VideoWallpaperLibrarySnapshot {
  items: VideoWallpaperEntry[];
  currentIndex: number;
  current: VideoWallpaperEntry | null;
  settings: VideoWallpaperLibrarySettings;
  displays: VideoWallpaperDisplayInfo[];
  autoStart: boolean;
  autoStartSupported: boolean;
}

interface StoredLibrary {
  items: VideoWallpaperEntry[];
  currentIndex: number;
  settings: VideoWallpaperLibrarySettings;
  displayAssignments: Record<string, string>;
}

const DEFAULT_SETTINGS: VideoWallpaperLibrarySettings = {
  rotationEnabled: false,
  rotationMinutes: 15,
  shuffle: false,
  sound: true,
  volume: 100,
  fit: 'cover',
  speed: 1,
  zoom: 100,
  positionX: 50,
  positionY: 50,
  effect: 'none',
};

let library: StoredLibrary = {
  items: [],
  currentIndex: 0,
  settings: { ...DEFAULT_SETTINGS },
  displayAssignments: {},
};
let configPath = '';
let rotationTimer: NodeJS.Timeout | null = null;
let initialized = false;
const listeners = new Set<(snapshot: VideoWallpaperLibrarySnapshot) => void>();

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

function normalizeSettings(input: Partial<VideoWallpaperLibrarySettings> | null | undefined): VideoWallpaperLibrarySettings {
  const fit = input?.fit;
  const effect = input?.effect;
  return {
    rotationEnabled: input?.rotationEnabled === true,
    rotationMinutes: Math.round(clamp(input?.rotationMinutes, 15, 1, 720)),
    shuffle: input?.shuffle === true,
    sound: input?.sound !== false,
    volume: Math.round(clamp(input?.volume, 100, 0, 100)),
    fit: fit === 'contain' || fit === 'fill' || fit === 'cover' ? fit : 'cover',
    speed: clamp(input?.speed, 1, 0.25, 4),
    zoom: Math.round(clamp(input?.zoom, 100, 100, 200)),
    positionX: Math.round(clamp(input?.positionX, 50, 0, 100)),
    positionY: Math.round(clamp(input?.positionY, 50, 0, 100)),
    effect:
      effect === 'crt' || effect === 'crt-strong' || effect === 'glow' || effect === 'none'
        ? effect
        : 'none',
  };
}

function toVideoOptions(settings: VideoWallpaperLibrarySettings): VideoWallpaperOptions {
  return normalizeVideoWallpaperOptions({
    volume: settings.volume,
    fit: settings.fit,
    speed: settings.speed,
    zoom: settings.zoom,
    positionX: settings.positionX,
    positionY: settings.positionY,
    effect: settings.effect,
  });
}

function userWallpaperDir(): string {
  return path.join(app.getPath('userData'), 'wallpapers');
}

function samePath(a: string, b: string): boolean {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

function getAutoStartSupported(): boolean {
  return app.isPackaged;
}

export function getAutoStartEnabled(): boolean {
  try {
    return app.getLoginItemSettings().openAtLogin === true;
  } catch {
    return false;
  }
}

export function setAutoStartEnabled(enabled: boolean): boolean {
  if (!app.isPackaged) return false;
  try {
    if (enabled) {
      app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] });
    } else {
      app.setLoginItemSettings({ openAtLogin: false, args: [] });
    }
  } catch (err) {
    console.error('[videoWallpapers] auto-start update failed', err);
  }
  return getAutoStartEnabled();
}

function getDisplayInfos(): VideoWallpaperDisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  const displays = [...screen.getAllDisplays()].sort(
    (a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y,
  );
  return displays.map((display, index) => {
    const label = display.label?.trim();
    const name = display.id === primaryId ? 'Écran principal' : `Écran ${index + 1}`;
    return {
      id: display.id,
      label: `${name}${label ? ` — ${label}` : ''} (${display.size.width}×${display.size.height})`,
      primary: display.id === primaryId,
      width: display.size.width,
      height: display.size.height,
      assignedPath: library.displayAssignments[String(display.id)] ?? null,
    };
  });
}

export function getVideoLibrarySnapshot(): VideoWallpaperLibrarySnapshot {
  const current = library.items[library.currentIndex] ?? null;
  return {
    items: library.items.map((item) => ({ ...item })),
    currentIndex: library.currentIndex,
    current: current ? { ...current } : null,
    settings: { ...library.settings },
    displays: getDisplayInfos(),
    autoStart: getAutoStartEnabled(),
    autoStartSupported: getAutoStartSupported(),
  };
}

export function onVideoLibraryChanged(
  listener: (snapshot: VideoWallpaperLibrarySnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitSnapshot(): void {
  const snapshot = getVideoLibrarySnapshot();
  for (const listener of Array.from(listeners)) {
    try {
      listener(snapshot);
    } catch (err) {
      console.error('[videoWallpapers] listener failed', err);
    }
  }
}

async function saveLibrary(): Promise<void> {
  if (!configPath) configPath = path.join(app.getPath('userData'), 'video-wallpapers.json');
  try {
    await fs.mkdir(path.dirname(configPath), { recursive: true });
    await fs.writeFile(configPath, JSON.stringify(library, null, 2), 'utf8');
  } catch (err) {
    console.error('[videoWallpapers] save failed', err);
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  const stat = await fs.stat(filePath).catch(() => null);
  return Boolean(stat?.isFile());
}

async function storeVideoFile(sourcePath: string): Promise<VideoWallpaperEntry> {
  if (!isSupportedVideoWallpaper(sourcePath)) {
    throw new Error('Format vidéo non supporté. Utilise MP4, WebM, M4V, MOV ou OGV.');
  }
  const stat = await fs.stat(sourcePath).catch(() => null);
  if (!stat || !stat.isFile()) throw new Error('Fichier vidéo introuvable.');

  const videoDir = userWallpaperDir();
  await fs.mkdir(videoDir, { recursive: true });
  const safeName = path.basename(sourcePath).replace(/[^a-zA-Z0-9._-]+/g, '_') || 'wallpaper.mp4';
  const sourceAlreadyStored = path.resolve(path.dirname(sourcePath)) === path.resolve(videoDir);
  let storedPath = path.resolve(sourcePath);

  if (!sourceAlreadyStored) {
    storedPath = path.join(videoDir, safeName);
    if (await fileExists(storedPath)) {
      const ext = path.extname(safeName);
      const stem = path.basename(safeName, ext);
      storedPath = path.join(videoDir, `${stem}-${Date.now()}${ext}`);
    }
    await fs.copyFile(sourcePath, storedPath);
  }

  return { path: storedPath, name: path.basename(storedPath) };
}

async function migrateLegacyVideo(): Promise<void> {
  if (library.items.length > 0) return;
  try {
    const raw = await fs.readFile(path.join(app.getPath('userData'), 'video-wallpaper.json'), 'utf8');
    const parsed = JSON.parse(raw) as { path?: unknown; name?: unknown };
    if (typeof parsed.path !== 'string' || !(await fileExists(parsed.path))) return;
    const entry = await storeVideoFile(parsed.path);
    library.items = [entry];
    library.currentIndex = 0;
    await saveLibrary();
  } catch {
    // No legacy video wallpaper.
  }
}

export async function initVideoWallpapers(): Promise<void> {
  if (initialized) return;
  initialized = true;
  configPath = path.join(app.getPath('userData'), 'video-wallpapers.json');
  try {
    const raw = await fs.readFile(configPath, 'utf8');
    const parsed = JSON.parse(raw) as {
      items?: unknown;
      currentIndex?: unknown;
      settings?: unknown;
      displayAssignments?: unknown;
    };
    if (Array.isArray(parsed.items)) {
      const items: VideoWallpaperEntry[] = [];
      for (const value of parsed.items) {
        if (!value || typeof value !== 'object') continue;
        const entry = value as { path?: unknown; name?: unknown };
        if (typeof entry.path !== 'string' || typeof entry.name !== 'string') continue;
        if (await fileExists(entry.path)) items.push({ path: entry.path, name: entry.name });
      }
      library.items = items;
    }
    library.currentIndex = Math.max(
      0,
      Math.min(
        library.items.length - 1,
        typeof parsed.currentIndex === 'number' && Number.isFinite(parsed.currentIndex)
          ? Math.round(parsed.currentIndex)
          : 0,
      ),
    );
    if (parsed.settings && typeof parsed.settings === 'object') {
      library.settings = normalizeSettings(parsed.settings as Partial<VideoWallpaperLibrarySettings>);
    }
    if (parsed.displayAssignments && typeof parsed.displayAssignments === 'object') {
      const assignments: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed.displayAssignments)) {
        if (typeof value === 'string') assignments[key] = value;
      }
      library.displayAssignments = assignments;
    }
  } catch {
    // First run / legacy install.
  }

  await migrateLegacyVideo();
  if (library.currentIndex < 0) library.currentIndex = 0;
  restartRotationTimer();
}

function restartRotationTimer(): void {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
  if (!library.settings.rotationEnabled || library.items.length < 2) return;
  const intervalMs = Math.max(1, library.settings.rotationMinutes) * 60_000;
  rotationTimer = setInterval(() => {
    void rotateIfVideoActive();
  }, intervalMs);
  rotationTimer.unref?.();
}

async function rotateIfVideoActive(): Promise<void> {
  if (!library.settings.rotationEnabled || library.items.length < 2) return;
  if (!isLiveWallpaperActive() || getLiveWallpaperKind() !== 'video') return;
  await nextVideoWallpaper();
}

export async function applyCurrentVideo(): Promise<{
  ok: boolean;
  error?: string;
  snapshot: VideoWallpaperLibrarySnapshot;
}> {
  const current = library.items[library.currentIndex];
  if (!current) {
    return { ok: false, error: 'Aucune vidéo dans la playlist.', snapshot: getVideoLibrarySnapshot() };
  }

  const displays = screen.getAllDisplays();
  const sources = displays.map((display) => {
    const assigned = library.displayAssignments[String(display.id)];
    const assignedEntry = assigned
      ? library.items.find((item) => samePath(item.path, assigned))
      : null;
    return {
      displayId: display.id,
      videoPath: (assignedEntry ?? current).path,
    };
  });

  const result = await applyVideoWallpaperSet(sources, {
    desktopDrag: false,
    sound: library.settings.sound,
    settings: getLiveWallpaperSettings() ?? undefined,
    video: toVideoOptions(library.settings),
  });
  emitSnapshot();
  return { ok: result.ok, error: result.error, snapshot: getVideoLibrarySnapshot() };
}

export async function addVideoWallpapers(sourcePaths: string[]): Promise<{
  snapshot: VideoWallpaperLibrarySnapshot;
  added: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let added = 0;
  let firstIndex = -1;

  for (const sourcePath of sourcePaths) {
    try {
      const entry = await storeVideoFile(sourcePath);
      const existingIndex = library.items.findIndex((item) => samePath(item.path, entry.path));
      if (existingIndex >= 0) {
        if (firstIndex < 0) firstIndex = existingIndex;
        continue;
      }
      library.items.push(entry);
      added += 1;
      if (firstIndex < 0) firstIndex = library.items.length - 1;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Impossible d\'importer cette vidéo.');
    }
  }

  if (firstIndex >= 0) {
    library.currentIndex = firstIndex;
    await saveLibrary();
    await applyCurrentVideo();
    restartRotationTimer();
  } else if (errors.length > 0) {
    throw new Error(errors[0]);
  }

  return { snapshot: getVideoLibrarySnapshot(), added, errors };
}

export async function playVideoWallpaperIndex(index: number): Promise<VideoWallpaperLibrarySnapshot> {
  if (!Number.isInteger(index) || index < 0 || index >= library.items.length) {
    return getVideoLibrarySnapshot();
  }
  library.currentIndex = index;
  await saveLibrary();
  await applyCurrentVideo();
  restartRotationTimer();
  return getVideoLibrarySnapshot();
}

function randomOtherIndex(): number {
  if (library.items.length < 2) return library.currentIndex;
  let next = library.currentIndex;
  while (next === library.currentIndex) {
    next = Math.floor(Math.random() * library.items.length);
  }
  return next;
}

export async function nextVideoWallpaper(): Promise<VideoWallpaperLibrarySnapshot> {
  if (library.items.length === 0) return getVideoLibrarySnapshot();
  const next = library.settings.shuffle
    ? randomOtherIndex()
    : (library.currentIndex + 1) % library.items.length;
  library.currentIndex = next;
  await saveLibrary();
  await applyCurrentVideo();
  restartRotationTimer();
  return getVideoLibrarySnapshot();
}

export async function previousVideoWallpaper(): Promise<VideoWallpaperLibrarySnapshot> {
  if (library.items.length === 0) return getVideoLibrarySnapshot();
  const previous = library.settings.shuffle
    ? randomOtherIndex()
    : (library.currentIndex - 1 + library.items.length) % library.items.length;
  library.currentIndex = previous;
  await saveLibrary();
  await applyCurrentVideo();
  restartRotationTimer();
  return getVideoLibrarySnapshot();
}

export async function reapplyVideoWallpaper(): Promise<{
  ok: boolean;
  error?: string;
  snapshot: VideoWallpaperLibrarySnapshot;
}> {
  return applyCurrentVideo();
}

export async function removeVideoWallpaper(index: number): Promise<VideoWallpaperLibrarySnapshot> {
  if (!Number.isInteger(index) || index < 0 || index >= library.items.length) {
    return getVideoLibrarySnapshot();
  }

  const [removed] = library.items.splice(index, 1);
  let needsApply = false;
  if (library.items.length === 0) {
    library.currentIndex = 0;
    if (isLiveWallpaperActive() && getLiveWallpaperKind() === 'video') {
      await stopLiveWallpaper();
    }
  } else if (index < library.currentIndex) {
    library.currentIndex -= 1;
  } else if (index === library.currentIndex) {
    library.currentIndex = Math.min(index, library.items.length - 1);
    needsApply = true;
  }

  if (removed) {
    for (const [displayId, assignedPath] of Object.entries(library.displayAssignments)) {
      if (samePath(assignedPath, removed.path)) {
        delete library.displayAssignments[displayId];
        needsApply = true;
      }
    }
  }

  if (needsApply && library.items.length > 0) {
    await applyCurrentVideo();
  }

  await saveLibrary();
  restartRotationTimer();
  emitSnapshot();

  if (removed) {
    const videoDir = path.resolve(userWallpaperDir());
    if (path.resolve(path.dirname(removed.path)) === videoDir) {
      await fs.rm(removed.path, { force: true }).catch(() => {
        // File may still be open on a display that is switching; keep it on disk.
      });
    }
  }

  return getVideoLibrarySnapshot();
}

export async function setVideoWallpaperSettings(
  input: Partial<VideoWallpaperLibrarySettings>,
): Promise<VideoWallpaperLibrarySnapshot> {
  const previous = library.settings;
  library.settings = normalizeSettings({ ...previous, ...input });
  await saveLibrary();

  if (previous.sound !== library.settings.sound) {
    setLiveWallpaperSound(library.settings.sound);
  }
  if (isLiveWallpaperActive() && getLiveWallpaperKind() === 'video') {
    setVideoWallpaperOptions(toVideoOptions(library.settings));
  }
  if (
    previous.rotationEnabled !== library.settings.rotationEnabled ||
    previous.rotationMinutes !== library.settings.rotationMinutes ||
    previous.shuffle !== library.settings.shuffle
  ) {
    restartRotationTimer();
  }

  emitSnapshot();
  return getVideoLibrarySnapshot();
}

export async function setVideoDisplayAssignment(
  displayId: number,
  videoPath: string | null,
): Promise<VideoWallpaperLibrarySnapshot> {
  const key = String(displayId);
  if (videoPath && library.items.some((item) => samePath(item.path, videoPath))) {
    library.displayAssignments[key] = videoPath;
  } else {
    delete library.displayAssignments[key];
  }
  await saveLibrary();

  if (isLiveWallpaperActive() && getLiveWallpaperKind() === 'video') {
    await applyCurrentVideo();
  } else {
    emitSnapshot();
  }
  return getVideoLibrarySnapshot();
}

export function disposeVideoWallpapers(): void {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
  listeners.clear();
}
