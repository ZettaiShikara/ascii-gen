import { app, BrowserWindow, powerMonitor, screen, session } from 'electron';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { startDesktopDragHook, stopDesktopDragHook } from './desktopDragHook';

const execFileAsync = promisify(execFile);

/**
 * Content-Security-Policy for the standalone live-wallpaper document.
 * The generated scene.html is fully self-contained (inline <script> + inline
 * @font-face data URI + inline <style>), so it needs 'unsafe-inline' for scripts
 * and styles. Without this the hosted window silently blocks the player and the
 * wallpaper renders nothing.
 */
const WALLPAPER_CSP = [
  "default-src 'self' data: blob:;",
  "script-src 'self' 'unsafe-inline' blob:;",
  "style-src 'self' 'unsafe-inline' blob:;",
  "img-src 'self' data: blob:;",
  "font-src 'self' data: blob:;",
  // file: lets the hosted video-wallpaper page play a local MP4/WebM picked by the user.
  "media-src 'self' blob: file:;",
  "connect-src 'self' blob:;",
  "object-src 'none';",
  "base-uri 'self';",
  "frame-ancestors 'none';",
].join('; ');

// Dedicated session for the live-wallpaper host windows (partition already set on the BrowserWindow).
// NOTE: must be created after the app is ready ("Session can only be received when app is ready").
export function setupWallpaperSession(): void {
  const wallpaperSession = session.fromPartition('persist:livewallpaper');
  wallpaperSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [WALLPAPER_CSP],
      },
    });
  });
  wallpaperSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    // Live wallpaper content is local/self-generated; allow media autoplay.
    callback(permission === 'media');
  });
  wallpaperSession.setPermissionCheckHandler((_webContents, permission) => {
    return permission === 'media';
  });
}

export interface LiveWallpaperResult {
  ok: boolean;
  /** number of displays hosted */
  displays: number;
  /** whether we parented every display to desktop WorkerW */
  parented: boolean;
  /** fell back to static image */
  fallbackStatic: boolean;
  /** whether desktop drag-to-rotate is active */
  mouse?: boolean;
  error?: string;
}

export type LiveWallpaperQuality = 'performance' | 'balanced' | 'high' | 'ultra';

/** Settings edited in the app / tray; `paused` is the user pause request. */
export interface LiveWallpaperSettingsInput {
  quality: LiveWallpaperQuality;
  fpsLimit: number;
  paused: boolean;
  pauseOnBattery: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: { x: boolean; y: boolean; z: boolean };
}

/** Settings sent to the player; `paused` already includes the battery policy. */
export interface LiveWallpaperRuntimeSettings {
  quality: LiveWallpaperQuality;
  fpsLimit: number;
  paused: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: { x: boolean; y: boolean; z: boolean };
}

export type VideoWallpaperFit = 'cover' | 'contain' | 'fill';
export type VideoWallpaperEffect = 'none' | 'crt' | 'crt-strong' | 'glow';

/** Visual/audio options applied to real video wallpapers. */
export interface VideoWallpaperOptions {
  /** 0..100 */
  volume: number;
  fit: VideoWallpaperFit;
  /** Playback rate, 0.25..4 */
  speed: number;
  /** Percent, 100..200 */
  zoom: number;
  /** object-position X, 0..100 */
  positionX: number;
  /** object-position Y, 0..100 */
  positionY: number;
  effect: VideoWallpaperEffect;
}

export const DEFAULT_VIDEO_WALLPAPER_OPTIONS: VideoWallpaperOptions = {
  volume: 100,
  fit: 'cover',
  speed: 1,
  zoom: 100,
  positionX: 50,
  positionY: 50,
  effect: 'none',
};

