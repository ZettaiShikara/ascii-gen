import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export interface WindowBoundsState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

export interface DisplayRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_WINDOW_STATE: WindowBoundsState = {
  width: 1360,
  height: 860,
  isMaximized: false,
};

/**
 * Ensures restored window coordinates are visible on at least one active display.
 */
export function sanitizeWindowState(
  raw: Partial<WindowBoundsState> | null | undefined,
  displays: DisplayRect[],
): WindowBoundsState {
  const width =
    typeof raw?.width === 'number' && Number.isFinite(raw.width)
      ? Math.max(800, Math.round(raw.width))
      : DEFAULT_WINDOW_STATE.width;
  const height =
    typeof raw?.height === 'number' && Number.isFinite(raw.height)
      ? Math.max(560, Math.round(raw.height))
      : DEFAULT_WINDOW_STATE.height;
  const isMaximized = Boolean(raw?.isMaximized);

  const x = raw?.x;
  const y = raw?.y;
  if (
    typeof x === 'number' &&
    typeof y === 'number' &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  ) {
    const visibleOnDisplay = displays.some(
      (d) =>
        x + 80 > d.x &&
        x < d.x + d.width - 80 &&
        y + 60 > d.y &&
        y < d.y + d.height - 60,
    );
    if (visibleOnDisplay) {
      return { x: Math.round(x), y: Math.round(y), width, height, isMaximized };
    }
  }

  return { width, height, isMaximized };
}

export async function loadWindowState(
  userDataDir: string,
  displays: DisplayRect[],
): Promise<WindowBoundsState> {
  const filePath = path.join(userDataDir, 'window-state.json');
  try {
    const text = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(text) as Partial<WindowBoundsState>;
    return sanitizeWindowState(parsed, displays);
  } catch {
    return { ...DEFAULT_WINDOW_STATE };
  }
}

export async function saveWindowState(
  userDataDir: string,
  state: WindowBoundsState,
): Promise<void> {
  const filePath = path.join(userDataDir, 'window-state.json');
  try {
    await fs.mkdir(userDataDir, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Ignore persistence write errors
  }
}
