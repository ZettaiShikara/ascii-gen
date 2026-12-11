import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  screen,
  session,
  shell,
} from 'electron';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { autoUpdater } from 'electron-updater';
import { extractModelPathFromArgv } from './fileArgs';
import {
  applyLiveWallpaper,
  applyLiveWallpaperFromHtml,
  applyVideoWallpaper,
  isLiveWallpaperActive,
  isSupportedVideoWallpaper,
  isLiveWallpaperContents,
  relayoutLiveWallpaper,
  setDesktopDragEnabled,
  setLiveWallpaperSettings,
  setLiveWallpaperSound,
  setupWallpaperSession,
  stopLiveWallpaper,
  type LiveWallpaperSettingsInput,
} from './liveWallpaperHost';
import { detectWallpaperApps, sendToLively, sendToWallpaperEngine } from './wallpaperApps';
import { buildAppMenu, type MenuAction } from './menu';
import {
  destroyTray,
  loadTrayPrefs,
  notifyMinimizedToTray,
  saveTrayPrefs,
  setupTray,
  updateTrayState,
  type TrayAction,
  type TrayPrefs,
  type TraySyncState,
} from './tray';
import { loadWindowState, saveWindowState, type WindowBoundsState } from './windowState';
import {
  clearPixabayApiKey,
  downloadPixabayPhoto,
  getPixabayApiKeyStatus,
  openPixabayPage,
  savePixabayApiKey,
  searchPixabayPhotos,
} from './pixabay';

const execFileAsync = promisify(execFile);

const isDev = process.argv.includes('--dev');
const DEV_URL = 'http://127.0.0.1:5173';
const showcaseArg = process.argv.find((a) => a.startsWith('--render-showcase='));
const showcaseOutPath = showcaseArg
  ? path.resolve(showcaseArg.slice('--render-showcase='.length))
  : null;
const showcasePresetArg = process.argv.find((a) => a.startsWith('--showcase-preset='));
const showcasePresetId = showcasePresetArg
  ? showcasePresetArg.slice('--showcase-preset='.length)
  : 'builtin-anim-sakura-lotus';
const showcaseSceneArg = process.argv.find((a) => a.startsWith('--showcase-scene='));
const showcaseSceneId = showcaseSceneArg
  ? showcaseSceneArg.slice('--showcase-scene='.length)
  : '';

let mainWindow: BrowserWindow | null = null;
let aboutWindow: BrowserWindow | null = null;
let rendererReady = false;
let pendingModelPath: string | null = extractModelPathFromArgv(process.argv);
let pendingTrayAction: TrayAction | null = null;
let isQuitting = false;
let trayPrefs: TrayPrefs = { closeToTray: true };

const gotSingleInstanceLock = showcaseOutPath ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function isAllowedNavigationUrl(targetUrl: string): boolean {
  if (isDev) {
    try {
      return new URL(targetUrl).origin === new URL(DEV_URL).origin;
    } catch {
      return false;
    }
  }
  const distIndexUrl = pathToFileURL(
    path.join(__dirname, '..', 'dist-renderer', 'index.html'),
  ).href;
  return targetUrl === distIndexUrl || targetUrl.startsWith(`${distIndexUrl}?`);
}

function setupWebContentsSecurity(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event, navigationUrl) => {
      // The standalone live-wallpaper host loads a generated .html off app:// / file://; don't block it.
      if (isLiveWallpaperContents(contents)) return;
      if (!isAllowedNavigationUrl(navigationUrl)) {
        event.preventDefault();
      }
    });
  });
}

function setupContentSecurityPolicy(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = isDev
      ? "default-src 'self' http://127.0.0.1:5173 ws://127.0.0.1:5173; script-src 'self' 'unsafe-inline' http://127.0.0.1:5173; style-src 'self' 'unsafe-inline' http://127.0.0.1:5173; img-src 'self' data: blob: http://127.0.0.1:5173 https://cdn.pixabay.com; font-src 'self' data: http://127.0.0.1:5173; media-src 'self' blob:; connect-src 'self' blob: http://127.0.0.1:5173 ws://127.0.0.1:5173; object-src 'none'; base-uri 'self'; frame-ancestors 'none';"
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://cdn.pixabay.com; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';";

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

// Only webcam access (and reading our own clipboard contents) is needed; deny everything else.
const ALLOWED_PERMISSIONS = new Set<string>([
  'media',
  'clipboard-read',
  'clipboard-sanitized-write',
]);

function setupPermissions(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission));
  });
  // Electron performs a check before a request; mirror the same policy or it defaults to allow.
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return ALLOWED_PERMISSIONS.has(permission);
  });
}