export function normalizeVideoWallpaperOptions(
  input: Partial<VideoWallpaperOptions> | null | undefined,
): VideoWallpaperOptions {
  const fit = input?.fit;
  const effect = input?.effect;
  const number = (value: unknown, fallback: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(min, Math.min(max, value))
      : fallback;
  return {
    volume: Math.round(number(input?.volume, 100, 0, 100)),
    fit: fit === 'contain' || fit === 'fill' || fit === 'cover' ? fit : 'cover',
    speed: number(input?.speed, 1, 0.25, 4),
    zoom: Math.round(number(input?.zoom, 100, 100, 200)),
    positionX: Math.round(number(input?.positionX, 50, 0, 100)),
    positionY: Math.round(number(input?.positionY, 50, 0, 100)),
    effect:
      effect === 'crt' || effect === 'crt-strong' || effect === 'glow' || effect === 'none'
        ? effect
        : 'none',
  };
}

export interface LiveWallpaperOptions {
  /** Enable click-drag rotation on an empty desktop area. Defaults to true. */
  desktopDrag?: boolean;
  /** Initial quality/FPS/pause/motion settings for the hosted player. */
  settings?: LiveWallpaperSettingsInput;
  /** Play audio from the wallpaper (video wallpapers). Defaults to the last setting, initially true. */
  sound?: boolean;
  /** Visual/audio options for real video wallpapers. */
  video?: Partial<VideoWallpaperOptions>;
  /** What is being hosted; used to avoid rotating videos over an ASCII scene. */
  kind?: 'html' | 'video';
}

let wallpaperWindows: BrowserWindow[] = [];
let primaryWallpaperWindow: BrowserWindow | null = null;
let originalWallpaper: string | null = null;
let relayoutBound = false;
let liveSettings: LiveWallpaperSettingsInput | null = null;
let liveSoundEnabled = true;
let liveContentKind: 'html' | 'video' | null = null;
let videoWallpaperOptions: VideoWallpaperOptions = { ...DEFAULT_VIDEO_WALLPAPER_OPTIONS };
let powerEventsBound = false;

export type LiveLogLevel = 'info' | 'warn' | 'error';
export type LiveLogListener = (level: LiveLogLevel, message: string) => void;
const liveLogListeners = new Set<LiveLogListener>();
export function onLiveLog(listener: LiveLogListener): () => void {
  liveLogListeners.add(listener);
  return () => { liveLogListeners.delete(listener); };
}
function emitLiveLog(level: LiveLogLevel, message: string): void {
  for (const listener of Array.from(liveLogListeners)) listener(level, message);
}
function logLive(message: string): void {
  console.log(`[liveWallpaper] ${message}`);
  emitLiveLog('info', message);
}
function errorLive(message: string): void {
  console.error(`[liveWallpaper] ${message}`);
  emitLiveLog('error', message);
}

function isWin32(): boolean {
  return process.platform === 'win32';
}

// ---------- static wallpaper helpers (Windows) ----------

async function runPowerShell(script: string, args: string[], tempName: string): Promise<string> {
  const scriptPath = path.join(app.getPath('temp'), `${tempName}-${process.pid}.ps1`);
  await fs.writeFile(scriptPath, script, 'utf8');
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args],
      { windowsHide: true },
    );
    return (stdout ?? '').trim();
  } finally {
    await fs.rm(scriptPath, { force: true }).catch(() => {});
  }
}

const GET_WALLPAPER_PS1 = `(Get-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name Wallpaper -ErrorAction SilentlyContinue).Wallpaper`;

/** Current static wallpaper path (registry). */
export async function getCurrentWindowsWallpaper(): Promise<string | null> {
  if (!isWin32()) return null;
  try {
    const out = await runPowerShell(GET_WALLPAPER_PS1, [], 'ascii-gen-getwall');
    return out || null;
  } catch {
    return null;
  }
}

const SET_WALLPAPER_PS1 = `param([string]$Path, [string]$WallpaperStyle, [string]$TileWallpaper)
$ErrorActionPreference = 'Stop'
Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value $WallpaperStyle
Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value $TileWallpaper
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class WallpaperNative {
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool SystemParametersInfoW(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
$ok = [WallpaperNative]::SystemParametersInfoW(0x0014, 0, $Path, 0x0003)
if (-not $ok) { throw "SystemParametersInfoW failed with Win32 error $([Runtime.InteropServices.Marshal]::GetLastWin32Error())" }
`;

/** Set static wallpaper image. */
export async function setWindowsWallpaperImage(imagePath: string): Promise<void> {
  if (!isWin32()) throw new Error('Windows only.');
  await runPowerShell(SET_WALLPAPER_PS1, ['-Path', imagePath, '-WallpaperStyle', '10', '-TileWallpaper', '0'], 'ascii-gen-setwall');
}

// ---------- WorkerW parenting ----------

/**
 * Desktop embedding script.
 *
 * Windows 11 24H2+ ("raised desktop") keeps SHELLDLL_DefView directly inside
 * Progman and only composites *layered* child windows, so the old
 * "find a sibling WorkerW and SetParent" trick silently renders nothing.
 * This script detects the layout and applies the correct recipe:
 *   - classic Win10/early Win11: parent to the empty WorkerW behind icons
 *   - 24H2+: parent to Progman, add WS_EX_LAYERED (opaque), insert just below
 *     SHELLDLL_DefView so icons stay visible and clickable.
 *
 * In both cases the Electron top-level window must be converted to WS_CHILD
 * *before* SetParent (a WS_POPUP cannot be reparented properly), and monitor
 * bounds are translated from virtual-screen coordinates into the host window's
 * client coordinates (children use parent-relative coordinates).
 */
