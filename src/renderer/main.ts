import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './index.css';
import { AsciiEngine } from './engine/AsciiEngine';
import { exportRotationVideo } from './export/videoExporter';
import { BUILTIN_PRESETS } from './state/presets';
import { cloneAsciiState } from './state/storage';
import { DEFAULT_ASCII_STATE } from './state/types';
import { mountAboutWindow } from './ui/AboutWindow';
import { mountApp } from './ui/AppShell';

async function runShowcaseCapture(root: HTMLElement, params: URLSearchParams): Promise<void> {
  const presetId = params.get('preset') || 'builtin-anim-sakura-lotus';
  const sceneOverride = params.get('scene');
  const format = params.get('format') === 'webm' ? 'webm' : 'mp4';
  const preset = BUILTIN_PRESETS.find((p) => p.id === presetId);
  const state = cloneAsciiState(preset ? preset.state : DEFAULT_ASCII_STATE);
  state.sourceKind = 'animated';
  state.animatedScene = sceneOverride || state.animatedScene || 'bloomingLotus';
  state.columns = Math.max(state.columns, 165);

  root.style.width = '1280px';
  root.style.height = '720px';

  const engine = new AsciiEngine(root, state);
  engine.setAnimatedScene(state.animatedScene);
  engine.updateState(state);

  try {
    const bytes = await exportRotationVideo(engine, {
      format,
      width: 1280,
      height: 720,
      frames: 120,
      fps: 30,
      axes: state.rotateAxes,
      direction: state.autoRotateSpeed,
    });
    await window.asciiGen?.finishShowcase({ ok: true, bytes });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await window.asciiGen?.finishShowcase({ ok: false, error: msg });
  } finally {
    engine.dispose();
  }
}

async function bootstrap(): Promise<void> {
  try {
    await document.fonts.load('500 48px "JetBrains Mono"');
    await document.fonts.ready;
  } catch {
    // Ignore if font loading API is unavailable
  }

  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Root #app element not found');
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('window') === 'about') {
    await mountAboutWindow(root);
    return;
  }

  if (params.get('showcase') === '1') {
    await runShowcaseCapture(root, params);
    return;
  }

  mountApp(root);
}

void bootstrap();
