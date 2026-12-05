import { app, BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron';

export type MenuAction =
  | 'open-project'
  | 'save-project'
  | 'open-model'
  | 'open-media'
  | 'export-png'
  | 'export-txt'
  | 'export-html'
  | 'undo'
  | 'redo'
  | 'copy-ascii'
  | 'view-ascii'
  | 'view-raw'
  | 'view-split'
  | 'reset-view'
  | 'open-presets'
  | 'open-shortcuts'
  | 'open-welcome';

export interface AppMenuHandlers {
  onAction: (action: MenuAction) => void;
  onAbout: () => void;
  isDev: boolean;
}

export function buildAppMenu(handlers: AppMenuHandlers): Menu {
  const send = (action: MenuAction) => () => handlers.onAction(action);

  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        { label: 'Open Project (.asciigen)...', accelerator: 'CmdOrCtrl+O', click: send('open-project') },
        { label: 'Save Project...', accelerator: 'CmdOrCtrl+S', click: send('save-project') },
        { type: 'separator' },
        { label: 'Open 3D Model (.OBJ / .GLB / .STL)...', accelerator: 'CmdOrCtrl+Shift+M', click: send('open-model') },
        { label: 'Open Image / Video...', accelerator: 'CmdOrCtrl+Shift+O', click: send('open-media') },
        { type: 'separator' },
        { label: 'Export PNG...', accelerator: 'CmdOrCtrl+E', click: send('export-png') },
        { label: 'Export .TXT...', click: send('export-txt') },
        { label: 'Export Live Wallpaper (.HTML)...', click: send('export-html') },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: send('undo') },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Y', click: send('redo') },
        { type: 'separator' },
        { label: 'Copy ASCII to Clipboard', accelerator: 'CmdOrCtrl+Shift+C', click: send('copy-ascii') },
        { label: 'Presets Manager...', accelerator: 'CmdOrCtrl+P', click: send('open-presets') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'ASCII Mode', click: send('view-ascii') },
        { label: 'Raw 3D Mode', click: send('view-raw') },
        { label: 'Split Screen Mode', click: send('view-split') },
        { type: 'separator' },
        { label: 'Reset Camera & Rotation', click: send('reset-view') },
        { role: 'togglefullscreen' },
        ...(handlers.isDev
          ? ([
              { type: 'separator' },
              { role: 'reload' },
              { role: 'toggleDevTools' },
            ] as MenuItemConstructorOptions[])
          : ([
              { type: 'separator' },
              { role: 'toggleDevTools', label: 'Developer Tools' },
            ] as MenuItemConstructorOptions[])),
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Quick Start Tips', click: send('open-welcome') },
        { label: 'Keyboard Shortcuts...', click: send('open-shortcuts') },
        { type: 'separator' },
        {
          label: `About ${app.getName()}`,
          click: () => handlers.onAbout(),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
  return menu;
}
export function getWindowForEvent(win: BrowserWindow | null): BrowserWindow | null {
  return win && !win.isDestroyed() ? win : null;
}