const SET_PARENT_PS1 = `
param([string]$HwndStr, [int]$X, [int]$Y, [int]$W, [int]$H)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;

public static class DesktopParent {
  const int GWL_STYLE = -16;
  const int GWL_EXSTYLE = -20;
  const int WS_CHILD = 0x40000000;
  const int WS_POPUP = unchecked((int)0x80000000);
  const int WS_EX_LAYERED = 0x00080000;
  const int WS_EX_TOOLWINDOW = 0x00000080;
  const int WS_EX_NOACTIVATE = 0x08000000;
  const uint LWA_ALPHA = 0x2;
  const uint SWP_NOSIZE = 0x0001;
  const uint SWP_NOMOVE = 0x0002;
  const uint SWP_NOACTIVATE = 0x0010;
  const uint SWP_FRAMECHANGED = 0x0020;
  const uint SWP_SHOWWINDOW = 0x0040;
  const int HWND_BOTTOM = 1;

  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern IntPtr FindWindow(string cls, string win);
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string win);
  [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam, uint flags, uint timeout, out IntPtr result);
  [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int index);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hWnd, int index, int value);
  [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr hWnd, uint key, byte alpha, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder name, int count);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  public static IntPtr shellDefView = IntPtr.Zero;
  public static IntPtr iconsParent = IntPtr.Zero;
  public static IntPtr siblingWorkerW = IntPtr.Zero;

  static bool EnumProc(IntPtr hWnd, IntPtr lParam) {
    IntPtr shell = FindWindowEx(hWnd, IntPtr.Zero, "SHELLDLL_DefView", null);
    if (shell != IntPtr.Zero) {
      shellDefView = shell;
      iconsParent = hWnd;
      siblingWorkerW = FindWindowEx(IntPtr.Zero, hWnd, "WorkerW", null);
    }
    return true;
  }

  static string ClassOf(IntPtr h) {
    StringBuilder sb = new StringBuilder(256);
    GetClassName(h, sb, sb.Capacity);
    return sb.ToString();
  }

  public static string Attach(IntPtr child, int x, int y, int w, int h) {
    IntPtr progman = FindWindow("Progman", null);
    IntPtr result;
    // 0x052C / (0xD,1) spawns the WorkerW layer on modern Windows 11; the
    // classic (0,0) message is kept for Windows 10 / early Windows 11.
    SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), 0, 1000, out result);
    SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out result);

    shellDefView = IntPtr.Zero;
    iconsParent = IntPtr.Zero;
    siblingWorkerW = IntPtr.Zero;
    EnumWindows(new EnumWindowsProc(EnumProc), IntPtr.Zero);

    bool raised = shellDefView != IntPtr.Zero && iconsParent == progman;
    IntPtr parent;
    string mode;
    if (raised) { parent = progman; mode = "progman-raised"; }
    else if (siblingWorkerW != IntPtr.Zero) { parent = siblingWorkerW; mode = "workerw"; }
    else if (iconsParent != IntPtr.Zero) { parent = iconsParent; mode = "icons-parent"; }
    else { parent = progman; mode = "progman-fallback"; }

    // A popup cannot be reparented: convert to a real child window first.
    int style = GetWindowLong(child, GWL_STYLE);
    SetWindowLong(child, GWL_STYLE, (style & ~WS_POPUP) | WS_CHILD);

    int ex = GetWindowLong(child, GWL_EXSTYLE);
    SetWindowLong(child, GWL_EXSTYLE, ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE);

    // 24H2+: Progman children are only composited when layered + opaque.
    if (raised) {
      SetWindowLong(child, GWL_EXSTYLE, GetWindowLong(child, GWL_EXSTYLE) | WS_EX_LAYERED);
      SetLayeredWindowAttributes(child, 0, 255, LWA_ALPHA);
    }

    SetParent(child, parent);

    RECT pr;
    GetWindowRect(parent, out pr);
    int px = x - pr.Left;
    int py = y - pr.Top;

    IntPtr insertAfter = new IntPtr(HWND_BOTTOM);
    if (raised && shellDefView != IntPtr.Zero) insertAfter = shellDefView; // just below the icons
    SetWindowPos(child, insertAfter, px, py, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW);

    // Keep a legacy WorkerW (if present on 24H2) behind the live window.
    IntPtr innerWorker = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
    if (raised && innerWorker != IntPtr.Zero) {
      SetWindowPos(innerWorker, child, 0, 0, 0, 0, SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE);
    }

    IntPtr actual = GetParent(child);
    if (actual != parent) {
      throw new Exception("SetParent did not stick (expected=" + parent.ToInt64() + " actual=" + actual.ToInt64() + ")");
    }

    return string.Format(
      "attached mode={0} parent=0x{1:X} parentClass={2} rect={3},{4} size={5}x{6} child=WS_CHILD layered={7}",
      mode, parent.ToInt64(), ClassOf(parent), px, py, w, h, raised);
  }
}
"@
$hwnd = [IntPtr]::new([Int64]::Parse($HwndStr))
Write-Output ([DesktopParent]::Attach($hwnd, $X, $Y, $W, $H))
`;

interface ParentReport {
  ok: boolean;
  detail: string;
}

