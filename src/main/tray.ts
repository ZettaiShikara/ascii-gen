import { app, Menu, Tray, nativeImage, type MenuItemConstructorOptions } from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export type TrayQuality = 'performance' | 'balanced' | 'high' | 'ultra';

export interface TraySyncState {
  liveActive: boolean;
  autoRotate: boolean;
  desktopDrag: boolean;
  paused: boolean;
  soundEnabled: boolean;
  quality: TrayQuality;
  fpsLimit: number;
}

export interface TrayPrefs {
  closeToTray: boolean;
}

export type TrayAction =
  | 'toggle-auto-rotate'
  | 'toggle-desktop-drag'
  | 'toggle-pause'
  | 'toggle-sound'
  | 'apply-live-wallpaper'
  | 'stop-live-wallpaper'
  | 'open-wallpaper-tab'
  | 'quit'
  | `set-quality:${TrayQuality}`
  | `set-fps:${number}`;

interface TrayOptions {
  iconPath: string;
  onAction: (action: TrayAction) => void;
  showWindow: () => void;
  getCloseToTray: () => boolean;
  setCloseToTray: (value: boolean) => void;
  onQuit: () => void;
}

const QUALITY_ITEMS: ReadonlyArray<{ id: TrayQuality; label: string }> = [
  { id: 'performance', label: 'Performance (75%)' },
  { id: 'balanced', label: 'Balanced (100%)' },
  { id: 'high', label: 'High (125%)' },
  { id: 'ultra', label: 'Ultra (150%)' },
];

const FPS_ITEMS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
  { value: 90, label: '90 FPS' },
  { value: 120, label: '120 FPS' },
  { value: 144, label: '144 FPS' },
  { value: 0, label: 'Unlimited' },
];

let tray: Tray | null = null;
let options: TrayOptions | null = null;
let balloonShown = false;
let prefsPath = '';
let state: TraySyncState = {
  liveActive: false,
  autoRotate: true,
  desktopDrag: true,
  paused: false,
  soundEnabled: true,
  quality: 'balanced',
  fpsLimit: 60,
};

function rebuildMenu(): void {
  if (!tray || !options) return;

  const qualitySubmenu: MenuItemConstructorOptions[] = QUALITY_ITEMS.map((item) => ({
    label: item.label,
    type: 'radio',
    checked: state.quality === item.id,
    click: () => options?.onAction(`set-quality:${item.id}`),
  }));

  const fpsSubmenu: MenuItemConstructorOptions[] = FPS_ITEMS.map((item) => ({
    label: item.label,
    type: 'radio',
    checked: state.fpsLimit === item.value,
    click: () => options?.onAction(`set-fps:${item.value}`),
  }));

  const template: MenuItemConstructorOptions[] = [
    {
      label: state.liveActive ? 'ASCII Gen — Live wallpaper active' : 'ASCII Gen',
      enabled: false,
    },
    { type: 'separator' },
    { label: 'Show ASCII Gen', click: () => options?.showWindow() },
    {
      label: 'Set as Live Wallpaper',
      click: () => options?.onAction('apply-live-wallpaper'),
    },
    {
      label: 'Stop Live Wallpaper',
      enabled: state.liveActive,
      click: () => options?.onAction('stop-live-wallpaper'),
    },
    { type: 'separator' },
    {
      label: 'Auto-Rotate',
      type: 'checkbox',
      checked: state.autoRotate,
      click: () => options?.onAction('toggle-auto-rotate'),
    },
    {
      label: 'Drag on Desktop',
      type: 'checkbox',
      checked: state.desktopDrag,
      click: () => options?.onAction('toggle-desktop-drag'),
    },
    {
      label: 'Pause Wallpaper',
      type: 'checkbox',
      checked: state.paused,
      click: () => options?.onAction('toggle-pause'),
    },
    {
      label: 'Wallpaper Sound',
      type: 'checkbox',
      checked: state.soundEnabled,
      click: () => options?.onAction('toggle-sound'),
    },
    { type: 'separator' },
    { label: 'Quality', submenu: qualitySubmenu },
    { label: 'Frame Rate', submenu: fpsSubmenu },
    { type: 'separator' },
    {
      label: 'Open Wallpaper Settings',
      click: () => {
        options?.showWindow();
        options?.onAction('open-wallpaper-tab');
      },
    },
    {
      label: 'Close to Tray',
      type: 'checkbox',
      checked: options.getCloseToTray(),
      click: (item) => {
        options?.setCloseToTray(item.checked);
        rebuildMenu();
      },
    },
    { type: 'separator' },
    { label: 'Quit ASCII Gen', click: () => options?.onQuit() },
  ];

  tray.setContextMenu(Menu.buildFromTemplate(template));
  tray.setToolTip(state.liveActive ? 'ASCII Gen — Live wallpaper active' : 'ASCII Gen');
}

export function setupTray(opts: TrayOptions): void {
  options = opts;
  if (tray) {
    rebuildMenu();
    return;
  }

  try {
    const image = nativeImage.createFromPath(opts.iconPath);
    if (image.isEmpty()) {
      console.error(`[tray] icon not found or empty: ${opts.iconPath}`);
      return;
    }
    tray = new Tray(image);
    tray.setIgnoreDoubleClickEvents(true);
    tray.on('click', () => options?.showWindow());
    rebuildMenu();
  } catch (err) {
    console.error('[tray] setup failed', err);
    tray = null;
  }
}

export function updateTrayState(next: Partial<TraySyncState>): void {
  const merged: TraySyncState = { ...state, ...next };
  if (
    merged.liveActive === state.liveActive &&
    merged.autoRotate === state.autoRotate &&
    merged.desktopDrag === state.desktopDrag &&
    merged.paused === state.paused &&
    merged.soundEnabled === state.soundEnabled &&
    merged.quality === state.quality &&
    merged.fpsLimit === state.fpsLimit
  ) {
    return;
  }
  state = merged;
  rebuildMenu();
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
  options = null;
}

export function notifyMinimizedToTray(): void {
  if (!tray || balloonShown) return;
  balloonShown = true;
  try {
    tray.displayBalloon({
      title: 'ASCII Gen',
      content: 'ASCII Gen is still running in the tray. Click the icon to reopen it, or choose Quit.',
    });
  } catch {
    // Balloon notifications are optional and may be disabled by Windows.
  }
}

export async function loadTrayPrefs(): Promise<TrayPrefs> {
  prefsPath = path.join(app.getPath('userData'), 'tray-prefs.json');
  try {
    const raw = JSON.parse(await fs.readFile(prefsPath, 'utf8')) as {
      closeToTray?: unknown;
    };
    return { closeToTray: raw?.closeToTray !== false };
  } catch {
    return { closeToTray: true };
  }
}

export async function saveTrayPrefs(prefs: TrayPrefs): Promise<void> {
  if (!prefsPath) prefsPath = path.join(app.getPath('userData'), 'tray-prefs.json');
  try {
    await fs.mkdir(path.dirname(prefsPath), { recursive: true });
    await fs.writeFile(prefsPath, JSON.stringify(prefs, null, 2), 'utf8');
  } catch (err) {
    console.error('[tray] failed to save preferences', err);
  }
}
