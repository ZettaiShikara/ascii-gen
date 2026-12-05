import { describe, expect, it } from 'vitest';
import { extractModelPathFromArgv } from '../src/main/fileArgs';
import { DEFAULT_WINDOW_STATE, sanitizeWindowState } from '../src/main/windowState';

describe('Electron main integration helpers', () => {
  it('extracts supported model paths from process argv', () => {
    expect(extractModelPathFromArgv(['ASCII Gen.exe', '--dev'])).toBeNull();
    expect(
      extractModelPathFromArgv(['ASCII Gen.exe', 'C:\\Models\\helmet.GLB']),
    ).toBe('C:\\Models\\helmet.GLB');
    expect(
      extractModelPathFromArgv(['electron.exe', '.', '--flag', 'D:\\mesh.stl']),
    ).toBe('D:\\mesh.stl');
    expect(extractModelPathFromArgv(['ASCII Gen.exe', 'C:\\notes.txt'])).toBeNull();
  });

  it('restores visible window bounds and resets off-screen coordinates', () => {
    const displays = [{ x: 0, y: 0, width: 1920, height: 1080 }];

    const valid = sanitizeWindowState(
      { x: 100, y: 120, width: 1200, height: 800, isMaximized: false },
      displays,
    );
    expect(valid).toEqual({
      x: 100,
      y: 120,
      width: 1200,
      height: 800,
      isMaximized: false,
    });

    const offscreen = sanitizeWindowState(
      { x: 4000, y: 100, width: 500, height: 300, isMaximized: true },
      displays,
    );
    expect(offscreen.x).toBeUndefined();
    expect(offscreen.y).toBeUndefined();
    expect(offscreen.width).toBe(800);
    expect(offscreen.height).toBe(560);
    expect(offscreen.isMaximized).toBe(true);

    expect(sanitizeWindowState(null, displays)).toEqual(DEFAULT_WINDOW_STATE);
  });
});