async function parentToDesktop(win: BrowserWindow, x: number, y: number, w: number, h: number): Promise<ParentReport> {
  if (!isWin32()) return { ok: false, detail: 'not win32' };
  const hwndBuf = win.getNativeWindowHandle();
  let hwndStr = '0';
  if (hwndBuf.length >= 8) hwndStr = hwndBuf.readBigUInt64LE(0).toString();
  else if (hwndBuf.length >= 4) hwndStr = String(hwndBuf.readUInt32LE(0));
  try {
    const out = await runPowerShell(
      SET_PARENT_PS1,
      ['-HwndStr', hwndStr, '-X', String(Math.round(x)), '-Y', String(Math.round(y)), '-W', String(Math.round(w)), '-H', String(Math.round(h))],
      'ascii-gen-workerw',
    );
    return { ok: out.includes('attached'), detail: out };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

// ---------- lifecycle ----------

function sendDesktopDrag(dx: number, dy: number): void {
  for (const w of wallpaperWindows) {
    if (!w.isDestroyed()) w.webContents.send('ascii-gen:desktop-drag', dx, dy);
  }
}

function sendDesktopDragEnd(): void {
  for (const w of wallpaperWindows) {
    if (!w.isDestroyed()) w.webContents.send('ascii-gen:desktop-drag-end');
  }
}

export async function stopLiveWallpaper(): Promise<void> {
  await stopLiveWallpaperKeepOriginal();
  // restore original static desktop wallpaper (so closing live mode reveals normal wallpaper)
  if (originalWallpaper && isWin32()) {
    try { await setWindowsWallpaperImage(originalWallpaper); } catch { /* best effort */ }
  }
  originalWallpaper = null;
}

export function isLiveWallpaperActive(): boolean {
  return wallpaperWindows.length > 0 && wallpaperWindows.some((w) => !w.isDestroyed());
}

export function isLiveWallpaperContents(contents: Electron.WebContents): boolean {
  return wallpaperWindows.some((w) => !w.isDestroyed() && w.webContents === contents);
}

function normalizeLiveSettings(
  input: Partial<LiveWallpaperSettingsInput> | null | undefined,
): LiveWallpaperSettingsInput {
  const quality = input?.quality;
  const fpsLimit =
    typeof input?.fpsLimit === 'number' && Number.isFinite(input.fpsLimit)
      ? Math.max(0, Math.min(240, Math.round(input.fpsLimit)))
      : 60;
  return {
    quality:
      quality === 'performance' || quality === 'balanced' || quality === 'high' || quality === 'ultra'
        ? quality
        : 'balanced',
    fpsLimit,
    paused: input?.paused === true,
    pauseOnBattery: input?.pauseOnBattery === true,
    autoRotate: input?.autoRotate !== false,
    autoRotateSpeed:
      typeof input?.autoRotateSpeed === 'number' && Number.isFinite(input.autoRotateSpeed)
        ? input.autoRotateSpeed
        : 0.65,
    rotateAxes: {
      x: input?.rotateAxes?.x === true,
      y: input?.rotateAxes?.y !== false,
      z: input?.rotateAxes?.z === true,
    },
  };
}

function effectiveLiveSettings(): LiveWallpaperRuntimeSettings | null {
  if (!liveSettings) return null;
  const batteryPause =
    liveSettings.pauseOnBattery &&
    (() => {
      try {
        return powerMonitor.isOnBatteryPower();
      } catch {
        return false;
      }
    })();
  return {
    quality: liveSettings.quality,
    fpsLimit: liveSettings.fpsLimit,
    paused: liveSettings.paused || batteryPause,
    autoRotate: liveSettings.autoRotate,
    autoRotateSpeed: liveSettings.autoRotateSpeed,
    rotateAxes: { ...liveSettings.rotateAxes },
  };
}

function sendLiveSettings(): void {
  const settings = effectiveLiveSettings();
  if (!settings) return;
  for (const w of wallpaperWindows) {
    if (!w.isDestroyed()) w.webContents.send('ascii-gen:live-settings', settings);
  }
}

function bindPowerEvents(): void {
  if (powerEventsBound) return;
  powerEventsBound = true;
  powerMonitor.on('on-battery', sendLiveSettings);
  powerMonitor.on('on-ac', sendLiveSettings);
}

/**
 * Update quality/FPS/pause/motion on the running wallpaper without rebuilding
 * it. Also stores the settings so the next apply starts with the same values.
 */
export function setLiveWallpaperSettings(
  input: LiveWallpaperSettingsInput,
): { ok: boolean; active: boolean } {
  liveSettings = normalizeLiveSettings(input);
  sendLiveSettings();
  return { ok: true, active: isLiveWallpaperActive() };
}

/**
 * Mute or unmute the hosted wallpaper. Only the primary-display window is
 * allowed to output audio, so multi-monitor setups never play an echo.
 */
export function setLiveWallpaperSound(enabled: boolean): { ok: boolean; active: boolean } {
  liveSoundEnabled = enabled === true;
  applyWallpaperAudioRouting();
  return { ok: true, active: isLiveWallpaperActive() };
}

/** Raw settings last sent by the app; used when rebuilding a rotated video. */
export function getLiveWallpaperSettings(): LiveWallpaperSettingsInput | null {
  if (!liveSettings) return null;
  return { ...liveSettings, rotateAxes: { ...liveSettings.rotateAxes } };
}

/** What kind of content is currently hosted (null when no live wallpaper). */
export function getLiveWallpaperKind(): 'html' | 'video' | null {
  return isLiveWallpaperActive() ? liveContentKind : null;
}

export function getVideoWallpaperOptions(): VideoWallpaperOptions {
  return { ...videoWallpaperOptions };
}

/**
 * Update volume/framing/speed/effects on a running video wallpaper without
 * rebuilding the host windows.
 */
export function setVideoWallpaperOptions(
  input: Partial<VideoWallpaperOptions>,
): { ok: boolean; active: boolean; options: VideoWallpaperOptions } {
  videoWallpaperOptions = normalizeVideoWallpaperOptions({ ...videoWallpaperOptions, ...input });
  if (isLiveWallpaperActive() && liveContentKind === 'video') {
    const payload = JSON.stringify(videoWallpaperOptions);
    for (const win of wallpaperWindows) {
      if (win.isDestroyed()) continue;
      void win.webContents
        .executeJavaScript(`window.__asciiVideoApply && window.__asciiVideoApply(${payload})`)
        .catch(() => {
          // Window may be navigating; the next apply will include the options.
        });
    }
  }
  return { ok: true, active: isLiveWallpaperActive(), options: { ...videoWallpaperOptions } };
}

function applyWallpaperAudioRouting(): void {
  for (const win of wallpaperWindows) {
    if (win.isDestroyed()) continue;
    win.webContents.setAudioMuted(!liveSoundEnabled || win !== primaryWallpaperWindow);
  }
}

/** Render an offscreen canvas-size screenshot fallback is handled by caller; here just relayout. */
export async function relayoutLiveWallpaper(): Promise<void> {
  if (!isWin32() || wallpaperWindows.length === 0) return;
  const displays = screen.getAllDisplays();
  for (let i = 0; i < wallpaperWindows.length; i++) {
    const win = wallpaperWindows[i];
    const disp = displays[i % displays.length];
    if (!disp || win.isDestroyed()) continue;
    const { x, y, width, height } = disp.bounds;
    win.setBounds({ x, y, width, height });
    // SetWindowPos works in physical pixels; display bounds are DIP.
    const phys = screen.dipToScreenRect(win, { x, y, width, height });
    const report = await parentToDesktop(win, phys.x, phys.y, phys.width, phys.height);
    if (!report.ok) errorLive(`relayout parent failed on display ${disp.id}: ${report.detail}`);
  }
}

function bindDisplayEvents(): void {
  if (relayoutBound) return;
  relayoutBound = true;
  screen.on('display-metrics-changed', () => void relayoutLiveWallpaper());
  screen.on('display-added', () => void relayoutLiveWallpaper());
  screen.on('display-removed', () => void relayoutLiveWallpaper());
}

/**
 * Start or stop desktop drag-to-rotate without rebuilding the wallpaper.
 * Returns whether the hook is active. Safe to call when no wallpaper is hosted.
 */
export async function setDesktopDragEnabled(enabled: boolean): Promise<boolean> {
  if (!isWin32() || !isLiveWallpaperActive()) {
    stopDesktopDragHook();
    return false;
  }
  if (!enabled) {
    stopDesktopDragHook();
    return false;
  }
  return startDesktopDragHook({
    onDrag: sendDesktopDrag,
    onDragEnd: sendDesktopDragEnd,
    onLog: logLive,
    onError: (message) => errorLive(`desktop mouse: ${message}`),
  });
}

// ---------- apply ----------

/** Host animated/HTML content as live wallpaper on every display. */
export async function applyLiveWallpaper(
  htmlPath: string,
  options: LiveWallpaperOptions = {},
  htmlPathByDisplay?: ReadonlyMap<number, string>,
): Promise<LiveWallpaperResult> {
  if (!isWin32()) return { ok: false, displays: 0, parented: false, fallbackStatic: false, error: 'Live wallpaper host is Windows-only.' };

  // snapshot current static wallpaper so we can restore it on stop
  if (originalWallpaper === null) originalWallpaper = await getCurrentWindowsWallpaper();

  await stopLiveWallpaperKeepOriginal();
  bindPowerEvents();
  liveContentKind = options.kind ?? 'html';
  if (options.settings) liveSettings = normalizeLiveSettings(options.settings);
  if (typeof options.sound === 'boolean') liveSoundEnabled = options.sound;
  if (options.video) videoWallpaperOptions = normalizeVideoWallpaperOptions(options.video);

  const displays = screen.getAllDisplays();
  const primaryDisplayId = screen.getPrimaryDisplay().id;
  bindDisplayEvents();

  let loadErr: string | undefined;
  let parentedAll = true;

  for (const disp of displays) {
    const { x, y, width, height } = disp.bounds;
    const displayHtmlPath = htmlPathByDisplay?.get(disp.id) ?? htmlPath;
    const win = new BrowserWindow({
      x, y, width, height,
      frame: false, transparent: false, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false,
      skipTaskbar: true, focusable: false, hasShadow: false, show: false,
      backgroundColor: '#000000',
      webPreferences: {
        contextIsolation: true, nodeIntegration: false, sandbox: true,
        backgroundThrottling: false, webSecurity: true, partition: 'persist:livewallpaper',
        autoplayPolicy: 'no-user-gesture-required',
        preload: path.join(__dirname, 'liveWallpaperPreload.js'),
      },
    });
    win.setIgnoreMouseEvents(true, { forward: true });
    win.setAlwaysOnTop(false);
    win.setMenu(null);
    try { win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); } catch { /* noop */ }

    // Register BEFORE loadFile so will-navigate can recognize this as the wallpaper host.
    wallpaperWindows.push(win);
    const isPrimaryDisplay = disp.id === primaryDisplayId;
    if (isPrimaryDisplay) primaryWallpaperWindow = win;
    // Audio only on the primary display; mute the rest (and everything if sound is off).
    win.webContents.setAudioMuted(!liveSoundEnabled || !isPrimaryDisplay);

    win.webContents.on(
      'did-fail-load',
      (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
        errorLive(`${displayHtmlPath} failed to load: code=${errorCode} desc=${errorDescription} url=${validatedURL} main=${isMainFrame}`);
        if (loadErr === undefined) loadErr = `did-fail-load ${errorCode}: ${errorDescription}`;
      },
    );

    win.webContents.on('console-message', (details) => {
      // Forward the hosted wallpaper page's console (player errors, warnings, logs) to main + renderer log bus.
      errorLive(`page: ${details.message}`);
    });

    try { await win.loadFile(displayHtmlPath); } catch (err) { loadErr = err instanceof Error ? err.message : String(err); }

    // The preload queues this until the player has attached its listener.
    const initialSettings = effectiveLiveSettings();
    if (initialSettings) win.webContents.send('ascii-gen:live-settings', initialSettings);

    // SetWindowPos/HWND parenting uses physical pixels, while Electron display
    // bounds are DIP: convert or the window lands at the wrong size on scaled displays.
    const phys = screen.dipToScreenRect(win, { x, y, width, height });
    const report = await parentToDesktop(win, phys.x, phys.y, phys.width, phys.height);
    parentedAll = parentedAll && report.ok;
    if (report.ok) {
      logLive(`parent display ${disp.id} (${width}x${height} @${disp.scaleFactor}x): ${report.detail}`);
    } else {
      errorLive(`parent failed on display ${disp.id}: ${report.detail}`);
    }
    // show inactive (don't steal focus); keep at bottom behind icons
    win.showInactive();
    if (!win.isVisible()) win.show();
    win.setAlwaysOnTop(false);
    try { win.setFocusable(false); } catch { /* noop */ }
    // SetWindowPos HWND_BOTTOM already applied; don't moveTop (would cover icons)
    logLive(`hosted ${displayHtmlPath} on display ${disp.id} bounds=${JSON.stringify({ x, y, width, height })} visible=${win.isVisible()}`);
  }

  // Fallback: if the primary display was not enumerated, use the first host.
  if (!primaryWallpaperWindow) primaryWallpaperWindow = wallpaperWindows[0] ?? null;
  applyWallpaperAudioRouting();

  sendLiveSettings();
  const mouse = await setDesktopDragEnabled(options.desktopDrag !== false);

  const ok = !loadErr;
  logLive(`apply result ok=${ok} displays=${wallpaperWindows.length} parented=${parentedAll} fallbackStatic=${!parentedAll} mouse=${mouse} error=${loadErr ?? 'none'}`);
  return { ok, displays: wallpaperWindows.length, parented: parentedAll, fallbackStatic: !parentedAll, mouse, error: loadErr };
}

/** stop without restoring (internal) */
async function stopLiveWallpaperKeepOriginal(): Promise<void> {
  stopDesktopDragHook();
  liveSettings = null;
  liveContentKind = null;
  primaryWallpaperWindow = null;
  for (const w of wallpaperWindows) { if (!w.isDestroyed()) w.destroy(); }
  wallpaperWindows = [];
}

/** Write generated `.html` to temp and host it as live wallpaper on every display. */
export async function applyLiveWallpaperFromHtml(
  html: string,
  name = 'ascii-live-wallpaper.html',
  options: LiveWallpaperOptions = {},
): Promise<LiveWallpaperResult> {
  if (!isWin32()) return { ok: false, displays: 0, parented: false, fallbackStatic: false, error: 'Live wallpaper host is Windows-only.' };
  const dir = app.getPath('temp');
  await fs.mkdir(dir, { recursive: true });
  const htmlPath = path.join(dir, name.endsWith('.html') ? name : `${name}.html`);
  await fs.writeFile(htmlPath, html, 'utf8');
  return applyLiveWallpaper(htmlPath, options);
}

// ---------- video wallpapers (user-provided MP4/WebM) ----------

const VIDEO_WALLPAPER_EXTENSIONS = new Set(['.mp4', '.webm', '.m4v', '.mov', '.ogv', '.ogg']);

/** Whether the path has a video extension Chromium can play as a wallpaper. */
export function isSupportedVideoWallpaper(filePath: string): boolean {
  return VIDEO_WALLPAPER_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Self-contained page that plays a local video full-screen, with pause/effects support from the tray. */
function buildVideoWallpaperHtml(videoUrl: string, options: VideoWallpaperOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ASCII Gen Video Wallpaper</title>
<style>
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
  #wallpaper-video {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 50%;
    transform-origin: center center;
    background: #000;
    will-change: transform, filter;
    transition: filter 250ms ease;
  }
  #wallpaper-fx, #wallpaper-grain {
    position: fixed;
    inset: 0;
    pointer-events: none;
  }
  #wallpaper-fx { opacity: 0; }
  #wallpaper-grain {
    opacity: 0;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='0.55'/></svg>");
    background-repeat: repeat;
    mix-blend-mode: overlay;
    animation: ascii-grain 0.6s steps(2) infinite;
  }
  @keyframes ascii-grain {
    0% { transform: translate(0, 0); }
    50% { transform: translate(-1%, 1%); }
    100% { transform: translate(1%, -1%); }
  }
  body[data-effect="crt"] #wallpaper-fx,
  body[data-effect="crt-strong"] #wallpaper-fx {
    opacity: 1;
    background:
      repeating-linear-gradient(to bottom, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px),
      radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.38) 100%);
  }
  body[data-effect="crt-strong"] #wallpaper-fx {
    background:
      repeating-linear-gradient(to bottom, rgba(0,0,0,0.26) 0px, rgba(0,0,0,0.26) 1px, transparent 1px, transparent 3px),
      radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.58) 100%);
  }
  body[data-effect="glow"] #wallpaper-fx {
    opacity: 1;
    background:
      radial-gradient(ellipse at center, rgba(255,255,255,0.05) 0%, transparent 55%),
      radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,0.28) 100%);
  }
  body[data-effect="crt"] #wallpaper-video { filter: contrast(1.08) saturate(1.12); }
  body[data-effect="crt-strong"] #wallpaper-video { filter: url(#ascii-chroma) contrast(1.15) saturate(1.22) brightness(1.02); }
  body[data-effect="glow"] #wallpaper-video { filter: saturate(1.32) contrast(1.06) brightness(1.05); }
  body[data-effect="crt-strong"] #wallpaper-grain,
  body[data-effect="glow"] #wallpaper-grain { opacity: 0.055; }