async function applyWindowsWallpaper(imagePath: string): Promise<void> {
  if (process.platform !== 'win32') {
    throw new Error('Setting desktop wallpaper is supported on Windows only.');
  }

  // Write a temp script and pass the path as a separate argv; no string interpolation into PowerShell.
  const psScript = `param([string]$Path, [string]$WallpaperStyle, [string]$TileWallpaper)
$ErrorActionPreference = 'Stop'
Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value $WallpaperStyle
Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value $TileWallpaper
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WallpaperNative {
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool SystemParametersInfoW(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
$ok = [WallpaperNative]::SystemParametersInfoW(0x0014, 0, $Path, 0x0003)
if (-not $ok) {
  throw "SystemParametersInfoW failed with Win32 error $([Runtime.InteropServices.Marshal]::GetLastWin32Error())"
}
`;

  const scriptPath = path.join(app.getPath('temp'), `ascii-gen-wallpaper-${process.pid}.ps1`);
  await fs.writeFile(scriptPath, psScript, 'utf8');
  try {
    await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy', 'Bypass',
        '-File', scriptPath,
        '-Path', imagePath,
        '-WallpaperStyle', '10',
        '-TileWallpaper', '0',
      ],
      { windowsHide: true },
    );
  } finally {
    await fs.rm(scriptPath, { force: true }).catch(() => {});
  }
}

async function deliverModelFile(filePath: string): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) return;
    const buffer = await fs.readFile(filePath);
    mainWindow.webContents.send('ascii-gen:open-model-file', {
      name: path.basename(filePath),
      bytes: new Uint8Array(buffer),
    });
  } catch (err) {
    console.error('Failed to open associated model file:', err);
  }
}

function openAboutWindow(): void {
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    aboutWindow.focus();
    return;
  }

  aboutWindow = new BrowserWindow({
    width: 420,
    height: 310,
    resizable: false,
    minimizable: false,
    maximizable: false,
    parent: mainWindow ?? undefined,
    modal: Boolean(mainWindow),
    autoHideMenuBar: true,
    backgroundColor: '#090c10',
    title: 'About ASCII Gen',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  aboutWindow.setMenu(null);

  aboutWindow.on('closed', () => {
    aboutWindow = null;
  });

  if (isDev) {
    void aboutWindow.loadURL(`${DEV_URL}/?window=about`);
  } else {
    void aboutWindow.loadFile(path.join(__dirname, '..', 'dist-renderer', 'index.html'), {
      query: { window: 'about' },
    });
  }
}

// electron-updater: check for updates on a packaged build; failures are non-fatal.
function setupAutoUpdater(): void {
  if (isDev || showcaseOutPath) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  // Don't spam logs; keep the app resilient offline.
  autoUpdater.on('error', (err) => console.error('autoUpdater error:', err?.message ?? err));

  const notify = (channel: string, payload?: unknown) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
  };
  autoUpdater.on('checking-for-update', () => notify('ascii-gen:update-checking'));
  autoUpdater.on('update-available', (info) => notify('ascii-gen:update-available', info));
  autoUpdater.on('update-not-available', (info) => notify('ascii-gen:update-not-available', info));
  autoUpdater.on('download-progress', (progress) => notify('ascii-gen:update-progress', progress));
  autoUpdater.on('update-downloaded', (info) => notify('ascii-gen:update-downloaded', info));

  void autoUpdater.checkForUpdates().catch((err) => console.error('checkForUpdates failed:', err?.message ?? err));
}

function sendMenuAction(action: MenuAction): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('ascii-gen:menu-action', action);
  }
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    void createMainWindow().then((win) => {
      win.show();
      win.focus();
    });
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function dispatchTrayAction(action: TrayAction): void {
  if (action === 'quit') {
    isQuitting = true;
    app.quit();
    return;
  }
  if (
    action === 'apply-live-wallpaper' ||
    action === 'open-wallpaper-tab' ||
    action === 'stop-live-wallpaper'
  ) {
    showMainWindow();
  }
  if (!mainWindow || mainWindow.isDestroyed() || !rendererReady) {
    pendingTrayAction = action;
    showMainWindow();
    return;
  }
  mainWindow.webContents.send('ascii-gen:tray-action', action);
}

