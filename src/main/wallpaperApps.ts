import { app, shell } from 'electron';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface WallpaperAppInfo {
  found: boolean;
  exePath?: string;
  /** Lively only: wallpaper library folder (needed for web project imports). */
  libraryDir?: string;
  /** Lively only: Microsoft Store installation (no reliable CLI). */
  store?: boolean;
}

export interface WallpaperApps {
  wallpaperEngine: WallpaperAppInfo;
  lively: WallpaperAppInfo;
}

export interface SendPayload {
  html: string;
  name?: string;
  previewPng?: Uint8Array;
}

export interface SendResult {
  ok: boolean;
  /** true when the wallpaper app accepted the command (not just "folder ready"). */
  applied: boolean;
  /** where the generated project lives */
  projectDir?: string;
  method: 'cli' | 'launched' | 'imported' | 'folder' | 'none';
  error?: string;
}

function isWin32(): boolean {
  return process.platform === 'win32';
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function safeName(name: string | undefined, fallback = 'ascii-gen-wallpaper'): string {
  const base = (name && name.trim()) || fallback;
  return base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || fallback;
}

async function regQuery(key: string, value: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('reg', ['query', key, '/v', value], { windowsHide: true });
    const match = stdout.match(new RegExp(`${value}\\s+REG_[A-Z_]+\\s+(.+)$`, 'm'));
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

/** Steam root folders (registry + libraryfolders.vdf). */
async function steamRoots(): Promise<string[]> {
  const roots = new Set<string>();
  const fromReg = await regQuery('HKCU\\Software\\Valve\\Steam', 'SteamPath');
  if (fromReg) roots.add(fromReg);
  const fromHklm = await regQuery('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath');
  if (fromHklm) roots.add(fromHklm);
  roots.add('C:\\Program Files (x86)\\Steam');
  roots.add('C:\\Program Files\\Steam');

  for (const root of Array.from(roots)) {
    try {
      const vdf = await fs.readFile(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
      for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) {
        roots.add(m[1].replace(/\\\\/g, '\\'));
      }
    } catch {
      /* no library file */
    }
  }
  return Array.from(roots);
}

export async function detectWallpaperEngine(): Promise<WallpaperAppInfo> {
  if (!isWin32()) return { found: false };
  for (const root of await steamRoots()) {
    for (const exe of ['wallpaper64.exe', 'wallpaper32.exe']) {
      const candidate = path.join(root, 'steamapps', 'common', 'wallpaper_engine', exe);
      if (await exists(candidate)) return { found: true, exePath: candidate };
    }
  }
  return { found: false };
}

async function livelyLibraryDirs(): Promise<{ dirs: string[]; store: boolean }> {
  const local = process.env.LOCALAPPDATA ?? '';
  const dirs: string[] = [];
  if (local) {
    dirs.push(path.join(local, 'Lively Wallpaper', 'Library', 'wallpapers'));
    const packages = path.join(local, 'Packages');
    try {
      const entries = await fs.readdir(packages, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory() && /^12030rocksdanister\.LivelyWallpaper_/i.test(entry.name)) {
          dirs.push(path.join(packages, entry.name, 'LocalCache', 'Local', 'Lively Wallpaper', 'Library', 'wallpapers'));
        }
      }
    } catch {
      /* no packages dir */
    }
  }
  const found = [];
  for (const dir of dirs) if (await exists(dir)) found.push(dir);
  return { dirs: found, store: dirs.length > 0 && found.every((d) => d.includes(`${path.sep}Packages${path.sep}`)) };
}

export async function detectLively(): Promise<WallpaperAppInfo> {
  if (!isWin32()) return { found: false };
  const local = process.env.LOCALAPPDATA ?? '';
  const candidates = [
    local && path.join(local, 'Programs', 'Lively Wallpaper', 'Lively.exe'),
    local && path.join(local, 'Lively Wallpaper', 'Lively.exe'),
    'C:\\Program Files\\Lively Wallpaper\\Lively.exe',
    'C:\\Program Files (x86)\\Lively Wallpaper\\Lively.exe',
  ].filter(Boolean) as string[];

  const { dirs, store } = await livelyLibraryDirs();
  for (const candidate of candidates) {
    if (await exists(candidate)) {
      return { found: true, exePath: candidate, libraryDir: dirs[0], store };
    }
  }
  if (dirs.length > 0) return { found: true, libraryDir: dirs[0], store: true };
  return { found: false };
}

export async function detectWallpaperApps(): Promise<WallpaperApps> {
  const [wallpaperEngine, lively] = await Promise.all([detectWallpaperEngine(), detectLively()]);
  return { wallpaperEngine, lively };
}

// ---------- process helpers ----------

async function processRunning(imageName: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync('tasklist', ['/FI', `IMAGENAME eq ${imageName}`, '/NH'], { windowsHide: true });
    return stdout.toLowerCase().includes(imageName.toLowerCase());
  } catch {
    return false;
  }
}

