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

export interface WallpaperSendResult {
  ok: boolean;
  applied: boolean;
  projectDir?: string;
  method: string;
  error?: string;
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
  onLiveLog: (callback: (level: string, message: string) => void) => () => void;
  openLiveHtml: (payload: { html?: string; name?: string }) => Promise<{ opened: boolean; path: string }>;
  detectWallpaperApps: () => Promise<WallpaperAppsInfo>;
  sendToWallpaperEngine: (payload: WallpaperSendPayload) => Promise<WallpaperSendResult>;
  sendToLively: (payload: WallpaperSendPayload) => Promise<WallpaperSendResult>;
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
  syncTrayState: (state: TraySyncPayload) => void;
  onTrayAction: (callback: (action: string) => void) => () => void;
}

declare global {
  interface Window {
    asciiGen?: AsciiGenApi;
  }
}

export {};