function setupAppTray(): void {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.ico')
    : path.join(app.getAppPath(), 'build', 'icon.ico');
  setupTray({
    iconPath,
    showWindow: showMainWindow,
    getCloseToTray: () => trayPrefs.closeToTray,
    setCloseToTray: (value) => {
      trayPrefs = { ...trayPrefs, closeToTray: value };
      void saveTrayPrefs(trayPrefs);
    },
    onQuit: () => {
      isQuitting = true;
      app.quit();
    },
    onAction: dispatchTrayAction,
  });
}

function isTrustedSender(event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent): boolean {
  const sender = event.sender;
  return (
    (!!mainWindow && !mainWindow.isDestroyed() && sender === mainWindow.webContents) ||
    (!!aboutWindow && !aboutWindow.isDestroyed() && sender === aboutWindow.webContents)
  );
}

function registerIpcHandlers(): void {
  ipcMain.handle('ascii-gen:get-app-info', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return {
      name: app.getName(),
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
    };
  });

  ipcMain.handle('ascii-gen:pixabay-key-status', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return getPixabayApiKeyStatus();
  });

  ipcMain.handle('ascii-gen:save-pixabay-key', async (event, key: unknown) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (typeof key !== 'string') throw new Error('Expected a Pixabay API key.');
    await savePixabayApiKey(key);
  });

  ipcMain.handle('ascii-gen:clear-pixabay-key', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    await clearPixabayApiKey();
  });

  ipcMain.handle('ascii-gen:search-pixabay-photos', async (event, query: unknown, orientation: unknown, imageType: unknown) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (typeof query !== 'string' || typeof orientation !== 'string' || typeof imageType !== 'string') {
      throw new Error('Invalid Pixabay search request.');
    }
    return searchPixabayPhotos(query, orientation, imageType);
  });

  ipcMain.handle('ascii-gen:download-pixabay-photo', async (event, photoId: unknown) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (typeof photoId !== 'number') throw new Error('Invalid Pixabay photo.');
    return downloadPixabayPhoto(photoId);
  });

  ipcMain.handle('ascii-gen:open-pixabay-page', async (event, url: unknown) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (typeof url !== 'string') throw new Error('Invalid Pixabay link.');
    await openPixabayPage(url);
  });

  ipcMain.on('ascii-gen:renderer-ready', (event) => {
    if (event.sender !== mainWindow?.webContents) return;
    rendererReady = true;
    if (pendingModelPath) {
      const target = pendingModelPath;
      pendingModelPath = null;
      void deliverModelFile(target);
    }
    if (pendingTrayAction) {
      const action = pendingTrayAction;
      pendingTrayAction = null;
      mainWindow?.webContents.send('ascii-gen:tray-action', action);
    }
  });

  ipcMain.handle(
    'ascii-gen:save-file',
    async (
      event,
      request: {
        defaultName?: string;
        filters?: Array<{ name: string; extensions: string[] }>;
        data?: Uint8Array | string;
      },
    ) => {
      if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
      const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow ?? undefined;
      const defaultName =
        typeof request?.defaultName === 'string' && request.defaultName
          ? path.basename(request.defaultName)
          : 'export.png';
      const filters = Array.isArray(request?.filters) ? request.filters : [];

      const dialogOptions = { defaultPath: defaultName, filters };
      const dialogResult = win
        ? await dialog.showSaveDialog(win, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions);

      if (dialogResult.canceled || !dialogResult.filePath) {
        return { canceled: true };
      }

      if (typeof request?.data === 'string') {
        await fs.writeFile(dialogResult.filePath, request.data, 'utf8');
      } else if (request?.data instanceof Uint8Array || ArrayBuffer.isView(request?.data)) {
        const bytes = Buffer.from(
          request.data.buffer,
          request.data.byteOffset,
          request.data.byteLength,
        );
        await fs.writeFile(dialogResult.filePath, bytes);
      } else {
        throw new Error('Invalid export payload.');
      }

      return { canceled: false, filePath: dialogResult.filePath };
    },
  );

  ipcMain.handle('ascii-gen:copy-text', async (event, text: string) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (typeof text !== 'string') {
      throw new Error('Expected string payload for clipboard.');
    }
    clipboard.writeText(text);
  });

  ipcMain.handle('ascii-gen:set-wallpaper', async (event, pngBytes: Uint8Array) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    if (!(pngBytes instanceof Uint8Array) && !ArrayBuffer.isView(pngBytes)) {
      throw new Error('Expected PNG byte array for wallpaper.');
    }
    const wallpaperDir = app.getPath('userData');
    await fs.mkdir(wallpaperDir, { recursive: true });
    const targetPath = path.join(wallpaperDir, 'ascii-gen-wallpaper.png');
    const buf = Buffer.from(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
    await fs.writeFile(targetPath, buf);
    await applyWindowsWallpaper(targetPath);
    return targetPath;
  });

  // Live Wallpaper Host (Windows WorkerW). Apply generated standalone .html / stop / status.
  ipcMain.handle('ascii-gen:apply-live-wallpaper', async (event, payload: { html?: string; htmlPath?: string; name?: string; desktopDrag?: boolean; settings?: LiveWallpaperSettingsInput }) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const options = { desktopDrag: payload?.desktopDrag, settings: payload?.settings };
    if (payload?.htmlPath) return applyLiveWallpaper(payload.htmlPath, options);
    if (typeof payload?.html === 'string') return applyLiveWallpaperFromHtml(payload.html, payload.name, options);
    throw new Error('Provide html or htmlPath.');
  });

  // Video wallpapers: pick a local MP4/WebM and host it directly on the desktop.
  ipcMain.handle('ascii-gen:pick-video-wallpaper', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const filters = [
      { name: 'Vidéos', extensions: ['mp4', 'webm', 'm4v', 'mov', 'ogv'] },
      { name: 'Tous les fichiers', extensions: ['*'] },
    ];
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, { title: 'Choisir un wallpaper vidéo', properties: ['openFile'], filters })
      : await dialog.showOpenDialog({ title: 'Choisir un wallpaper vidéo', properties: ['openFile'], filters });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('ascii-gen:apply-video-wallpaper', async (event, payload: { path?: string; desktopDrag?: boolean; sound?: boolean; settings?: LiveWallpaperSettingsInput }) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const sourcePath = typeof payload?.path === 'string' ? payload.path : '';
    if (!sourcePath) throw new Error('No video file provided.');
    if (!isSupportedVideoWallpaper(sourcePath)) {
      throw new Error('Format vidéo non supporté. Utilise MP4, WebM, M4V, MOV ou OGV.');
    }
    const stat = await fs.stat(sourcePath).catch(() => null);
    if (!stat || !stat.isFile()) throw new Error('Fichier vidéo introuvable.');

    // Keep a stable copy in userData so the wallpaper survives a moved Downloads folder.
    const videoDir = path.join(app.getPath('userData'), 'wallpapers');
    await fs.mkdir(videoDir, { recursive: true });
    const safeName = path.basename(sourcePath).replace(/[^a-zA-Z0-9._-]+/g, '_') || 'wallpaper.mp4';
    let storedPath = path.resolve(sourcePath);
    const sourceAlreadyStored = path.resolve(path.dirname(sourcePath)) === path.resolve(videoDir);
    if (!sourceAlreadyStored) {
      // Never overwrite a file that the running wallpaper may still have open.
      storedPath = path.join(videoDir, safeName);
      const existing = await fs.stat(storedPath).catch(() => null);
      if (existing) {
        const ext = path.extname(safeName);
        const stem = path.basename(safeName, ext);
        storedPath = path.join(videoDir, `${stem}-${Date.now()}${ext}`);
      }
      await fs.copyFile(sourcePath, storedPath);
    }
    const storedName = path.basename(storedPath);

    try {
      await fs.writeFile(
        path.join(app.getPath('userData'), 'video-wallpaper.json'),
        JSON.stringify({ path: storedPath, name: storedName, updatedAt: Date.now() }, null, 2),
        'utf8',
      );
    } catch {
      // persistence is best-effort; the wallpaper still applies
    }

    const result = await applyVideoWallpaper(storedPath, {
      desktopDrag: false,
      settings: payload?.settings,
      sound: typeof payload?.sound === 'boolean' ? payload.sound : undefined,
    });
    return { ...result, videoPath: storedPath, name: storedName };
  });

  ipcMain.handle('ascii-gen:last-video-wallpaper', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    try {
      const raw = await fs.readFile(path.join(app.getPath('userData'), 'video-wallpaper.json'), 'utf8');
      const parsed = JSON.parse(raw) as { path?: unknown; name?: unknown };
      if (typeof parsed.path !== 'string' || typeof parsed.name !== 'string') return null;
      const stat = await fs.stat(parsed.path).catch(() => null);
      if (!stat || !stat.isFile()) return null;
      return { path: parsed.path, name: parsed.name };
    } catch {
      return null;
    }
  });

  ipcMain.handle('ascii-gen:stop-live-wallpaper', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    await stopLiveWallpaper();
  });

  ipcMain.handle('ascii-gen:live-wallpaper-status', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return { active: isLiveWallpaperActive() };
  });

  ipcMain.handle('ascii-gen:set-desktop-drag', async (event, enabled: boolean) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const active = await setDesktopDragEnabled(enabled === true);
    return { ok: true, active };
  });

  // Live quality/FPS/pause/motion updates (no wallpaper rebuild needed).
  ipcMain.handle('ascii-gen:set-live-settings', (event, settings: LiveWallpaperSettingsInput) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return setLiveWallpaperSettings(settings);
  });

  // Mute/unmute the hosted wallpaper without rebuilding it.
  ipcMain.handle('ascii-gen:set-wallpaper-sound', (event, enabled: boolean) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return setLiveWallpaperSound(enabled === true);
  });

  // The renderer owns the autosaved state; mirror the wallpaper-related flags
  // into the tray menu checkboxes.
  ipcMain.on('ascii-gen:sync-tray', (event, state: TraySyncState) => {
    if (!isTrustedSender(event)) return;
    if (!state || typeof state !== 'object') return;
    const quality =
      state.quality === 'performance' ||
      state.quality === 'balanced' ||
      state.quality === 'high' ||
      state.quality === 'ultra'
        ? state.quality
        : 'balanced';
    updateTrayState({
      liveActive: state.liveActive === true,
      autoRotate: state.autoRotate !== false,
      desktopDrag: state.desktopDrag !== false,
      paused: state.paused === true,
      soundEnabled: state.soundEnabled !== false,
      quality,
      fpsLimit:
        typeof state.fpsLimit === 'number' && Number.isFinite(state.fpsLimit)
          ? state.fpsLimit
          : 60,
    });
  });

  ipcMain.handle('ascii-gen:relayout-live-wallpaper', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    await relayoutLiveWallpaper();
  });

  // Open the generated standalone live-wallpaper scene in the system browser (quick preview / Wallpaper Engine / Lively).
  ipcMain.handle('ascii-gen:open-live-html', async (event, payload: { html?: string; name?: string }) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const html = typeof payload?.html === 'string' ? payload.html : '';
    if (!html) throw new Error('Provide html.');
    const name = typeof payload?.name === 'string' && payload.name ? payload.name : 'ascii-live-wallpaper.html';
    const htmlPath = path.join(app.getPath('temp'), name.endsWith('.html') ? name : `${name}.html`);
    await fs.writeFile(htmlPath, html, 'utf8');
    const openPath = await shell.openPath(htmlPath);
    return { opened: Boolean(openPath), path: openPath };
  });

  // Direct hand-off to installed live-wallpaper hosts (Wallpaper Engine / Lively).
  ipcMain.handle('ascii-gen:detect-wallpaper-apps', async (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    return detectWallpaperApps();
  });

  ipcMain.handle('ascii-gen:send-to-wallpaper-engine', async (event, payload: { html?: string; name?: string; previewPng?: Uint8Array }) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const html = typeof payload?.html === 'string' ? payload.html : '';
    if (!html) throw new Error('Provide html.');
    await stopLiveWallpaper();
    return sendToWallpaperEngine({
      html,
      name: typeof payload?.name === 'string' ? payload.name : undefined,
      previewPng: payload?.previewPng,
    });
  });

  ipcMain.handle('ascii-gen:send-to-lively', async (event, payload: { html?: string; name?: string; previewPng?: Uint8Array }) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    const html = typeof payload?.html === 'string' ? payload.html : '';
    if (!html) throw new Error('Provide html.');
    await stopLiveWallpaper();
    return sendToLively({
      html,
      name: typeof payload?.name === 'string' ? payload.name : undefined,
      previewPng: payload?.previewPng,
    });
  });

  // Live wallpaper log bus: main -> renderer (hosted window console + host lifecycle logs).
  ipcMain.on('ascii-gen:live-log', (event, level, message) => {
    const senderWin = BrowserWindow.fromWebContents(event.sender);
    if (senderWin) senderWin.webContents.send('ascii-gen:live-log', level, message);
  });

  ipcMain.handle('ascii-gen:quit-and-install', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
    autoUpdater.quitAndInstall();
  });

  ipcMain.handle(
    'ascii-gen:finish-showcase',
    async (event, payload: { ok: boolean; bytes?: Uint8Array; error?: string }) => {
      if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender.');
      if (!showcaseOutPath) {
        throw new Error('Showcase renderer is only available with --render-showcase.');
      }
      try {
        if (!payload?.ok || !payload.bytes) {
          console.error('Showcase export failed:', payload?.error || 'Unknown error');
          app.exit(1);
          return;
        }
        await fs.mkdir(path.dirname(showcaseOutPath), { recursive: true });
        const buf = Buffer.from(
          payload.bytes.buffer,
          payload.bytes.byteOffset,
          payload.bytes.byteLength,
        );
        await fs.writeFile(showcaseOutPath, buf);
        console.log(`Showcase written: ${showcaseOutPath} (${buf.byteLength} bytes)`);
        app.exit(0);
      } catch (err) {
        console.error('Failed saving showcase output:', err);
        app.exit(1);
      }
    },
  );
}

