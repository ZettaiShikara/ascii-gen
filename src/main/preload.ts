import { contextBridge, ipcRenderer, webUtils } from 'electron';

export interface SaveFileFilter {
  name: string;
  extensions: string[];
}

export interface SaveFileRequest {
  defaultName: string;
  filters: SaveFileFilter[];
  data: Uint8Array | string;
}

export interface SaveFileResult {
  canceled: boolean;
  filePath?: string;
}

export interface AppInfo {
  name: string;
  version: string;
  electron: string;
  chrome: string;
  node: string;
}

export interface OpenedModelPayload {
  name: string;
  bytes: Uint8Array;
}

export interface WallpaperAppInfo {
  found: boolean;
  exePath?: string;
  libraryDir?: string;
  store?: boolean;
}

export interface WallpaperAppsInfo {
  wallpaperEngine: WallpaperAppInfo;
  lively: WallpaperAppInfo;
}

export interface WallpaperSendPayload {
  html?: string;
  name?: string;
  previewPng?: Uint8Array;
}

export interface WallpaperSendResult {
  ok: boolean;
  applied: boolean;
  projectDir?: string;
  method: string;
  error?: string;
}

export interface LiveWallpaperSettingsPayload {
  quality: 'performance' | 'balanced' | 'high' | 'ultra';
  fpsLimit: number;
  paused: boolean;
  pauseOnBattery: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: { x: boolean; y: boolean; z: boolean };
}

export interface TraySyncPayload {
  liveActive?: boolean;
  autoRotate: boolean;
  desktopDrag: boolean;
  paused: boolean;
  soundEnabled?: boolean;
  quality: 'performance' | 'balanced' | 'high' | 'ultra';
  fpsLimit: number;
}

export interface PixabayPhotoResult {
  id: number;
  pageUrl: string;
  previewUrl: string;
  user: string;
  tags: string;
  width: number;
  height: number;
}