</style>
</head>
<body data-effect="${options.effect}">
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="ascii-chroma" x="-2%" y="-2%" width="104%" height="104%">
    <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="red" />
    <feOffset in="red" dx="2" dy="0" result="redShift" />
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="green" />
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="blue" />
    <feOffset in="blue" dx="-2" dy="0" result="blueShift" />
    <feBlend in="redShift" in2="green" mode="screen" result="rg" />
    <feBlend in="rg" in2="blueShift" mode="screen" />
  </filter>
</svg>
<video id="wallpaper-video" src="${escapeHtmlAttribute(videoUrl)}" autoplay loop playsinline preload="auto" disablepictureinpicture></video>
<div id="wallpaper-fx" aria-hidden="true"></div>
<div id="wallpaper-grain" aria-hidden="true"></div>
<script>
  (() => {
    const video = document.getElementById('wallpaper-video');
    if (!video) return;
    const initial = ${JSON.stringify(options)};
    let targetVolume = Math.max(0, Math.min(1, initial.volume / 100));
    let fadeTimer = 0;
    let pauseToken = 0;

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    const fadeTo = (target, duration) => {
      window.clearInterval(fadeTimer);
      const start = video.volume;
      const started = performance.now();
      fadeTimer = window.setInterval(() => {
        const t = Math.min(1, (performance.now() - started) / duration);
        video.volume = clamp(start + (target - start) * t, 0, 1);
        if (t >= 1) window.clearInterval(fadeTimer);
      }, 30);
    };

    const play = () => {
      const promise = video.play();
      if (promise && typeof promise.catch === 'function') promise.catch(() => {});
    };

    const apply = (options) => {
      if (!options || typeof options !== 'object') return;
      targetVolume = clamp(Number(options.volume) / 100, 0, 1);
      video.playbackRate = clamp(Number(options.speed) || 1, 0.25, 4);
      video.style.objectFit = options.fit === 'contain' || options.fit === 'fill' ? options.fit : 'cover';
      video.style.objectPosition =
        String(clamp(Number(options.positionX), 0, 100)) + '% ' +
        String(clamp(Number(options.positionY), 0, 100)) + '%';
      video.style.transform = 'scale(' + (clamp(Number(options.zoom) || 100, 100, 200) / 100) + ')';
      document.body.dataset.effect = options.effect || 'none';
      if (!video.paused) video.volume = targetVolume;
    };

    video.loop = true;
    video.volume = targetVolume;
    apply(initial);
    window.__asciiVideoApply = apply;

    video.addEventListener('canplay', play, { once: true });
    video.addEventListener('ended', () => {
      try { video.currentTime = 0; } catch (_) {}
      play();
    });
    play();

    // Tray / in-app pause and pause-on-battery are forwarded by the wallpaper preload.
    const host = window.asciiDesktopHost;
    if (host && typeof host.onSettings === 'function') {
      host.onSettings((settings) => {
        if (!settings || typeof settings !== 'object') return;
        if (settings.paused) {
          const token = ++pauseToken;
          fadeTo(0, 350);
          window.setTimeout(() => {
            if (token === pauseToken && video.volume <= 0.02) video.pause();
          }, 380);
        } else {
          pauseToken += 1;
          play();
          fadeTo(targetVolume, 350);
        }
      });
    }
  })();