async function createMainWindow(): Promise<BrowserWindow> {
  if (showcaseOutPath) {
    const format = showcaseOutPath.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
    const win = new BrowserWindow({
      width: 1280,
      height: 720,
      show: false,
      backgroundColor: '#07030b',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    const query: Record<string, string> = { showcase: '1', format, preset: showcasePresetId };
    if (showcaseSceneId) query.scene = showcaseSceneId;
    if (isDev) {
      const url = new URL(DEV_URL);
      Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
      void win.loadURL(url.toString());
    } else {
      void win.loadFile(path.join(__dirname, '..', 'dist-renderer', 'index.html'), { query });
    }
    mainWindow = win;
    return win;
  }

  const userDataDir = app.getPath('userData');
  const displays = screen.getAllDisplays().map((d) => d.workArea);
  const initialBounds = await loadWindowState(userDataDir, displays);

  const win = new BrowserWindow({
    x: initialBounds.x,
    y: initialBounds.y,
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#090c10',
    title: 'ASCII Gen',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (initialBounds.isMaximized) {
    win.maximize();
  }

  let saveTimer: NodeJS.Timeout | null = null;
  let lastNormalBounds: WindowBoundsState = { ...initialBounds };

  const captureAndScheduleSave = () => {
    if (win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    if (!isMaximized) {
      const b = win.getBounds();
      lastNormalBounds = {
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        isMaximized: false,
      };
    } else {
      lastNormalBounds = { ...lastNormalBounds, isMaximized: true };
    }

    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void saveWindowState(userDataDir, lastNormalBounds);
    }, 250);
  };

  win.on('resize', captureAndScheduleSave);
  win.on('move', captureAndScheduleSave);
  win.on('close', (event) => {
    if (saveTimer) clearTimeout(saveTimer);
    const isMaximized = win.isMaximized();
    const finalState: WindowBoundsState = isMaximized
      ? { ...lastNormalBounds, isMaximized: true }
      : { ...win.getBounds(), isMaximized: false };
    void saveWindowState(userDataDir, finalState);

    if (!isQuitting && trayPrefs.closeToTray) {
      event.preventDefault();
      win.hide();
      notifyMinimizedToTray();
    }
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
      rendererReady = false;
    }
  });

  if (isDev) {
    void win.loadURL(DEV_URL);
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist-renderer', 'index.html'));
  }

  mainWindow = win;
  return win;
}

if (gotSingleInstanceLock) {
  app.on('second-instance', (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    const modelPath = extractModelPathFromArgv(argv);
    if (modelPath) {
      if (rendererReady && mainWindow) {
        void deliverModelFile(modelPath);
      } else {
        pendingModelPath = modelPath;
      }
    }
  });

  app.whenReady().then(async () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.ZettaiShikara.ASCIIGen');
    }
    setupWebContentsSecurity();
    setupContentSecurityPolicy();
    setupPermissions();
    setupWallpaperSession();
    registerIpcHandlers();
    buildAppMenu({
      onAction: sendMenuAction,
      onAbout: openAboutWindow,
      isDev,
    });
    trayPrefs = await loadTrayPrefs();
    await createMainWindow();
    setupAppTray();
    setupAutoUpdater();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    // With "Close to Tray" enabled the window is hidden, not destroyed; if it
    // was actually destroyed, keep the tray alive instead of quitting.
    if (!isQuitting && trayPrefs.closeToTray) return;
    void stopLiveWallpaper();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('will-quit', () => {
    destroyTray();
    void stopLiveWallpaper();
  });
}
