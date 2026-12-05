import { describe, expect, it } from 'vitest';
import { StateHistoryManager } from '../src/renderer/state/history';
import { BUILTIN_PRESETS, parseImportedPresets } from '../src/renderer/state/presets';
import { cloneAsciiState, mergeSavedState } from '../src/renderer/state/storage';
import { DEFAULT_ASCII_STATE } from '../src/renderer/state/types';

describe('State auto-save, history, and presets', () => {
  it('safely merges partial saved state and clamps out-of-range numbers', () => {
    const merged = mergeSavedState({
      sourceKind: 'webcam',
      columns: 9999,
      contrast: -5,
      fov: 120,
      palette: 'cyberpunk',
      wallpaper: { width: 10, height: 2160, offsetX: 5 },
      ui: { accentColor: '#ff4d8d', surface: 'midnight', showHud: false },
    });

    expect(merged.sourceKind).toBe('shape');
    expect(merged.columns).toBe(800);
    expect(merged.contrast).toBe(0.4);
    expect(merged.fov).toBe(75);
    expect(merged.palette).toBe('cyberpunk');
    expect(merged.wallpaper.width).toBe(320);
    expect(merged.wallpaper.height).toBe(2160);
    expect(merged.wallpaper.offsetX).toBe(1);
    expect(merged.ui.accentColor).toBe('#ff4d8d');
    expect(merged.ui.surface).toBe('midnight');
    expect(merged.ui.showHud).toBe(false);
    expect(merged.ui.showHints).toBe(true);

    const lowCols = mergeSavedState({ columns: 5 });
    expect(lowCols.columns).toBe(20);

    const animState = mergeSavedState({
      sourceKind: 'animated',
      animatedScene: 'bloomingLotus',
      animationSpeed: 9,
    });
    expect(animState.sourceKind).toBe('animated');
    expect(animState.animatedScene).toBe('bloomingLotus');
    expect(animState.animationSpeed).toBe(3);
  });

  it('preserves color dithering and falls back for invalid saved values', () => {
    expect(mergeSavedState({ colorDithering: true }).colorDithering).toBe(true);
    expect(mergeSavedState({ colorDithering: 'yes' }).colorDithering).toBe(
      DEFAULT_ASCII_STATE.colorDithering,
    );
    expect(mergeSavedState({ colorQuantization: 2 }).colorQuantization).toBe(1);
  });

  it('falls back to safe defaults for unknown enum values in untrusted saved state', () => {
    const merged = mergeSavedState({
      charset: 'nope',
      palette: 'nope',
      material: 'nope',
      dithering: 'nope',
      wallpaper: { preset: 'nope', width: 1920, height: 1080 },
    });

    expect(merged.charset).toBe(DEFAULT_ASCII_STATE.charset);
    expect(merged.palette).toBe(DEFAULT_ASCII_STATE.palette);
    expect(merged.material).toBe(DEFAULT_ASCII_STATE.material);
    expect(merged.dithering).toBe('none');
    expect(merged.wallpaper.preset).toBe(DEFAULT_ASCII_STATE.wallpaper.preset);
    // known values are preserved
    const ok = mergeSavedState({ charset: 'braille', palette: 'cyberpunk', material: 'chrome' });
    expect(ok.charset).toBe('braille');
    expect(ok.palette).toBe('cyberpunk');
    expect(ok.material).toBe('chrome');
  });

  it('supports undo and redo history snapshots', () => {
    const s0 = cloneAsciiState(DEFAULT_ASCII_STATE);
    const history = new StateHistoryManager(s0, 10);

    const s1 = cloneAsciiState(s0);
    s1.columns = 600;
    expect(history.push(s1)).toBe(true);
    expect(history.canUndo()).toBe(true);

    const s2 = cloneAsciiState(s1);
    s2.palette = 'amber';
    history.push(s2);

    const undone1 = history.undo();
    expect(undone1?.palette).toBe('matrix');
    expect(undone1?.columns).toBe(600);

    const undone2 = history.undo();
    expect(undone2?.columns).toBe(140);
    expect(history.canUndo()).toBe(false);

    const redone = history.redo();
    expect(redone?.columns).toBe(600);
  });

  it('includes a pending edit when undoing or redoing', () => {
    const initial = cloneAsciiState(DEFAULT_ASCII_STATE);
    const history = new StateHistoryManager(initial, 10);
    const pending = cloneAsciiState(initial);
    pending.columns = 240;

    expect(history.undoWithCurrentState(pending)?.columns).toBe(initial.columns);
    expect(history.redoWithCurrentState(initial)?.columns).toBe(240);
  });

  it('provides a distinct built-in preset library and validates imported preset JSON', () => {
    expect(BUILTIN_PRESETS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(BUILTIN_PRESETS.map((p) => p.id)).size).toBe(BUILTIN_PRESETS.length);
    const rotSignatures = new Set(
      BUILTIN_PRESETS.map(
        (p) =>
          `${p.state.rotateAxes.x}-${p.state.rotateAxes.y}-${p.state.rotateAxes.z}-${p.state.autoRotateSpeed}`,
      ),
    );
    expect(rotSignatures.size).toBeGreaterThan(10);
    const json = JSON.stringify([BUILTIN_PRESETS[0], BUILTIN_PRESETS[6]]);
    const imported = parseImportedPresets(json);

    expect(imported.length).toBe(2);
    expect(imported[0].builtIn).toBe(false);
    expect(imported[0].name).toBe(BUILTIN_PRESETS[0].name);
    expect(imported[1].state.columns).toBe(600);
    expect(() => parseImportedPresets('{"foo":"bar"}')).toThrow();
  });
});