</script>
</body>
</html>`;
}

/**
 * Host a user-provided video (MP4/WebM) as the desktop live wallpaper on every
 * display. The video is looped, stretched with object-fit: cover, and its audio
 * plays on the primary display only (unless sound is disabled).
 */
export async function applyVideoWallpaper(
  videoPath: string,
  options: LiveWallpaperOptions = {},
): Promise<LiveWallpaperResult> {
  if (!isWin32()) {
    return { ok: false, displays: 0, parented: false, fallbackStatic: false, error: 'Live wallpaper host is Windows-only.' };
  }
  const error = await validateVideoPath(videoPath);
  if (error) {
    return { ok: false, displays: 0, parented: false, fallbackStatic: false, error };
  }

  const videoOptions = normalizeVideoWallpaperOptions(options.video);
  videoWallpaperOptions = videoOptions;
  const dir = app.getPath('temp');
  await fs.mkdir(dir, { recursive: true });
  const htmlPath = path.join(dir, 'ascii-video-wallpaper.html');
  await fs.writeFile(htmlPath, buildVideoWallpaperHtml(pathToFileURL(videoPath).href, videoOptions), 'utf8');
  logLive(`video wallpaper source: ${videoPath}`);
  return applyLiveWallpaper(htmlPath, { ...options, kind: 'video', video: videoOptions });
}

export interface VideoWallpaperDisplaySource {
  displayId: number;
  videoPath: string;
}

/**
 * Host a different video per display (or the same video when all sources point
 * to the same file). All visual/audio options are shared.
 */
export async function applyVideoWallpaperSet(
  sources: VideoWallpaperDisplaySource[],
  options: LiveWallpaperOptions = {},
): Promise<LiveWallpaperResult> {
  if (!isWin32()) {
    return { ok: false, displays: 0, parented: false, fallbackStatic: false, error: 'Live wallpaper host is Windows-only.' };
  }
  if (!Array.isArray(sources) || sources.length === 0) {
    return { ok: false, displays: 0, parented: false, fallbackStatic: false, error: 'No video file provided.' };
  }

  const videoOptions = normalizeVideoWallpaperOptions(options.video);
  videoWallpaperOptions = videoOptions;
  const dir = app.getPath('temp');
  await fs.mkdir(dir, { recursive: true });

  const htmlByDisplay = new Map<number, string>();
  for (const source of sources) {
    const error = await validateVideoPath(source.videoPath);
    if (error) {
      return { ok: false, displays: 0, parented: false, fallbackStatic: false, error };
    }
    const htmlPath = path.join(dir, `ascii-video-wallpaper-${source.displayId}.html`);
    await fs.writeFile(
      htmlPath,
      buildVideoWallpaperHtml(pathToFileURL(source.videoPath).href, videoOptions),
      'utf8',
    );
    htmlByDisplay.set(source.displayId, htmlPath);
  }

  const fallbackPath = htmlByDisplay.values().next().value as string;
  logLive(`video wallpaper set: ${sources.length} display(s), ${new Set(sources.map((s) => s.videoPath)).size} video(s)`);
  return applyLiveWallpaper(fallbackPath, { ...options, kind: 'video', video: videoOptions }, htmlByDisplay);
}

async function validateVideoPath(videoPath: string): Promise<string | null> {
  if (typeof videoPath !== 'string' || !videoPath.trim()) return 'No video file provided.';
  if (!isSupportedVideoWallpaper(videoPath)) {
    return 'Unsupported video format. Use MP4, WebM, M4V, MOV or OGV.';
  }
  const stat = await fs.stat(videoPath).catch(() => null);
  if (!stat || !stat.isFile()) return 'Video file not found.';
  return null;
}