async function run(exe: string, args: string[], timeout = 15000): Promise<{ ok: boolean; error?: string }> {
  try {
    await execFileAsync(exe, args, { windowsHide: true, timeout });
    return { ok: true };
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    return { ok: false, error: (e.stderr || e.message || 'command failed').trim().slice(0, 400) };
  }
}

async function launchDetached(exe: string, args: string[] = []): Promise<void> {
  const { spawn } = await import('node:child_process');
  await new Promise<void>((resolve, reject) => {
    const child = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: false, cwd: path.dirname(exe) });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

/** Launch a Microsoft Store app by its Start-menu name (e.g. "Lively"). */
async function launchStoreApp(namePattern: string): Promise<boolean> {
  try {
    const ps = `Get-StartApps | Where-Object { $_.Name -like '*${namePattern.replace(/'/g, "''")}*' } | Select-Object -First 1 -ExpandProperty AppID`;
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true });
    const appId = stdout.trim();
    if (!appId) return false;
    await execFileAsync('explorer.exe', [`shell:AppsFolder\\${appId}`], { windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

// ---------- project writers ----------

async function writePreview(projectDir: string, previewPng?: Uint8Array): Promise<void> {
  if (previewPng && previewPng.byteLength > 0) {
    await fs.writeFile(path.join(projectDir, 'preview.png'), Buffer.from(previewPng));
  }
}

/** Wallpaper Engine web-wallpaper project.json. */
export function buildWallpaperEngineProject(name: string): Record<string, unknown> {
  return {
    contentrating: 'Everyone',
    description: 'ASCII Gen live wallpaper.',
    file: 'scene.html',
    preview: 'preview.png',
    title: name,
    type: 'web',
    version: 1,
  };
}

/** Lively `LivelyInfo.json` (real schema: Title/Desc/Type=web). */
export function buildLivelyInfo(name: string): Record<string, unknown> {
  return {
    AppVersion: '2.8.3',
    Title: name,
    Thumbnail: 'preview.png',
    Preview: 'preview.png',
    Desc: 'ASCII Gen live wallpaper (offline HTML).',
    Author: 'ASCII Gen',
    License: 'User-defined; check source asset terms',
    Contact: '',
    Type: 1,
    FileName: 'scene.html',
    Arguments: null,
    IsAbsolutePath: false,
  };
}

// ---------- Wallpaper Engine ----------

export async function sendToWallpaperEngine(payload: SendPayload): Promise<SendResult> {
  if (!isWin32()) return { ok: false, applied: false, method: 'none', error: 'Windows only.' };
  const info = await detectWallpaperEngine();
  if (!info.found || !info.exePath) {
    return { ok: false, applied: false, method: 'none', error: 'Wallpaper Engine not found (Steam install).' };
  }

  const title = payload.name || 'ASCII Gen Live Wallpaper';
  const projectDir = path.join(app.getPath('userData'), 'wallpapers', safeName(payload.name));
  await fs.mkdir(projectDir, { recursive: true });
  await fs.writeFile(path.join(projectDir, 'scene.html'), payload.html, 'utf8');
  await writePreview(projectDir, payload.previewPng);
  await fs.writeFile(
    path.join(projectDir, 'project.json'),
    JSON.stringify(buildWallpaperEngineProject(title), null, 2),
    'utf8',
  );

  const projectJson = path.join(projectDir, 'project.json');
  const args = ['-control', 'openWallpaper', '-file', projectJson];
  const image = path.basename(info.exePath);

  if (await processRunning(image)) {
    const res = await run(info.exePath, args);
    if (res.ok) return { ok: true, applied: true, projectDir, method: 'cli' };
    shell.showItemInFolder(projectJson);
    return { ok: false, applied: false, projectDir, method: 'folder', error: res.error };
  }

  // Not running: launch it, give it a moment, then send the wallpaper command.
  try {
    await launchDetached(info.exePath);
  } catch (err) {
    shell.showItemInFolder(projectJson);
    return { ok: false, applied: false, projectDir, method: 'none', error: err instanceof Error ? err.message : String(err) };
  }
  await new Promise((resolve) => setTimeout(resolve, 10000));
  const res = await run(info.exePath, args);
  if (res.ok) return { ok: true, applied: true, projectDir, method: 'launched' };
  shell.showItemInFolder(projectJson);
  return { ok: false, applied: false, projectDir, method: 'launched', error: res.error };
}

// ---------- Lively ----------

export async function sendToLively(payload: SendPayload): Promise<SendResult> {
  if (!isWin32()) return { ok: false, applied: false, method: 'none', error: 'Windows only.' };
  const info = await detectLively();
  if (!info.found || !info.libraryDir) {
    return {
      ok: false,
      applied: false,
      method: 'none',
      error: 'Lively Wallpaper not found. Install the installer edition (not the Store one) for direct sending.',
    };
  }

  const title = payload.name || 'ASCII Gen Live Wallpaper';
  // Lively's CLI only imports web projects that already live inside its library.
  const projectDir = path.join(info.libraryDir, `${safeName(payload.name)}-${Date.now().toString(36)}`);
  await fs.mkdir(projectDir, { recursive: true });
  await fs.writeFile(path.join(projectDir, 'scene.html'), payload.html, 'utf8');
  await fs.writeFile(path.join(projectDir, 'LivelyProperties.json'), '{}\n', 'utf8');
  await fs.writeFile(path.join(projectDir, 'LivelyInfo.json'), JSON.stringify(buildLivelyInfo(title), null, 2), 'utf8');
  await writePreview(projectDir, payload.previewPng);

  if (!info.exePath) {
    // Microsoft Store build: no stable CLI. Import into the library + open Lively.
    const launched = await launchStoreApp('Lively');
    shell.showItemInFolder(path.join(projectDir, 'LivelyInfo.json'));
    return {
      ok: launched,
      applied: false,
      projectDir,
      method: 'imported',
      error: launched ? undefined : 'Imported to the Lively library, but could not launch Lively.',
    };
  }

  const cli = path.join(path.dirname(info.exePath), 'Livelycu.exe');
  const cmd = (await exists(cli)) ? cli : info.exePath;
  const args = ['setwp', '--file', projectDir];

  if (!(await processRunning(path.basename(info.exePath)))) {
    try {
      await launchDetached(info.exePath);
      await new Promise((resolve) => setTimeout(resolve, 4000));
    } catch {
      /* command may still work through single-instance forwarding */
    }
  }

  const res = await run(cmd, args);
  if (res.ok) return { ok: true, applied: true, projectDir, method: 'cli' };
  shell.showItemInFolder(path.join(projectDir, 'LivelyInfo.json'));
  return { ok: false, applied: false, projectDir, method: 'folder', error: res.error };
}
