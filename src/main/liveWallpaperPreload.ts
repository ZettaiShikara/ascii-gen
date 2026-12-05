import { contextBridge, ipcRenderer } from 'electron';

interface LiveWallpaperRuntimeSettings {
  quality: string;
  fpsLimit: number;
  paused: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: { x: boolean; y: boolean; z: boolean };
}

let settingsListener: ((settings: LiveWallpaperRuntimeSettings) => void) | null = null;
let pendingSettings: LiveWallpaperRuntimeSettings | null = null;

ipcRenderer.on('ascii-gen:live-settings', (_event, settings: LiveWallpaperRuntimeSettings) => {
  if (!settings || typeof settings !== 'object') return;
  if (settingsListener) settingsListener(settings);
  else pendingSettings = settings;
});

/**
 * Preload for the hosted live-wallpaper page. Exposes a minimal, read-only
 * bridge so the standalone player can receive desktop drag deltas and live
 * quality/FPS settings without enabling Node integration in the wallpaper
 * document.
 */
contextBridge.exposeInMainWorld('asciiDesktopHost', {
  onDrag(callback: (dx: number, dy: number) => void): void {
    ipcRenderer.on('ascii-gen:desktop-drag', (_event, dx: number, dy: number) => {
      if (typeof dx === 'number' && typeof dy === 'number') callback(dx, dy);
    });
  },
  onDragEnd(callback: () => void): void {
    ipcRenderer.on('ascii-gen:desktop-drag-end', () => callback());
  },
  onSettings(callback: (settings: LiveWallpaperRuntimeSettings) => void): void {
    settingsListener = callback;
    if (pendingSettings) {
      const settings = pendingSettings;
      pendingSettings = null;
      callback(settings);
    }
  },
});