export interface PixabayImagePayload {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface OnlineMediaPhoto {
  id: string;
  pageUrl: string;
  previewUrl: string;
  user: string;
  tags: string;
  license: string;
}

export type OnlineMediaProvider = 'wikimedia' | 'nasa' | 'artic' | 'met' | 'cleveland' | 'openverse';

export interface AsciiGenApi {
  getPlatform: () => string;
  getAppInfo: () => Promise<AppInfo>;
  getPixabayKeyStatus: () => Promise<{ configured: boolean }>;
  savePixabayApiKey: (key: string) => Promise<void>;
  clearPixabayApiKey: () => Promise<void>;
  searchPixabayPhotos: (
    query: string,
    orientation: 'all' | 'horizontal' | 'vertical',
    imageType: 'photo' | 'illustration' | 'all',
  ) => Promise<{ total: number; photos: PixabayPhotoResult[] }>;
  downloadPixabayPhoto: (photoId: number) => Promise<PixabayImagePayload>;
  openPixabayPage: (url: string) => Promise<void>;
  searchOnlineMedia: (provider: OnlineMediaProvider, query: string) => Promise<{ total: number; photos: OnlineMediaPhoto[] }>;
  downloadOnlineMedia: (provider: OnlineMediaProvider, id: string) => Promise<PixabayImagePayload>;
  openOnlineMediaPage: (provider: OnlineMediaProvider, url: string) => Promise<void>;
  openPinterestSearch: (query: string) => Promise<void>;
  saveFile: (request: SaveFileRequest) => Promise<SaveFileResult>;
  copyText: (text: string) => Promise<void>;
  setWallpaper: (pngBytes: Uint8Array) => Promise<string>;
  notifyRendererReady: () => void;
  finishShowcase: (result: { ok: boolean; bytes?: Uint8Array; error?: string }) => Promise<void>;
  onMenuAction: (callback: (action: string) => void) => () => void;
  onOpenModelFile: (callback: (payload: OpenedModelPayload) => void) => () => void;
  quitAndInstall: () => Promise<void>;
  onUpdateDownloaded: (callback: (info: unknown) => void) => () => void;
  // Live Wallpaper Host (Windows WorkerW)
  applyLiveWallpaper: (payload: { html: string; name?: string; desktopDrag?: boolean; settings?: LiveWallpaperSettingsPayload }) => Promise<unknown>;
  pickVideoWallpaper: () => Promise<string | null>;
  applyVideoWallpaper: (payload: { path: string; desktopDrag?: boolean; sound?: boolean; settings?: LiveWallpaperSettingsPayload }) => Promise<unknown>;
  lastVideoWallpaper: () => Promise<{ path: string; name: string } | null>;
  authorizeDroppedVideo: (file: File) => Promise<string>;
  stopLiveWallpaper: () => Promise<void>;
  isLiveWallpaperActive: () => Promise<{ active: boolean }>;
  setDesktopDrag: (enabled: boolean) => Promise<{ ok: boolean; active: boolean }>;
  setLiveWallpaperSettings: (settings: LiveWallpaperSettingsPayload) => Promise<{ ok: boolean; active: boolean }>;
  setWallpaperSound: (enabled: boolean) => Promise<{ ok: boolean; active: boolean }>;
  relayoutLiveWallpaper: () => Promise<void>;
  onLiveLog: (callback: (level: string, message: string) => void) => () => void;
  openLiveHtml: (payload: { html?: string; name?: string }) => Promise<{ opened: boolean; path: string }>;
  syncTrayState: (state: TraySyncPayload) => void;
  onTrayAction: (callback: (action: string) => void) => () => void;
  detectWallpaperApps: () => Promise<WallpaperAppsInfo>;
  sendToWallpaperEngine: (payload: WallpaperSendPayload) => Promise<WallpaperSendResult>;
  sendToLively: (payload: WallpaperSendPayload) => Promise<WallpaperSendResult>;
}

const api: AsciiGenApi = {
  getPlatform: () => process.platform,
  getAppInfo: () => ipcRenderer.invoke('ascii-gen:get-app-info'),
  getPixabayKeyStatus: () => ipcRenderer.invoke('ascii-gen:pixabay-key-status'),
  savePixabayApiKey: (key) => ipcRenderer.invoke('ascii-gen:save-pixabay-key', key),
  clearPixabayApiKey: () => ipcRenderer.invoke('ascii-gen:clear-pixabay-key'),
  searchPixabayPhotos: (query, orientation, imageType) =>
    ipcRenderer.invoke('ascii-gen:search-pixabay-photos', query, orientation, imageType),
  downloadPixabayPhoto: (photoId) =>
    ipcRenderer.invoke('ascii-gen:download-pixabay-photo', photoId),
  openPixabayPage: (url) => ipcRenderer.invoke('ascii-gen:open-pixabay-page', url),
  searchOnlineMedia: (provider, query) => ipcRenderer.invoke('ascii-gen:search-online-media', provider, query),
  downloadOnlineMedia: (provider, id) => ipcRenderer.invoke('ascii-gen:download-online-media', provider, id),
  openOnlineMediaPage: (provider, url) => ipcRenderer.invoke('ascii-gen:open-online-media-page', provider, url),
  openPinterestSearch: (query) => ipcRenderer.invoke('ascii-gen:open-pinterest-search', query),
  saveFile: (request) => ipcRenderer.invoke('ascii-gen:save-file', request),
  copyText: (text) => ipcRenderer.invoke('ascii-gen:copy-text', text),
  setWallpaper: (pngBytes) => ipcRenderer.invoke('ascii-gen:set-wallpaper', pngBytes),
  notifyRendererReady: () => ipcRenderer.send('ascii-gen:renderer-ready'),
  finishShowcase: (result) => ipcRenderer.invoke('ascii-gen:finish-showcase', result),
  onMenuAction: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, action: string) => {
      if (typeof action === 'string') callback(action);
    };
    ipcRenderer.on('ascii-gen:menu-action', listener);
    return () => ipcRenderer.removeListener('ascii-gen:menu-action', listener);
  },
  onOpenModelFile: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: OpenedModelPayload,
    ) => {
      if (payload && typeof payload.name === 'string' && payload.bytes) {
        callback(payload);
      }
    };
    ipcRenderer.on('ascii-gen:open-model-file', listener);
    return () => ipcRenderer.removeListener('ascii-gen:open-model-file', listener);
  },
  quitAndInstall: () => ipcRenderer.invoke('ascii-gen:quit-and-install'),
  applyLiveWallpaper: (payload) => ipcRenderer.invoke('ascii-gen:apply-live-wallpaper', payload),
  pickVideoWallpaper: () => ipcRenderer.invoke('ascii-gen:pick-video-wallpaper'),
  applyVideoWallpaper: (payload) => ipcRenderer.invoke('ascii-gen:apply-video-wallpaper', payload),
  lastVideoWallpaper: () => ipcRenderer.invoke('ascii-gen:last-video-wallpaper'),
  authorizeDroppedVideo: (file) => ipcRenderer.invoke('ascii-gen:authorize-dropped-video', webUtils.getPathForFile(file)),
  stopLiveWallpaper: () => ipcRenderer.invoke('ascii-gen:stop-live-wallpaper'),
  isLiveWallpaperActive: () => ipcRenderer.invoke('ascii-gen:live-wallpaper-status'),
  setDesktopDrag: (enabled) => ipcRenderer.invoke('ascii-gen:set-desktop-drag', enabled),
  setLiveWallpaperSettings: (settings) =>
    ipcRenderer.invoke('ascii-gen:set-live-settings', settings),
  setWallpaperSound: (enabled) => ipcRenderer.invoke('ascii-gen:set-wallpaper-sound', enabled),
  relayoutLiveWallpaper: () => ipcRenderer.invoke('ascii-gen:relayout-live-wallpaper'),
  onUpdateDownloaded: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, info: unknown) => callback(info);
    ipcRenderer.on('ascii-gen:update-downloaded', listener);
    return () => ipcRenderer.removeListener('ascii-gen:update-downloaded', listener);
  },
  onLiveLog: (callback: (level: string, message: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, level: string, message: string) => callback(level, message);
    ipcRenderer.on('ascii-gen:live-log', listener);
    return () => ipcRenderer.removeListener('ascii-gen:live-log', listener);
  },
  openLiveHtml: (payload: { html?: string; name?: string }) => ipcRenderer.invoke('ascii-gen:open-live-html', payload),
  syncTrayState: (state) => ipcRenderer.send('ascii-gen:sync-tray', state),
  onTrayAction: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, action: string) => {
      if (typeof action === 'string') callback(action);
    };
    ipcRenderer.on('ascii-gen:tray-action', listener);
    return () => ipcRenderer.removeListener('ascii-gen:tray-action', listener);
  },
  detectWallpaperApps: () => ipcRenderer.invoke('ascii-gen:detect-wallpaper-apps'),
  sendToWallpaperEngine: (payload: WallpaperSendPayload) => ipcRenderer.invoke('ascii-gen:send-to-wallpaper-engine', payload),
  sendToLively: (payload: WallpaperSendPayload) => ipcRenderer.invoke('ascii-gen:send-to-lively', payload),
};

contextBridge.exposeInMainWorld('asciiGen', api);
