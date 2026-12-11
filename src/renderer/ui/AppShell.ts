import { resolvePaletteColors } from '../ascii/palette';
import { AsciiEngine } from '../engine/AsciiEngine';
import { copyToClipboard, saveWithDialog } from '../export/exportService';
import { exportRotationGif } from '../export/gifExporter';
import { buildStandaloneLiveWallpaperHtml } from '../export/htmlExporter';
import { exportRotationVideo } from '../export/videoExporter';
import { createWallpaperEngine } from '../export/wallpaperEngine';
import { saveWallpaperPack } from '../export/wallpaperPack';
import { isSupportedMediaFile, isVideoMediaFile } from '../shapes/mediaDecoders';
import { isSupportedModelFile } from '../shapes/modelLoader';
import { StateHistoryManager } from '../state/history';
import {
  MAX_PROJECT_ASSET_BYTES,
  MAX_PROJECT_FILE_BYTES,
  parseProject,
  serializeProject,
  type ProjectAssetKind,
} from '../state/project';
import {
  BUILTIN_PRESETS,
  loadUserPresets,
  parseImportedPresets,
  saveUserPresets,
  type AsciiPreset,
} from '../state/presets';
import {
  cloneAsciiState,
  hasSeenWelcome,
  loadAutoSavedState,
  markWelcomeSeen,
  saveAutoSavedState,
} from '../state/storage';
import {
  ANIMATED_SCENES,
  ANIMATED_SCENE_CATEGORIES,
  BUILTIN_SHAPES,
  DEFAULT_ASCII_STATE,
  PALETTE_LABELS,
  SHAPE_CATEGORIES,
  UI_ACCENT_PRESETS,
  UI_SURFACE_THEMES,
  WALLPAPER_FPS_OPTIONS,
  WALLPAPER_PRESETS,
  WALLPAPER_QUALITIES,
  filterAnimatedScenes,
  filterBuiltInShapes,
  type AnimatedSceneCategory,
  type AnimatedSceneId,
  type AsciiState,
  type BuiltInShapeId,
  type CharsetId,
  type DitherMode,
  type EffectsState,
  type MaterialMode,
  type MediaMode,
  type PaletteId,
  type ShapeCategory,
  type UiSurfaceId,
  type ViewMode,
  type WallpaperPresetId,
  type WallpaperQuality,
} from '../state/types';
import { applyUiTheme } from './themeApplier';
import { ToastManager } from './toast';

const CHARSET_OPTIONS: ReadonlyArray<{ id: CharsetId; label: string }> = [
  { id: 'standard', label: 'Standard (10)' },
  { id: 'detailed', label: 'Detailed (70)' },
  { id: 'blocks', label: 'Blocks (░▒▓█)' },
  { id: 'braille', label: 'Braille' },
  { id: 'binary', label: 'Binary (01)' },
  { id: 'hex', label: 'Hex (0–F)' },
  { id: 'katakana', label: 'Katakana' },
  { id: 'shades', label: 'Shades' },
  { id: 'dots', label: 'Dots' },
  { id: 'dotdense', label: 'Dense Dots' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'roman', label: 'Roman' },
  { id: 'brackets', label: 'Brackets' },
  { id: 'symbols', label: 'Symbols' },
  { id: 'box', label: 'Box Drawing' },
  { id: 'lines', label: 'Lines' },
  { id: 'arrows', label: 'Arrows' },
  { id: 'circles', label: 'Circles' },
  { id: 'asciiart', label: 'ASCII Art' },
  { id: 'matrix', label: 'Matrix Rain' },
  { id: 'custom', label: 'Custom' },
];

const DITHER_OPTIONS: ReadonlyArray<{ id: DitherMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'bayer4', label: 'Bayer 4×4' },
  { id: 'bayer8', label: 'Bayer 8×8' },
  { id: 'noise', label: 'Noise' },
];

const MATERIAL_OPTIONS: ReadonlyArray<{ id: MaterialMode; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'toon', label: 'Toon' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'normals', label: 'Normals' },
  { id: 'wireframe', label: 'Wireframe' },
  { id: 'metal', label: 'Metal' },
  { id: 'glass', label: 'Glass' },
  { id: 'clay', label: 'Clay' },
  { id: 'flat', label: 'Flat' },
  { id: 'emissive', label: 'Emissive' },
];

const EFFECT_ITEMS: ReadonlyArray<{
  key: keyof EffectsState;
  label: string;
  tip: string;
}> = [
  { key: 'scanlines', label: 'CRT Scanlines', tip: 'Horizontal retro monitor scanline stripes' },
  { key: 'bloom', label: 'Glow / Bloom', tip: 'Soft neon halo around bright ASCII characters' },
  { key: 'vignette', label: 'Vignette', tip: 'Soft radial darkening toward screen edges' },
  {
    key: 'chromaticAberration',
    label: 'Chromatic Aberration',
    tip: 'Subtle RGB lens color fringing near edges',
  },
  { key: 'flicker', label: 'CRT Flicker', tip: 'Subtle analog monitor brightness hum' },
  { key: 'grain', label: 'Film Grain', tip: 'Analog noise speckle' },
  { key: 'pixelate', label: 'Pixelate', tip: 'Blocky pixel mosaic' },
  { key: 'sepia', label: 'Sepia', tip: 'Warm vintage tone' },
  { key: 'posterize', label: 'Posterize', tip: 'Reduce color levels' },
  { key: 'invert', label: 'Color Invert', tip: 'Invert RGB colors' },
  { key: 'glitch', label: 'Glitch', tip: 'Digital RGB slice glitches' },
  { key: 'barrelDistortion', label: 'Barrel / Fisheye', tip: 'Lens curvature distortion' },
  { key: 'hueRotate', label: 'Hue Rotate', tip: 'Rotate hue' },
  { key: 'sharpen', label: 'Sharpen', tip: 'Unsharp mask' },
  { key: 'extraNoise', label: 'Noise', tip: 'Additive speckle noise' },
  { key: 'crtCurve', label: 'CRT Curvature', tip: 'CRT screen curvature' },
];

const QUICK_COLUMN_PRESETS = [60, 120, 240, 400, 600, 800] as const;

function getPresetSwatchColors(p: AsciiPreset): [string, string] {
  const s = p.state;
  const fg = resolvePaletteColors(s.palette, s.customColorA, s.customColorB).colorA;
  return [fg, s.backgroundColor];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountApp(root: HTMLElement): () => void {
  let state: AsciiState = loadAutoSavedState();
  let currentSourceFile: File | null = null;
  const history = new StateHistoryManager(state, 50);
  let userPresets = loadUserPresets();
  let videoSoundEnabled = true;
  try {
    videoSoundEnabled = window.localStorage.getItem('ascii-gen:video-sound') !== 'false';
  } catch {
    // localStorage can be unavailable in restricted contexts; default to sound on.
  }

  const animatedButtonsHtml = ANIMATED_SCENES.map(
    (s) =>
      `<button type="button" class="shape-btn" data-anim-scene="${s.id}" title="${escapeHtml(s.desc)}">${s.label}</button>`,
  ).join('');

  const animCategoryPillsHtml = ANIMATED_SCENE_CATEGORIES.map(
    (cat) =>
      `<button type="button" class="mini-pill ${cat.id === 'all' ? 'active' : ''}" data-anim-cat="${cat.id}" title="Filter ${cat.label} animations">${cat.label}</button>`,
  ).join('');

  const shapeButtonsHtml = BUILTIN_SHAPES.map(
    (s) =>
      `<button type="button" class="shape-btn" data-shape="${s.id}" title="Switch 3D subject to ${s.label}">${s.label}</button>`,
  ).join('');

  const shapeCategoryPillsHtml = SHAPE_CATEGORIES.map(
    (cat) =>
      `<button type="button" class="mini-pill ${cat.id === 'all' ? 'active' : ''}" data-shape-cat="${cat.id}" title="Filter ${cat.label} shapes">${cat.label}</button>`,
  ).join('');

  const charsetOptionsHtml = CHARSET_OPTIONS.map(
    (c) => `<option value="${c.id}">${c.label}</option>`,
  ).join('');

  const ditherButtonsHtml = DITHER_OPTIONS.map(
    (d) =>
      `<button type="button" class="shape-btn" data-dither="${d.id}" title="Apply ${d.label} dithering">${d.label}</button>`,
  ).join('');

  const paletteButtonsHtml = PALETTE_LABELS.map(
    (p) =>
      `<button type="button" class="shape-btn" data-palette="${p.id}" title="Use ${p.label} color palette">${p.label}</button>`,
  ).join('');

  const materialButtonsHtml = MATERIAL_OPTIONS.map(
    (m) =>
      `<button type="button" class="shape-btn" data-material="${m.id}" title="Render 3D surface with ${m.label} shading">${m.label}</button>`,
  ).join('');

  const wallpaperPresetOptionsHtml = WALLPAPER_PRESETS.map(
    (w) => `<option value="${w.id}">${w.label}</option>`,
  ).join('');

  const wallpaperQualityOptionsHtml = WALLPAPER_QUALITIES.map(
    (q) => `<option value="${q.id}" title="${escapeHtml(q.hint)}">${q.label}</option>`,
  ).join('');

  const wallpaperFpsOptionsHtml = WALLPAPER_FPS_OPTIONS.map(
    (f) => `<option value="${f.value}">${f.label}</option>`,
  ).join('');

  const quickColsHtml = QUICK_COLUMN_PRESETS.map(
    (c) => `<button type="button" class="mini-pill" data-quick-cols="${c}" title="Set ${c} columns">${c}</button>`,
  ).join('');

  const accentSwatchesHtml = UI_ACCENT_PRESETS.map(
    (a) =>
      `<button type="button" class="swatch-btn" data-ui-accent="${a.color}" title="Use ${a.label} UI accent"><span class="swatch-dot" style="background:${a.color};"></span><span>${a.label}</span></button>`,
  ).join('');

  const surfaceButtonsHtml = UI_SURFACE_THEMES.map(
    (s) =>
      `<button type="button" class="shape-btn" data-ui-surface="${s.id}" title="Switch app surface to ${s.label}">${s.label}</button>`,
  ).join('');

  const effectCardsHtml = EFFECT_ITEMS.map(
    (fx) => `
      <section class="panel-card" title="${fx.tip}">
        <label class="toggle-row">
          <span style="font-weight: 600;">${fx.label}</span>
          <input type="checkbox" class="switch" data-fx-toggle="${fx.key}" />
        </label>
        <div class="field-group">
          <div class="field-label">
            <span>Strength</span>
            <span class="value-pill" data-fx-val="${fx.key}">0%</span>
          </div>
          <input type="range" class="range-full" min="0" max="1" step="0.02" data-fx-strength="${fx.key}" />
        </div>
      </section>
    `,
  ).join('');

  root.innerHTML = `
    <div id="app-shell" class="app-shell">
      <header class="topbar">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">A/</span>
          <span class="brand-copy">
            <span class="brand-name">ASCII Gen</span>
            <span class="brand-tagline">REALTIME ASCII STUDIO</span>
          </span>
          <span id="app-version" class="version-chip">v2.8.5</span>
        </div>

        <div class="topbar-controls">
          <div class="segmented" role="group" aria-label="View mode">
            <button type="button" class="segmented-btn" data-view="ascii" title="Show live ASCII output">ASCII</button>
            <button type="button" class="segmented-btn" data-view="raw" title="Show raw 3D scene">Raw 3D</button>
            <button type="button" class="segmented-btn" data-view="split" title="Split screen: Raw 3D left, ASCII right">Split</button>
          </div>

          <label class="control-inline" title="Quick column count (20–800)">
            <span>Cols</span>
            <input id="top-columns-slider" type="range" min="20" max="800" step="2" />
            <span id="top-columns-value" class="value-pill">140</span>
          </label>

          <label class="control-inline" title="Auto-rotation speed (negative reverses direction)">
            <span>Speed</span>
            <input id="speed-slider" type="range" min="-2" max="2" step="0.05" />
            <span id="speed-value" class="value-pill">0.65</span>
          </label>

          <div class="axis-group" title="Select active auto-rotation axes">
            <button type="button" class="axis-btn" data-axis="x">X</button>
            <button type="button" class="axis-btn" data-axis="y">Y</button>
            <button type="button" class="axis-btn" data-axis="z">Z</button>
          </div>

          <button id="toggle-rotate" type="button" class="btn" title="Pause or resume auto-rotation (Space)">
            <span>Rotate</span>
            <span class="kbd">Space</span>
          </button>

          <button id="reset-view" type="button" class="btn" title="Reset camera and rotation (R)">
            <span>Reset View</span>
            <span class="kbd">R</span>
          </button>

          <button id="undo-btn" type="button" class="btn icon-btn" title="Undo settings change (Ctrl+Z)" disabled>↶</button>
          <button id="redo-btn" type="button" class="btn icon-btn" title="Redo settings change (Ctrl+Y)" disabled>↷</button>

          <button id="presets-btn" type="button" class="btn" title="Open Presets Manager (Built-in & Custom) — [ / ] to cycle">Presets</button>
          <button id="theme-btn" type="button" class="btn" title="Customize UI Theme Color & Studio Options">Theme</button>
          <button id="zen-btn" type="button" class="btn" title="Toggle Borderless Zen Mode (F11)">Zen</button>
          <button id="top-reset-all-btn" type="button" class="btn danger" title="Reset everything (shape, colors, effects, wallpaper, theme & camera) to defaults">Reset All</button>
          <button id="shortcuts-btn" type="button" class="btn icon-btn" title="Keyboard shortcuts (?)">?</button>
        </div>
      </header>

      <div class="workspace">
        <aside class="sidebar">
          <nav class="sidebar-tabs" role="tablist">
            <button type="button" class="tab-btn active" data-tab="source" title="3D shapes, models, images, video, webcam">Source</button>
            <button type="button" class="tab-btn" data-tab="ascii" title="Columns, character sets, tone, dithering, edges">ASCII</button>
            <button type="button" class="tab-btn" data-tab="color" title="Palettes, background, lighting, materials">Color</button>
            <button type="button" class="tab-btn" data-tab="effects" title="CRT scanlines, glow, vignette, aberration, flicker">Effects</button>
            <button type="button" class="tab-btn" data-tab="wallpaper" title="Desktop & phone wallpaper framing and Windows apply">Wallpaper</button>
            <button type="button" class="tab-btn" data-tab="export" title="Export PNG, TXT, GIF, WebM/MP4, and Live HTML">Export</button>
          </nav>

          <div class="sidebar-subheader">
            <span>Active Subject</span>
            <span id="active-source-pill" class="value-pill" style="max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">Torus Knot</span>
          </div>

          <div class="sidebar-scroll">
            <!-- SOURCE TAB -->
            <div class="tab-panel active" data-panel="source">
              <section class="panel-card">
                <div class="panel-card-title">
                  <span>Animated Scenes (MP4 / Loops)</span>
                  <span id="anim-count-pill" class="value-pill">${ANIMATED_SCENES.length}</span>
                </div>
                <div class="shape-search-wrap">
                  <input id="anim-search-input" class="text-input" type="text" placeholder="Search ${ANIMATED_SCENES.length} animations..." title="Search looping animated 3D scenes by name or keyword" />
                  <button id="anim-search-clear" type="button" class="shape-search-clear" title="Clear search">✕</button>
                </div>
                <div class="shape-cat-row">
                  ${animCategoryPillsHtml}
                </div>
                <div class="shape-grid shape-grid-scroll" id="animated-scene-grid">
                  ${animatedButtonsHtml}
                </div>
                <div id="anim-playback-wrap" class="field-group" style="display: none; border-top: 1px solid var(--border); padding-top: 10px; margin-top: 4px;">
                  <div style="display:flex; gap:8px; align-items:center;">
                    <button id="anim-play-btn" type="button" class="btn active" style="flex:1;" title="Play or pause the live scene animation">Pause Anim</button>
                    <span id="anim-phase-val" class="value-pill">0%</span>
                  </div>
                  <div class="field-group" title="Scrub exact point in the animation loop (pauses playback)">
                    <label class="field-label" for="anim-phase-slider"><span>Timeline Scrub</span></label>
                    <input id="anim-phase-slider" class="range-full" type="range" min="0" max="1" step="0.005" value="0" />
                  </div>
                  <div class="field-group" title="Adjust animation playback speed (0.25x to 3.00x)">
                    <label class="field-label" for="anim-speed-slider">
                      <span>Loop Speed</span>
                      <span id="anim-speed-val" class="value-pill">1.00×</span>
                    </label>
                    <input id="anim-speed-slider" class="range-full" type="range" min="0.25" max="3" step="0.05" value="1" />
                  </div>
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">
                  <span>Built-in 3D Shapes</span>
                  <span id="shape-count-pill" class="value-pill">${BUILTIN_SHAPES.length}</span>
                </div>
                <div class="shape-search-wrap">
                  <input id="shape-search-input" class="text-input" type="text" placeholder="Search 116 shapes..." title="Search built-in 3D shapes by name or keyword" />
                  <button id="shape-search-clear" type="button" class="shape-search-clear" title="Clear search">✕</button>
                </div>
                <div class="shape-cat-row">
                  ${shapeCategoryPillsHtml}
                </div>
                <div class="shape-grid shape-grid-scroll" id="shape-grid">
                  ${shapeButtonsHtml}
                </div>
                <div id="text3d-field" class="field-group" style="display: none;">
                  <label class="field-label" for="text3d-input">
                    <span>3D Extruded Text</span>
                  </label>
                  <input id="text3d-input" class="text-input" type="text" maxlength="32" placeholder="Type text..." title="Text to extrude in 3D" />
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Import 3D Model</div>
                <button id="pick-model-btn" type="button" class="btn btn-full" title="Load .OBJ, .GLB, .GLTF, or .STL model">
                  Choose .OBJ / .GLB / .STL
                </button>
                <input id="model-file-input" class="hidden-input" type="file" accept=".obj,.glb,.gltf,.stl" />
                <input id="project-file-input" class="hidden-input" type="file" accept=".asciigen,application/json" />
                <div class="drop-hint">Or drag &amp; drop any 3D model onto the viewport</div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Image, GIF &amp; Video</div>
                <button id="pick-media-btn" type="button" class="btn btn-full" title="Load images, animated GIF/WebP/APNG, SVG, TGA/PPM, or video files">
                  Choose Image / GIF / Video
                </button>
                <button id="paste-media-btn" type="button" class="btn btn-full" title="Paste any copied image or screenshot from Windows clipboard (Ctrl+V)">
                  Paste from Clipboard (Ctrl+V)
                </button>
                <input
                  id="media-file-input"
                  class="hidden-input"
                  type="file"
                  accept="image/*,video/*,.gif,.webp,.apng,.avif,.svg,.bmp,.ico,.cur,.tga,.ppm,.pgm,.pbm,.mp4,.m4v,.webm,.mov,.mkv,.avi,.ogv,.ogg,.3gp,.ts"
                />

                <details id="pixabay-online-photos" class="online-photos">
                  <summary>Browse photos &amp; illustrations online</summary>
                  <label class="field-group">
                    <span class="field-label">Image source</span>
                    <select id="online-media-provider" class="select-input" aria-label="Online image source">
                      <option value="pixabay">Pixabay · photos and illustrations</option>
                      <option value="wikimedia">Wikimedia Commons · free media</option>
                      <option value="nasa">NASA · space image library</option>
                      <option value="artic">Art Institute of Chicago · public-domain art</option>
                      <option value="met">The Met · Open Access art</option>
                      <option value="cleveland">Cleveland Museum of Art · CC0 art</option>
                      <option value="openverse">Openverse · openly licensed images</option>
                      <option value="pinterest">Pinterest · open search</option>
                    </select>
                  </label>
                  <div id="online-media-source-description" class="status-note">Pixabay searches are cached for 24 hours. Importing an image also imports its source details.</div>
                  <div id="pixabay-key-controls">
                    <div class="pixabay-key-row">
                      <input id="pixabay-key-input" class="text-input" type="password" maxlength="128" autocomplete="off" placeholder="Pixabay API key" aria-label="Pixabay API key" />
                      <button id="pixabay-save-key" type="button" class="btn">Save</button>
                    </div>
                    <div class="pixabay-key-actions">
                      <span id="pixabay-key-status" class="status-note">Checking saved key…</span>
                      <button id="pixabay-remove-key" type="button" class="btn" disabled>Remove key</button>
                    </div>
                    <div class="status-note">Your key stays on this PC in Windows-encrypted storage. Need an account? <a id="pixabay-join" href="https://pixabay.com/accounts/register/" target="_blank" rel="noreferrer">Create one</a>. After signing in, use <a id="pixabay-get-key" href="https://pixabay.com/api/docs/" target="_blank" rel="noreferrer">Pixabay API docs</a> to find your key.</div>
                  </div>
                  <div class="pixabay-search-row">
                    <input id="pixabay-query" class="text-input" type="search" maxlength="100" placeholder="Search photos or illustrations…" aria-label="Search online images" />
                    <button id="pixabay-search" type="button" class="btn primary">Search</button>
                  </div>
                  <select id="pixabay-image-type" class="select-input" aria-label="Image type">
                    <option value="photo">Photos</option>
                    <option value="illustration">Illustrations</option>
                    <option value="all">All image types</option>
                  </select>
                  <select id="pixabay-orientation" class="select-input" aria-label="Photo orientation">
                    <option value="all">Any orientation</option>
                    <option value="horizontal">Landscape</option>
                    <option value="vertical">Portrait</option>
                  </select>
                  <div id="pixabay-quick-searches" class="pixabay-quick-searches" aria-label="Quick searches">
                    <button type="button" class="btn" data-pixabay-query="anime girl">Anime girls</button>
                    <button type="button" class="btn" data-pixabay-query="anime portrait">Anime portraits</button>
                  </div>
                  <div id="pixabay-search-status" class="status-note" role="status" aria-live="polite">Add your key to search.</div>
                  <a id="pixabay-source-link" class="pixabay-source-link" href="https://pixabay.com/" target="_blank" rel="noreferrer">Images provided by Pixabay</a>
                  <div id="pixabay-results" class="pixabay-results" aria-live="polite"></div>
                </details>

                <div class="field-group">
                  <span class="field-label">Display Mode</span>
                  <div class="segmented" style="width: 100%;">
                    <button type="button" class="segmented-btn" style="flex:1;" data-media-mode="flat" title="Direct 2D ASCII conversion">Flat 2D</button>
                    <button type="button" class="segmented-btn" style="flex:1;" data-media-mode="relief" title="3D height-mapped relief surface">3D Relief</button>
                  </div>
                </div>

                <div id="relief-depth-group" class="field-group" style="display: none;">
                  <label class="field-label" for="relief-depth-slider">
                    <span>Relief Depth</span>
                    <span id="relief-depth-value" class="value-pill">0.75</span>
                  </label>
                  <input id="relief-depth-slider" class="range-full" type="range" min="0.1" max="2.0" step="0.05" title="Height extrusion depth for 3D relief mode" />
                </div>

                <div id="media-playback-wrap" class="field-group" style="display: none; border-top: 1px solid var(--border); padding-top: 10px; margin-top: 4px;">
                  <div style="display:flex; gap:8px; align-items:center;">
                    <button id="media-play-btn" type="button" class="btn active" style="flex:1;" title="Play or pause GIF / Video playback">Pause Media</button>
                    <span id="media-phase-val" class="value-pill">0%</span>
                  </div>
                  <div class="field-group" title="Scrub GIF or Video timeline position">
                    <label class="field-label" for="media-phase-slider"><span>Media Scrub</span></label>
                    <input id="media-phase-slider" class="range-full" type="range" min="0" max="1" step="0.005" value="0" />
                  </div>
                  <div class="field-group" title="Adjust GIF / Video playback speed">
                    <label class="field-label" for="media-speed-slider">
                      <span>Playback Speed</span>
                      <span id="media-speed-val" class="value-pill">1.00×</span>
                    </label>
                    <input id="media-speed-slider" class="range-full" type="range" min="0.25" max="3" step="0.05" value="1" />
                  </div>
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Webcam</div>
                <button id="webcam-toggle-btn" type="button" class="btn btn-full" title="Turn live webcam ASCII feed on or off">
                  Turn Webcam On
                </button>
                <div id="source-status" class="status-note">Ready</div>
              </section>
            </div>

            <!-- ASCII TAB -->
            <div class="tab-panel" data-panel="ascii">
              <section class="panel-card">
                <div class="panel-card-title">Resolution &amp; Characters</div>
                <div class="field-group" title="Number of horizontal ASCII character columns (20 to 800)">
                  <label class="field-label" for="ascii-columns-slider">
                    <span>Columns</span>
                    <span id="ascii-columns-value" class="value-pill">140</span>
                  </label>
                  <input id="ascii-columns-slider" class="range-full" type="range" min="20" max="800" step="2" />
                </div>

                <div class="quick-cols-row">
                  ${quickColsHtml}
                </div>

                <div class="field-group" title="Character ramp ordered from dark to bright">
                  <label class="field-label" for="charset-select">
                    <span>Character Set</span>
                  </label>
                  <select id="charset-select" class="select-input">
                    ${charsetOptionsHtml}
                  </select>
                </div>

                <div id="custom-charset-group" class="field-group" style="display: none;" title="Enter characters from darkest (left) to brightest (right)">
                  <label class="field-label" for="custom-charset-input">
                    <span>Custom Characters</span>
                  </label>
                  <input id="custom-charset-input" class="text-input" type="text" maxlength="128" />
                </div>

                <label class="toggle-row" title="Use nearest-neighbor sampling for razor-sharp pixel glyphs">
                  <span>Crisp Pixel Glyphs</span>
                  <input id="crisp-glyphs-toggle" type="checkbox" class="switch" />
                </label>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Tone &amp; Mapping</div>
                <label class="toggle-row" title="Invert brightness-to-character mapping">
                  <span>Invert Brightness</span>
                  <input id="invert-toggle" type="checkbox" class="switch" />
                </label>

                <div class="field-group" title="Adjust brightness contrast before character mapping">
                  <label class="field-label" for="contrast-slider">
                    <span>Contrast</span>
                    <span id="contrast-value" class="value-pill">1.15</span>
                  </label>
                  <input id="contrast-slider" class="range-full" type="range" min="0.4" max="2.5" step="0.05" />
                </div>

                <div class="field-group" title="Shift overall brightness up or down">
                  <label class="field-label" for="brightness-slider">
                    <span>Brightness</span>
                    <span id="brightness-value" class="value-pill">0.00</span>
                  </label>
                  <input id="brightness-slider" class="range-full" type="range" min="-0.6" max="0.6" step="0.02" />
                </div>

                <div class="field-group" title="Gamma curve for midtone detail">
                  <label class="field-label" for="gamma-slider">
                    <span>Gamma</span>
                    <span id="gamma-value" class="value-pill">1.00</span>
                  </label>
                  <input id="gamma-slider" class="range-full" type="range" min="0.3" max="2.5" step="0.05" />
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Dithering &amp; Edges</div>
                <div class="pill-grid">
                  ${ditherButtonsHtml}
                </div>

                <div class="field-group" title="Dithering intensity (0 = off, 1 = full)">
                  <label class="field-label" for="dither-strength-slider">
                    <span>Dither Strength</span>
                    <span id="dither-strength-value" class="value-pill">100%</span>
                  </label>
                  <input id="dither-strength-slider" class="range-full" type="range" min="0" max="1" step="0.02" />
                </div>

                <label class="toggle-row" style="margin-top: 4px;" title="Render object outlines using / \\ | - _ characters">
                  <span>Edge Detection (/ \\ | - _)</span>
                  <input id="edge-toggle" type="checkbox" class="switch" />
                </label>

                <div id="edge-threshold-group" class="field-group" style="display: none;" title="Lower values detect finer internal edges">
                  <label class="field-label" for="edge-threshold-slider">
                    <span>Edge Threshold</span>
                    <span id="edge-threshold-value" class="value-pill">0.24</span>
                  </label>
                  <input id="edge-threshold-slider" class="range-full" type="range" min="0.06" max="0.7" step="0.02" />
                </div>
              </section>
            </div>

            <!-- COLOR TAB -->
            <div class="tab-panel" data-panel="color">
              <section class="panel-card">
                <div class="panel-card-title">Color Palette</div>
                <div class="pill-grid">
                  ${paletteButtonsHtml}
                </div>

                <div id="custom-gradient-group" class="field-group" style="display: none;">
                  <div class="color-row" title="Shadow/start color for custom gradient">
                    <span class="field-label">Gradient Start</span>
                    <div class="color-picker-wrap">
                      <span id="grad-a-hex" class="value-pill">#ff2a85</span>
                      <input id="grad-a-input" type="color" class="color-input" />
                    </div>
                  </div>
                  <div class="color-row" title="Highlight/end color for custom gradient">
                    <span class="field-label">Gradient End</span>
                    <div class="color-picker-wrap">
                      <span id="grad-b-hex" class="value-pill">#3ee8ff</span>
                      <input id="grad-b-input" type="color" class="color-input" />
                    </div>
                  </div>
                </div>

                <div class="field-group" title="Reduce the number of colors for a posterized look">
                  <label class="field-label" for="color-quantization-slider">
                    <span>Color Quantization</span>
                    <span id="color-quantization-value" class="value-pill">0%</span>
                  </label>
                  <input id="color-quantization-slider" class="range-full" type="range" min="0" max="1" step="0.02" />
                </div>
                <label class="toggle-row" title="Use ordered dithering to soften color banding when quantization is enabled">
                  <span>Color Dithering</span>
                  <input id="color-dithering-toggle" type="checkbox" class="switch" />
                </label>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Background</div>
                <div class="color-row" title="Choose canvas background color">
                  <span class="field-label">Background Color</span>
                  <div class="color-picker-wrap">
                    <span id="bg-hex" class="value-pill">#070a0e</span>
                    <input id="bg-color-input" type="color" class="color-input" />
                  </div>
                </div>
                <label class="toggle-row" title="Make background transparent (ideal for PNG exports)">
                  <span>Transparent Background</span>
                  <input id="transparent-bg-toggle" type="checkbox" class="switch" />
                </label>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">3D Lighting</div>
                <div class="field-group" title="Brightness of the primary directional key light">
                  <label class="field-label" for="key-intensity-slider">
                    <span>Key Light Intensity</span>
                    <span id="key-intensity-value" class="value-pill">2.20</span>
                  </label>
                  <input id="key-intensity-slider" class="range-full" type="range" min="0" max="4" step="0.05" />
                </div>

                <div class="field-group" title="Horizontal angle of the key light around the subject">
                  <label class="field-label" for="light-angle-slider">
                    <span>Light Angle</span>
                    <span id="light-angle-value" class="value-pill">40°</span>
                  </label>
                  <input id="light-angle-slider" class="range-full" type="range" min="0" max="360" step="1" />
                </div>

                <div class="field-group" title="Overall fill light illuminating shadow areas">
                  <label class="field-label" for="ambient-slider">
                    <span>Ambient Level</span>
                    <span id="ambient-value" class="value-pill">0.42</span>
                  </label>
                  <input id="ambient-slider" class="range-full" type="range" min="0" max="1.5" step="0.02" />
                </div>

                <div class="field-group" title="Backlight rim intensity highlighting object edges">
                  <label class="field-label" for="rim-intensity-slider">
                    <span>Rim Light</span>
                    <span id="rim-intensity-value" class="value-pill">0.70</span>
                  </label>
                  <input id="rim-intensity-slider" class="range-full" type="range" min="0" max="2.5" step="0.05" />
                </div>

                <div class="field-group" title="Height of the key light above the subject">
                  <label class="field-label" for="light-height-slider">
                    <span>Light Height</span>
                    <span id="light-height-value" class="value-pill">4.50</span>
                  </label>
                  <input id="light-height-slider" class="range-full" type="range" min="0" max="12" step="0.1" />
                </div>

                <div class="field-group" title="Color of the primary key light">
                  <label class="field-label" for="key-color-input"><span>Key Light Color</span></label>
                  <input id="key-color-input" type="color" value="#ffffff" />
                </div>

                <div class="field-group" title="Color of the ambient fill light">
                  <label class="field-label" for="ambient-color-input"><span>Ambient Color</span></label>
                  <input id="ambient-color-input" type="color" value="#ffffff" />
                </div>

                <div class="field-group" title="Color of the rim/back light">
                  <label class="field-label" for="rim-color-input"><span>Rim Light Color</span></label>
                  <input id="rim-color-input" type="color" value="#88ccff" />
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">3D Material</div>
                <div class="pill-grid-3">
                  ${materialButtonsHtml}
                </div>
              </section>
            </div>

            <!-- EFFECTS TAB -->
            <div class="tab-panel" data-panel="effects">
              ${effectCardsHtml}
            </div>

            <!-- WALLPAPER TAB -->
            <div class="tab-panel" data-panel="wallpaper">
              <section class="panel-card">
                <div class="panel-card-title">Wallpaper Framing</div>
                <label class="toggle-row" title="Lock viewport preview to the exact wallpaper aspect ratio">
                  <span>Preview Wallpaper Frame</span>
                  <input id="wp-preview-toggle" type="checkbox" class="switch" />
                </label>
                <label class="toggle-row" title="Show guides for Windows desktop icons, taskbar, and widgets">
                  <span>Safe-Zone Guides</span>
                  <input id="wp-guides-toggle" type="checkbox" class="switch" />
                </label>

                <div class="field-group" title="Select a wallpaper resolution preset or custom size">
                  <label class="field-label" for="wp-preset-select">
                    <span>Resolution Preset</span>
                  </label>
                  <select id="wp-preset-select" class="select-input">
                    ${wallpaperPresetOptionsHtml}
                  </select>
                </div>

                <div class="two-col-inputs">
                  <div class="field-group" title="Wallpaper width in pixels">
                    <label class="field-label" for="wp-width-input"><span>Width</span></label>
                    <input id="wp-width-input" class="text-input" type="number" min="320" max="7680" />
                  </div>
                  <div class="field-group" title="Wallpaper height in pixels">
                    <label class="field-label" for="wp-height-input"><span>Height</span></label>
                    <input id="wp-height-input" class="text-input" type="number" min="320" max="7680" />
                  </div>
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Subject Placement</div>
                <div class="field-group" title="Shift the 3D subject left or right inside the wallpaper frame">
                  <label class="field-label" for="wp-offset-x">
                    <span>Horizontal Offset</span>
                    <span id="wp-offset-x-val" class="value-pill">0.00</span>
                  </label>
                  <input id="wp-offset-x" class="range-full" type="range" min="-1" max="1" step="0.02" />
                </div>

                <div class="field-group" title="Shift the 3D subject up or down inside the wallpaper frame">
                  <label class="field-label" for="wp-offset-y">
                    <span>Vertical Offset</span>
                    <span id="wp-offset-y-val" class="value-pill">0.00</span>
                  </label>
                  <input id="wp-offset-y" class="range-full" type="range" min="-1" max="1" step="0.02" />
                </div>

                <button id="wp-reset-offset" type="button" class="btn btn-full" title="Center the subject back to (0, 0)">
                  Center Subject
                </button>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">3D Motion (Wallpaper)</div>
                <label class="toggle-row" title="Rotate the 3D subject continuously in the exported live wallpaper">
                  <span>Auto-Rotate</span>
                  <input id="wp-motion-toggle" type="checkbox" class="switch" />
                </label>
                <div class="segmented" role="group" aria-label="Rotation axes">
                  <button type="button" class="segmented-btn" data-wp-axis="x" title="Rotate around X">X</button>
                  <button type="button" class="segmented-btn" data-wp-axis="y" title="Rotate around Y">Y</button>
                  <button type="button" class="segmented-btn" data-wp-axis="z" title="Rotate around Z">Z</button>
                </div>
                <label class="control-inline" title="Rotation speed (negative = reverse)">
                  <span>Speed</span>
                  <input id="wp-motion-speed" class="range-full" type="range" min="-2" max="2" step="0.05" />
                  <span id="wp-motion-speed-val" class="value-pill">0.65</span>
                </label>
                <label class="toggle-row" title="Drag on an empty part of the desktop to orbit the live wallpaper. Icons, taskbar and other windows keep working normally.">
                  <span>Drag on Desktop</span>
                  <input id="wp-desktop-drag-toggle" type="checkbox" class="switch" />
                </label>
                <div class="status-note">Drag on an empty desktop area to rotate. Motion, quality, FPS and pause changes apply live to the desktop wallpaper; the Drag toggle applies immediately.</div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Performance &amp; Quality</div>
                <div class="field-group" title="Live-wallpaper render resolution. Higher values are sharper but use more GPU.">
                  <label class="field-label" for="wp-quality-select">
                    <span>Render Quality</span>
                  </label>
                  <select id="wp-quality-select" class="select-input">
                    ${wallpaperQualityOptionsHtml}
                  </select>
                </div>

                <div class="field-group" title="Maximum frames per second for the live wallpaper. Lower values save GPU and battery.">
                  <label class="field-label" for="wp-fps-select">
                    <span>Frame Rate Limit</span>
                  </label>
                  <select id="wp-fps-select" class="select-input">
                    ${wallpaperFpsOptionsHtml}
                  </select>
                </div>

                <label class="toggle-row" title="Freeze the desktop wallpaper animation until you resume it">
                  <span>Pause Wallpaper</span>
                  <input id="wp-pause-toggle" type="checkbox" class="switch" />
                </label>

                <label class="toggle-row" title="Automatically pause the live wallpaper when the laptop is running on battery">
                  <span>Pause on Battery</span>
                  <input id="wp-battery-toggle" type="checkbox" class="switch" />
                </label>

                <div class="status-note">Quality and FPS are applied instantly to the running wallpaper. Lower FPS = less GPU heat and longer battery life.</div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Vidéo perso — MP4 / WebM (style moewalls)</div>
                <div class="status-note" style="margin-bottom:8px;">Importe le vrai wallpaper vidéo (Itachi, anime, etc.) : il est joué tel quel, en boucle et plein écran sur le bureau. C'est la section à utiliser pour les MP4 moewalls — aucun rendu ASCII, aucune conversion.</div>
                <button id="wp-import-video-btn" type="button" class="btn btn-full primary" title="Choisir un fichier MP4/WebM et l'appliquer directement sur le bureau">
                  Importer une vidéo MP4...
                </button>
                <div id="wp-video-drop" class="video-drop-zone" role="button" tabindex="0" title="Glisse-dépose un MP4/WebM ici ou clique pour choisir un fichier">
                  <div class="video-drop-title">Glisse-dépose ton MP4 / WebM ici</div>
                  <div class="video-drop-sub">ou clique pour choisir un fichier</div>
                </div>
                <label class="toggle-row" title="Jouer le son de la vidéo sur le bureau. Désactive-le si le wallpaper doit rester silencieux.">
                  <span>Son du wallpaper</span>
                  <input id="wp-video-sound-toggle" type="checkbox" class="switch" checked />
                </label>
                <button id="wp-reapply-video-btn" type="button" class="btn btn-full" hidden title="Réappliquer la dernière vidéo utilisée">
                  Réappliquer la dernière vidéo
                </button>
                <div id="wp-video-status" class="status-note">Aucune vidéo importée.</div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Apply to Desktop</div>
                <button id="wp-apply-btn" type="button" class="btn btn-full primary" title="Render at full resolution and set as your Windows desktop wallpaper immediately">
                  Set as Windows Wallpaper
                </button>
                <button id="wp-save-png-btn" type="button" class="btn btn-full" title="Save wallpaper PNG to disk">
                  Save Wallpaper PNG...
                </button>
                <button id="wp-apply-video" type="button" class="btn btn-full" title="Render a seamless looping MP4 wallpaper + save (for live-wallpaper apps; Windows itself needs a live-wallpaper host)">
                  Save Live Wallpaper Video (MP4)...
                </button>
                <button id="wp-apply-html" type="button" class="btn btn-full" title="Save a standalone offline .html live wallpaper (Wallpaper Engine / Lively / browser)">
                  Save Live Wallpaper (.HTML)...
                </button>
                <button id="wp-open-live-btn" type="button" class="btn btn-full" title="Open the standalone live wallpaper scene in your default browser (Wallpaper Engine / Lively preview)">
                  Open Live Wallpaper in Browser...
                </button>
                <button id="wp-send-we-btn" type="button" class="btn btn-full" title="Build a Wallpaper Engine web-wallpaper project and open it directly in Wallpaper Engine (if installed via Steam)">
                  Send to Wallpaper Engine...
                </button>
                <button id="wp-send-lively-btn" type="button" class="btn btn-full" title="Build a Lively-compatible wallpaper, copy it into the Lively library and set it (installer edition)">
                  Send to Lively Wallpaper...
                </button>
                <button id="wp-apply-live" type="button" class="btn btn-full primary" title="One button: render current image/MP4/scene, host inside this app, and show it on the Windows desktop (behind icons)">
                  Set as Live Wallpaper (Desktop)
                </button>
                <button id="wp-save-pack" type="button" class="btn btn-full" title="Save a portable pack: scene.html + wallpaper.json + LivelyInfo/LivelyProperties + scene.json + README (for my host / Wallpaper Engine / Lively)">
                  Save Wallpaper Pack...
                </button>
                <div id="wp-status" class="status-note">Ready</div>
              </section>
            </div>

            <!-- EXPORT TAB -->
            <div class="tab-panel" data-panel="export">
              <section class="panel-card">
                <div class="panel-card-title">Image Export (PNG)</div>
                <div class="two-col-inputs">
                  <div class="field-group" title="Output PNG width in pixels">
                    <label class="field-label" for="exp-png-w"><span>Width</span></label>
                    <input id="exp-png-w" class="text-input" type="number" min="64" max="7680" value="1920" />
                  </div>
                  <div class="field-group" title="Output PNG height in pixels">
                    <label class="field-label" for="exp-png-h"><span>Height</span></label>
                    <input id="exp-png-h" class="text-input" type="number" min="64" max="7680" value="1080" />
                  </div>
                </div>
                <button id="exp-match-wp-btn" type="button" class="btn btn-full" title="Copy current Wallpaper dimensions into export size">
                  Use Wallpaper Resolution
                </button>
                <button id="exp-png-btn" type="button" class="btn btn-full primary" title="Render offscreen at exact resolution including all effects and optional transparency">
                  Export PNG...
                </button>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Text Export</div>
                <button id="exp-txt-btn" type="button" class="btn btn-full" title="Save ASCII art as a plain .TXT file">
                  Save .TXT...
                </button>
                <button id="exp-copy-btn" type="button" class="btn btn-full" title="Copy plain ASCII text to the Windows clipboard">
                  Copy ASCII to Clipboard
                </button>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Looping Animation (3D / Scenes)</div>
                <div class="field-group" title="Output resolution for GIF and Video exports">
                  <label class="field-label" for="exp-anim-res"><span>Loop Resolution</span></label>
                  <select id="exp-anim-res" class="select-input">
                    <option value="800x600">800 × 600 (Fast)</option>
                    <option value="1280x720" selected>1280 × 720 (HD)</option>
                    <option value="1920x1080">1920 × 1080 (Full HD)</option>
                    <option value="2560x1440">2560 × 1440 (QHD)</option>
                    <option value="3840x2160">3840 × 2160 (4K UHD)</option>
                    <option value="800x800">800 × 800 (Square)</option>
                  </select>
                </div>
                <div class="field-group" title="Duration of one full seamless loop">
                  <label class="field-label" for="exp-anim-duration"><span>Loop Duration</span></label>
                  <select id="exp-anim-duration" class="select-input">
                    <option value="2">2s Loop (Fast)</option>
                    <option value="4" selected>4s Smooth Loop</option>
                    <option value="8">8s Cinematic Loop</option>
                    <option value="15">15s Epic Loop</option>
                    <option value="30">30s Grand Loop</option>
                  </select>
                </div>
                <div class="field-group" title="Frame rate for MP4 and WebM video exports">
                  <label class="field-label" for="exp-anim-fps"><span>Video Frame Rate</span></label>
                  <select id="exp-anim-fps" class="select-input">
                    <option value="24">24 FPS (Cinematic)</option>
                    <option value="30" selected>30 FPS (Standard)</option>
                    <option value="60">60 FPS (Ultra Smooth)</option>
                  </select>
                </div>
                <div class="field-group" title="MP4 / WebM encode quality. Higher = bigger file, sharper motion.">
                  <label class="field-label" for="exp-video-quality"><span>Video Quality Preset</span></label>
                  <select id="exp-video-quality" class="select-input">
                    <option value="balanced">Balanced (smaller file)</option>
                    <option value="high" selected>High (sharp, great for wallpaper)</option>
                    <option value="ultra">Ultra (very sharp, larger file)</option>
                    <option value="max">Max (bitrate-unlimited, huge file)</option>
                  </select>
                </div>
                <button id="exp-gif-btn" type="button" class="btn btn-full" title="Export a seamless looping animated GIF">
                  Export Animated GIF...
                </button>
                <button id="exp-webm-btn" type="button" class="btn btn-full" title="Export a seamless looping WebM video">
                  Export WebM Video...
                </button>
                <button id="exp-mp4-btn" type="button" class="btn btn-full primary" title="Export a seamless looping MP4 video — best for desktop wallpaper apps">
                  Export MP4 Video... (Tuff Wallpaper)
                </button>
                <div id="exp-progress-wrap" class="progress-bar-wrap">
                  <div id="exp-progress-fill" class="progress-bar-fill"></div>
                </div>
              </section>

              <section class="panel-card">
                <div class="panel-card-title">Live Wallpaper (.HTML)</div>
                <button id="exp-html-btn" type="button" class="btn btn-full primary" title="Export a standalone 100% offline HTML file reproducing this exact scene and settings">
                  Export Live Wallpaper (.HTML)...
                </button>
                <div id="exp-status" class="status-note">Ready</div>
              </section>
            </div>
          </div>
        </aside>

        <main id="viewport-wrap" class="viewport-wrap">
          <div id="viewport-frame" class="viewport-frame">
            <div id="viewport-host" class="viewport-canvas-host"></div>
            <div id="render-recovery-overlay" class="render-recovery-overlay" role="status" aria-live="polite" hidden>
              Graphics paused after a WebGL reset. Waiting for the GPU to recover…
            </div>
            <div id="safe-zones-overlay" class="safe-zones-overlay"></div>
            <div id="split-handle" class="split-handle" title="Drag to adjust Split Screen position">
              <div class="split-handle-grip"></div>
            </div>
          </div>
          <div id="drop-overlay" class="drop-overlay">
            <div class="drop-overlay-title">Drop file to load</div>
            <div class="drop-overlay-sub">.OBJ, .GLB, .GLTF, .STL, Images, GIFs, SVGs, TGA, PPM, or Videos</div>
          </div>
          <button id="zen-exit-pill" type="button" class="zen-exit-pill" title="Exit Zen Mode (F11 or Esc)">Exit Zen (F11)</button>
          <div id="hint-pill" class="hint-pill">Drag: Orbit · Scroll: Zoom · [ / ]: Presets · F11: Zen · ? Shortcuts</div>
          <div id="hud-pill" class="hud">
            <span>FPS: <strong id="hud-fps">--</strong></span>
            <span>Grid: <strong id="hud-grid">-- × --</strong></span>
          </div>
        </main>
      </div>
    </div>

    <!-- PRESETS MODAL -->
    <div id="presets-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Presets Manager">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-title">Presets Manager <span id="preset-count-pill" class="value-pill" style="margin-left:6px;">${BUILTIN_PRESETS.length}</span></span>
          <button type="button" class="btn icon-btn" data-close-modal="presets-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="preset-save-row">
            <input id="preset-name-input" class="text-input" type="text" maxlength="48" placeholder="New preset name..." />
            <button id="preset-save-btn" type="button" class="btn primary">Save Current</button>
          </div>
          <div style="display:flex; gap:8px;">
            <button id="preset-import-btn" type="button" class="btn" style="flex:1;">Import JSON...</button>
            <button id="preset-export-all-btn" type="button" class="btn" style="flex:1;">Export All Custom JSON...</button>
            <input id="preset-import-input" class="hidden-input" type="file" accept=".json,application/json" />
          </div>
          <input id="preset-search-input" class="text-input" type="text" placeholder="Filter presets (e.g. cyber, 800, chrome, retro)..." style="font-family: var(--font-ui);" />
          <div class="preset-cat-pills" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;">
            <button type="button" class="mini-pill active" data-preset-cat="all">All</button>
            <button type="button" class="mini-pill" data-preset-cat="animated">Animated</button>
            <button type="button" class="mini-pill" data-preset-cat="shape">Shapes</button>
            <button type="button" class="mini-pill" data-preset-cat="anime">Anime</button>
            <button type="button" class="mini-pill" data-preset-cat="retro">Retro (≤100c)</button>
            <button type="button" class="mini-pill" data-preset-cat="ultra">Ultra (600c+)</button>
          </div>
          <button id="preset-random-btn" type="button" class="btn primary" style="margin-top:8px;padding:6px 14px;font-size:12px;">🎲 Load Random Preset</button>
          <div id="preset-list" class="preset-list"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" data-close-modal="presets-modal">Close</button>
        </div>
      </div>
    </div>

    <!-- SHORTCUTS MODAL -->
    <div id="shortcuts-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Keyboard Shortcuts">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-title">Keyboard &amp; Mouse Shortcuts</span>
          <button type="button" class="btn icon-btn" data-close-modal="shortcuts-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="shortcut-list">
            <div class="shortcut-row"><span>Pause / Resume Auto-Rotate</span><span class="kbd">Space</span></div>
            <div class="shortcut-row"><span>Reset Camera &amp; Rotation</span><span class="kbd">R</span></div>
            <div class="shortcut-row"><span>Previous / Next Preset</span><span class="kbd">[ / ]</span></div>
            <div class="shortcut-row"><span>Random Preset</span><span class="kbd">G</span></div>
            <div class="shortcut-row"><span>Cycle Wallpaper Quality</span><span class="kbd">Q</span></div>
            <div class="shortcut-row"><span>Cycle Wallpaper Frame Rate</span><span class="kbd">F</span></div>
            <div class="shortcut-row"><span>Pause / Resume Wallpaper</span><span class="kbd">P</span></div>
            <div class="shortcut-row"><span>Toggle Drag on Desktop</span><span class="kbd">D</span></div>
            <div class="shortcut-row"><span>Minimize to Tray / Close</span><span class="kbd">M</span></div>
            <div class="shortcut-row"><span>Toggle Zen Fullscreen Mode</span><span class="kbd">F11</span></div>
            <div class="shortcut-row"><span>Undo Settings Change</span><span class="kbd">Ctrl + Z</span></div>
            <div class="shortcut-row"><span>Redo Settings Change</span><span class="kbd">Ctrl + Y</span></div>
            <div class="shortcut-row"><span>Show / Hide Shortcuts</span><span class="kbd">?</span></div>
            <div class="shortcut-row"><span>Close Modal</span><span class="kbd">Esc</span></div>
            <div class="shortcut-row"><span>Orbit / Zoom / Pan 3D View</span><span class="kbd">Left / Scroll / Right</span></div>
            <div class="shortcut-row"><span>Load 3D Model, GIF, Image, or Video</span><span class="kbd">Drag &amp; Drop</span></div>
            <div class="shortcut-row"><span>Paste Clipboard Image</span><span class="kbd">Ctrl + V</span></div>
          </div>
        </div>
        <div class="modal-footer">
          <button id="open-welcome-btn" type="button" class="btn">Quick Start Tips</button>
          <button type="button" class="btn primary" data-close-modal="shortcuts-modal">Got It</button>
        </div>
      </div>
    </div>

    <!-- FIRST-LAUNCH WELCOME MODAL -->
    <div id="welcome-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Welcome to ASCII Gen">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-title">Welcome to ASCII Gen</span>
          <button type="button" class="btn icon-btn" data-close-modal="welcome-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="tip-list">
            <div class="tip-card">
              <div class="tip-num">1</div>
              <div>
                <div class="tip-title">Pick or Drop Anything</div>
                <div class="tip-desc">Try 10 built-in 3D shapes, toggle your webcam, or drag-and-drop <code>.OBJ</code>, <code>.GLB</code>, <code>.STL</code> models, images, or videos directly onto the viewport.</div>
              </div>
            </div>
            <div class="tip-card">
              <div class="tip-num">2</div>
              <div>
                <div class="tip-title">Style in Real Time on the GPU</div>
                <div class="tip-desc">Customize character sets, dithering, edge outlines, color gradients, 3D materials, and CRT effects smoothly at high resolutions.</div>
              </div>
            </div>
            <div class="tip-card">
              <div class="tip-num">3</div>
              <div>
                <div class="tip-title">Export &amp; Desktop Wallpaper</div>
                <div class="tip-desc">Save crisp PNGs, plain <code>.TXT</code>, seamless looping GIF/WebM videos, offline <code>.HTML</code> live wallpapers, or apply directly as your Windows wallpaper.</div>
              </div>
            </div>
            <div class="tip-card">
              <div class="tip-num">5</div>
              <div>
                <div class="tip-title">Export MP4 "Tuff" Wallpapers</div>
                <div class="tip-desc">In the Export tab, choose MP4 with 4K resolution, 60 FPS, and Ultra/Max quality. The encoder uses high bitrates (up to 35 Mbps) for sharp, cinema-grade looping desktop wallpapers.</div>
              </div>
            </div>
            <div class="tip-card">
              <div class="tip-num">6</div>
              <div>
                <div class="tip-title">System Tray</div>
                <div class="tip-desc">Closing the window keeps ASCII Gen in the tray (optional). The tray menu lets you pause, rotate, change quality/FPS, and stop the live wallpaper without reopening the app.</div>
              </div>
            </div>
            <div class="tip-card">
              <div class="tip-num">7</div>
              <div>
                <div class="tip-title">Desktop Drag-to-Orbit</div>
                <div class="tip-desc">With the live wallpaper applied, left-drag on an empty desktop area to orbit the 3D scene. Icons, taskbar, and windows keep working. Toggle with <kbd>D</kbd>.</div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button id="welcome-start-btn" type="button" class="btn primary">Start Creating</button>
        </div>
      </div>
    </div>

    <!-- THEME & STUDIO OPTIONS MODAL -->
    <div id="theme-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Theme and Studio Options">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-title">Theme &amp; Studio Options</span>
          <button type="button" class="btn icon-btn" data-close-modal="theme-modal">✕</button>
        </div>
        <div class="modal-body">
          <section class="panel-card">
            <div class="panel-card-title">UI Accent Color</div>
            <div class="swatch-grid">
              ${accentSwatchesHtml}
            </div>
            <div class="color-row" style="margin-top:4px;">
              <span class="field-label">Custom Accent</span>
              <div class="color-picker-wrap">
                <span id="ui-accent-hex" class="value-pill">#39ff9e</span>
                <input id="ui-accent-input" type="color" class="color-input" />
              </div>
            </div>
          </section>

          <section class="panel-card">
            <div class="panel-card-title">UI Surface Theme</div>
            <div class="pill-grid">
              ${surfaceButtonsHtml}
            </div>
          </section>

          <section class="panel-card">
            <div class="panel-card-title">Viewport &amp; Camera Options</div>
            <label class="toggle-row" title="Show or hide FPS & Grid counter in the viewport">
              <span>Show FPS &amp; Grid HUD</span>
              <input id="ui-show-hud-toggle" type="checkbox" class="switch" />
            </label>
            <label class="toggle-row" title="Show or hide bottom mouse controls hint">
              <span>Show Control Hints</span>
              <input id="ui-show-hints-toggle" type="checkbox" class="switch" />
            </label>
            <div class="field-group" title="Adjust 3D camera perspective field of view">
              <label class="field-label" for="fov-slider">
                <span>Camera FOV</span>
                <span id="fov-value" class="value-pill">45°</span>
              </label>
              <input id="fov-slider" class="range-full" type="range" min="25" max="75" step="1" />
            </div>
            <div class="field-group" title="Adjust Split Screen divider position (10% to 90%)">
              <label class="field-label" for="split-pos-slider">
                <span>Split Divider Position</span>
                <span id="split-pos-value" class="value-pill">50%</span>
              </label>
              <input id="split-pos-slider" class="range-full" type="range" min="0.1" max="0.9" step="0.01" />
            </div>
          </section>
        </div>
        <div class="modal-footer" style="justify-content: space-between;">
          <button id="reset-all-settings-btn" type="button" class="btn danger">Reset All Settings</button>
          <button type="button" class="btn primary" data-close-modal="theme-modal">Done</button>
        </div>
      </div>
    </div>
  `;

  const toasts = new ToastManager(root);

  const appShellEl = root.querySelector<HTMLElement>('#app-shell')!;
  const host = root.querySelector<HTMLElement>('#viewport-host')!;
  const viewportWrap = root.querySelector<HTMLElement>('#viewport-wrap')!;
  const viewportFrame = root.querySelector<HTMLElement>('#viewport-frame')!;
  const safeZonesOverlay = root.querySelector<HTMLElement>('#safe-zones-overlay')!;
  const renderRecoveryOverlay = root.querySelector<HTMLElement>('#render-recovery-overlay')!;
  const dropOverlay = root.querySelector<HTMLElement>('#drop-overlay')!;
  const zenBtn = root.querySelector<HTMLButtonElement>('#zen-btn')!;
  const zenExitPill = root.querySelector<HTMLButtonElement>('#zen-exit-pill')!;

  const topColsSlider = root.querySelector<HTMLInputElement>('#top-columns-slider')!;
  const topColsValue = root.querySelector<HTMLElement>('#top-columns-value')!;
  const asciiColsSlider = root.querySelector<HTMLInputElement>('#ascii-columns-slider')!;
  const asciiColsValue = root.querySelector<HTMLElement>('#ascii-columns-value')!;

  const speedSlider = root.querySelector<HTMLInputElement>('#speed-slider')!;
  const speedValue = root.querySelector<HTMLElement>('#speed-value')!;
  const rotateBtn = root.querySelector<HTMLButtonElement>('#toggle-rotate')!;
  const resetBtn = root.querySelector<HTMLButtonElement>('#reset-view')!;
  const topResetAllBtn = root.querySelector<HTMLButtonElement>('#top-reset-all-btn')!;
  const undoBtn = root.querySelector<HTMLButtonElement>('#undo-btn')!;
  const redoBtn = root.querySelector<HTMLButtonElement>('#redo-btn')!;
  const appVersion = root.querySelector<HTMLElement>('#app-version')!;
  void window.asciiGen
    ?.getAppInfo()
    .then((info) => {
      appVersion.textContent = `v${info.version}`;
    })
    .catch((err: unknown) => {
      console.error('Could not read the app version:', err);
    });
  const presetsBtn = root.querySelector<HTMLButtonElement>('#presets-btn')!;
  const themeBtn = root.querySelector<HTMLButtonElement>('#theme-btn')!;
  const shortcutsBtn = root.querySelector<HTMLButtonElement>('#shortcuts-btn')!;
  const splitHandle = root.querySelector<HTMLElement>('#split-handle')!;
  const hintPill = root.querySelector<HTMLElement>('#hint-pill')!;
  const hudPill = root.querySelector<HTMLElement>('#hud-pill')!;
  const hudFps = root.querySelector<HTMLElement>('#hud-fps')!;
  const hudGrid = root.querySelector<HTMLElement>('#hud-grid')!;
  const activeSourcePill = root.querySelector<HTMLElement>('#active-source-pill')!;

  const animatedSceneGrid = root.querySelector<HTMLElement>('#animated-scene-grid')!;
  const animSearchInput = root.querySelector<HTMLInputElement>('#anim-search-input')!;
  const animSearchClear = root.querySelector<HTMLButtonElement>('#anim-search-clear')!;
  const animCountPill = root.querySelector<HTMLElement>('#anim-count-pill')!;
  const animPlaybackWrap = root.querySelector<HTMLElement>('#anim-playback-wrap')!;
  const animPlayBtn = root.querySelector<HTMLButtonElement>('#anim-play-btn')!;
  const animPhaseVal = root.querySelector<HTMLElement>('#anim-phase-val')!;
  const animPhaseSlider = root.querySelector<HTMLInputElement>('#anim-phase-slider')!;
  const animSpeedSlider = root.querySelector<HTMLInputElement>('#anim-speed-slider')!;
  const animSpeedVal = root.querySelector<HTMLElement>('#anim-speed-val')!;
  const shapeGrid = root.querySelector<HTMLElement>('#shape-grid')!;
  const shapeSearchInput = root.querySelector<HTMLInputElement>('#shape-search-input')!;
  const shapeSearchClear = root.querySelector<HTMLButtonElement>('#shape-search-clear')!;
  const shapeCountPill = root.querySelector<HTMLElement>('#shape-count-pill')!;
  const text3dField = root.querySelector<HTMLElement>('#text3d-field')!;
  const text3dInput = root.querySelector<HTMLInputElement>('#text3d-input')!;
  const pickModelBtn = root.querySelector<HTMLButtonElement>('#pick-model-btn')!;
  const modelInput = root.querySelector<HTMLInputElement>('#model-file-input')!;
  const projectInput = root.querySelector<HTMLInputElement>('#project-file-input')!;
  const pickMediaBtn = root.querySelector<HTMLButtonElement>('#pick-media-btn')!;
  const pasteMediaBtn = root.querySelector<HTMLButtonElement>('#paste-media-btn')!;
  const mediaInput = root.querySelector<HTMLInputElement>('#media-file-input')!;
  const onlineMediaProvider = root.querySelector<HTMLSelectElement>('#online-media-provider')!;
  const onlineMediaSourceDescription = root.querySelector<HTMLElement>('#online-media-source-description')!;
  const pixabayKeyControls = root.querySelector<HTMLElement>('#pixabay-key-controls')!;
  const pixabayQuickSearches = root.querySelector<HTMLElement>('#pixabay-quick-searches')!;
  const pixabayKeyInput = root.querySelector<HTMLInputElement>('#pixabay-key-input')!;
  const pixabaySaveKeyBtn = root.querySelector<HTMLButtonElement>('#pixabay-save-key')!;
  const pixabayRemoveKeyBtn = root.querySelector<HTMLButtonElement>('#pixabay-remove-key')!;
  const pixabayKeyStatus = root.querySelector<HTMLElement>('#pixabay-key-status')!;
  const pixabayGetKeyLink = root.querySelector<HTMLAnchorElement>('#pixabay-get-key')!;
  const pixabayJoinLink = root.querySelector<HTMLAnchorElement>('#pixabay-join')!;
  const pixabayQueryInput = root.querySelector<HTMLInputElement>('#pixabay-query')!;
  const pixabayImageType = root.querySelector<HTMLSelectElement>('#pixabay-image-type')!;
  const pixabayOrientation = root.querySelector<HTMLSelectElement>('#pixabay-orientation')!;
  const pixabaySearchBtn = root.querySelector<HTMLButtonElement>('#pixabay-search')!;
  const pixabaySearchStatus = root.querySelector<HTMLElement>('#pixabay-search-status')!;
  const pixabaySourceLink = root.querySelector<HTMLAnchorElement>('#pixabay-source-link')!;
  const pixabayResults = root.querySelector<HTMLElement>('#pixabay-results')!;
  const reliefDepthGroup = root.querySelector<HTMLElement>('#relief-depth-group')!;
  const reliefDepthSlider = root.querySelector<HTMLInputElement>('#relief-depth-slider')!;
  const reliefDepthValue = root.querySelector<HTMLElement>('#relief-depth-value')!;
  const mediaPlaybackWrap = root.querySelector<HTMLElement>('#media-playback-wrap')!;
  const mediaPlayBtn = root.querySelector<HTMLButtonElement>('#media-play-btn')!;
  const mediaPhaseVal = root.querySelector<HTMLElement>('#media-phase-val')!;
  const mediaPhaseSlider = root.querySelector<HTMLInputElement>('#media-phase-slider')!;
  const mediaSpeedSlider = root.querySelector<HTMLInputElement>('#media-speed-slider')!;
  const mediaSpeedVal = root.querySelector<HTMLElement>('#media-speed-val')!;
  const webcamBtn = root.querySelector<HTMLButtonElement>('#webcam-toggle-btn')!;
  const sourceStatus = root.querySelector<HTMLElement>('#source-status')!;

  const charsetSelect = root.querySelector<HTMLSelectElement>('#charset-select')!;
  const customCharsetGroup = root.querySelector<HTMLElement>('#custom-charset-group')!;
  const customCharsetInput = root.querySelector<HTMLInputElement>('#custom-charset-input')!;
  const crispGlyphsToggle = root.querySelector<HTMLInputElement>('#crisp-glyphs-toggle')!;
  const invertToggle = root.querySelector<HTMLInputElement>('#invert-toggle')!;
  const contrastSlider = root.querySelector<HTMLInputElement>('#contrast-slider')!;
  const contrastValue = root.querySelector<HTMLElement>('#contrast-value')!;
  const brightnessSlider = root.querySelector<HTMLInputElement>('#brightness-slider')!;
  const brightnessValue = root.querySelector<HTMLElement>('#brightness-value')!;
  const gammaSlider = root.querySelector<HTMLInputElement>('#gamma-slider')!;
  const gammaValue = root.querySelector<HTMLElement>('#gamma-value')!;
  const edgeToggle = root.querySelector<HTMLInputElement>('#edge-toggle')!;
  const edgeThresholdGroup = root.querySelector<HTMLElement>('#edge-threshold-group')!;
  const edgeThresholdSlider = root.querySelector<HTMLInputElement>('#edge-threshold-slider')!;
  const edgeThresholdValue = root.querySelector<HTMLElement>('#edge-threshold-value')!;

  const customGradientGroup = root.querySelector<HTMLElement>('#custom-gradient-group')!;
  const gradAInput = root.querySelector<HTMLInputElement>('#grad-a-input')!;
  const gradAHex = root.querySelector<HTMLElement>('#grad-a-hex')!;
  const gradBInput = root.querySelector<HTMLInputElement>('#grad-b-input')!;
  const gradBHex = root.querySelector<HTMLElement>('#grad-b-hex')!;
  const colorQuantizationSlider = root.querySelector<HTMLInputElement>('#color-quantization-slider')!;
  const colorQuantizationValue = root.querySelector<HTMLElement>('#color-quantization-value')!;
  const colorDitheringToggle = root.querySelector<HTMLInputElement>('#color-dithering-toggle')!;
  const bgColorInput = root.querySelector<HTMLInputElement>('#bg-color-input')!;
  const bgHex = root.querySelector<HTMLElement>('#bg-hex')!;
  const transparentBgToggle = root.querySelector<HTMLInputElement>('#transparent-bg-toggle')!;

  const keyIntensitySlider = root.querySelector<HTMLInputElement>('#key-intensity-slider')!;
  const keyIntensityValue = root.querySelector<HTMLElement>('#key-intensity-value')!;
  const lightAngleSlider = root.querySelector<HTMLInputElement>('#light-angle-slider')!;
  const lightAngleValue = root.querySelector<HTMLElement>('#light-angle-value')!;
  const ambientSlider = root.querySelector<HTMLInputElement>('#ambient-slider')!;
  const ambientValue = root.querySelector<HTMLElement>('#ambient-value')!;
  const rimIntensitySlider = root.querySelector<HTMLInputElement>('#rim-intensity-slider')!;
  const rimIntensityValue = root.querySelector<HTMLElement>('#rim-intensity-value')!;
  const lightHeightSlider = root.querySelector<HTMLInputElement>('#light-height-slider')!;
  const lightHeightValue = root.querySelector<HTMLElement>('#light-height-value')!;
  const keyColorInput = root.querySelector<HTMLInputElement>('#key-color-input')!;
  const ambientColorInput = root.querySelector<HTMLInputElement>('#ambient-color-input')!;
  const rimColorInput = root.querySelector<HTMLInputElement>('#rim-color-input')!;

  const wpPreviewToggle = root.querySelector<HTMLInputElement>('#wp-preview-toggle')!;
  const wpGuidesToggle = root.querySelector<HTMLInputElement>('#wp-guides-toggle')!;
  const wpPresetSelect = root.querySelector<HTMLSelectElement>('#wp-preset-select')!;
  const wpWidthInput = root.querySelector<HTMLInputElement>('#wp-width-input')!;
  const wpHeightInput = root.querySelector<HTMLInputElement>('#wp-height-input')!;
  const wpOffsetX = root.querySelector<HTMLInputElement>('#wp-offset-x')!;
  const wpOffsetXVal = root.querySelector<HTMLElement>('#wp-offset-x-val')!;
  const wpOffsetY = root.querySelector<HTMLInputElement>('#wp-offset-y')!;
  const wpOffsetYVal = root.querySelector<HTMLElement>('#wp-offset-y-val')!;
  const wpResetOffsetBtn = root.querySelector<HTMLButtonElement>('#wp-reset-offset')!;
  const wpMotionToggle = root.querySelector<HTMLInputElement>('#wp-motion-toggle')!;
  const wpMotionSpeed = root.querySelector<HTMLInputElement>('#wp-motion-speed')!;
  const wpMotionSpeedVal = root.querySelector<HTMLElement>('#wp-motion-speed-val')!;
  const wpDesktopDragToggle = root.querySelector<HTMLInputElement>('#wp-desktop-drag-toggle')!;
  const wpQualitySelect = root.querySelector<HTMLSelectElement>('#wp-quality-select')!;
  const wpFpsSelect = root.querySelector<HTMLSelectElement>('#wp-fps-select')!;
  const wpPauseToggle = root.querySelector<HTMLInputElement>('#wp-pause-toggle')!;
  const wpBatteryToggle = root.querySelector<HTMLInputElement>('#wp-battery-toggle')!;
  const wpApplyBtn = root.querySelector<HTMLButtonElement>('#wp-apply-btn')!;
  const wpSavePngBtn = root.querySelector<HTMLButtonElement>('#wp-save-png-btn')!;
  const wpApplyVideoBtn = root.querySelector<HTMLButtonElement>('#wp-apply-video')!;
  const wpApplyHtmlBtn = root.querySelector<HTMLButtonElement>('#wp-apply-html')!;
  const wpStatus = root.querySelector<HTMLElement>('#wp-status')!;

  const expPngW = root.querySelector<HTMLInputElement>('#exp-png-w')!;
  const expPngH = root.querySelector<HTMLInputElement>('#exp-png-h')!;
  const expMatchWpBtn = root.querySelector<HTMLButtonElement>('#exp-match-wp-btn')!;
  const expPngBtn = root.querySelector<HTMLButtonElement>('#exp-png-btn')!;
  const expTxtBtn = root.querySelector<HTMLButtonElement>('#exp-txt-btn')!;
  const expCopyBtn = root.querySelector<HTMLButtonElement>('#exp-copy-btn')!;
  const expAnimRes = root.querySelector<HTMLSelectElement>('#exp-anim-res')!;
  const expAnimDur = root.querySelector<HTMLSelectElement>('#exp-anim-duration')!;
  const expAnimFps = root.querySelector<HTMLSelectElement>('#exp-anim-fps')!;
  const expVideoQuality = root.querySelector<HTMLSelectElement>('#exp-video-quality')!;
  const expGifBtn = root.querySelector<HTMLButtonElement>('#exp-gif-btn')!;
  const expWebmBtn = root.querySelector<HTMLButtonElement>('#exp-webm-btn')!;
  const expMp4Btn = root.querySelector<HTMLButtonElement>('#exp-mp4-btn')!;
  const expHtmlBtn = root.querySelector<HTMLButtonElement>('#exp-html-btn')!;
  const expProgressWrap = root.querySelector<HTMLElement>('#exp-progress-wrap')!;
  const expProgressFill = root.querySelector<HTMLElement>('#exp-progress-fill')!;
  const expStatus = root.querySelector<HTMLElement>('#exp-status')!;

  const presetsModal = root.querySelector<HTMLElement>('#presets-modal')!;
  const themeModal = root.querySelector<HTMLElement>('#theme-modal')!;
  const shortcutsModal = root.querySelector<HTMLElement>('#shortcuts-modal')!;
  const welcomeModal = root.querySelector<HTMLElement>('#welcome-modal')!;
  const uiAccentInput = root.querySelector<HTMLInputElement>('#ui-accent-input')!;
  const uiAccentHex = root.querySelector<HTMLElement>('#ui-accent-hex')!;
  const uiShowHudToggle = root.querySelector<HTMLInputElement>('#ui-show-hud-toggle')!;
  const uiShowHintsToggle = root.querySelector<HTMLInputElement>('#ui-show-hints-toggle')!;
  const fovSlider = root.querySelector<HTMLInputElement>('#fov-slider')!;
  const fovValue = root.querySelector<HTMLElement>('#fov-value')!;
  const splitPosSlider = root.querySelector<HTMLInputElement>('#split-pos-slider')!;
  const splitPosValue = root.querySelector<HTMLElement>('#split-pos-value')!;
  const resetAllSettingsBtn = root.querySelector<HTMLButtonElement>('#reset-all-settings-btn')!;
  const presetNameInput = root.querySelector<HTMLInputElement>('#preset-name-input')!;
  const presetSearchInput = root.querySelector<HTMLInputElement>('#preset-search-input')!;
  const presetCountPill = root.querySelector<HTMLElement>('#preset-count-pill')!;
  const presetSaveBtn = root.querySelector<HTMLButtonElement>('#preset-save-btn')!;
  const presetImportBtn = root.querySelector<HTMLButtonElement>('#preset-import-btn')!;
  const presetImportInput = root.querySelector<HTMLInputElement>('#preset-import-input')!;
  const presetExportAllBtn = root.querySelector<HTMLButtonElement>('#preset-export-all-btn')!;
  const presetListEl = root.querySelector<HTMLElement>('#preset-list')!;
  const presetRandomBtn = root.querySelector<HTMLButtonElement>('#preset-random-btn')!;
  const welcomeStartBtn = root.querySelector<HTMLButtonElement>('#welcome-start-btn')!;
  const openWelcomeBtn = root.querySelector<HTMLButtonElement>('#open-welcome-btn')!;

  const setStatus = (el: HTMLElement, message: string, isError = false) => {
    el.textContent = message;
    el.classList.toggle('error', isError);
  };

  const engine = new AsciiEngine(host, state, (stats) => {
    renderRecoveryOverlay.hidden = !stats.contextLost;
    if (stats.fps > 0) hudFps.textContent = String(stats.fps);
    hudGrid.textContent = `${stats.columns} × ${stats.rows}`;
    activeSourcePill.textContent = stats.sourceLabel;
    if (stats.animationPlaying) {
      const pct = `${Math.round(stats.animationPhase * 100)}%`;
      const val = stats.animationPhase.toFixed(3);
      if (state.sourceKind === 'animated') {
        animPhaseSlider.value = val;
        animPhaseVal.textContent = pct;
      } else if (state.sourceKind === 'image' || state.sourceKind === 'video') {
        mediaPhaseSlider.value = val;
        mediaPhaseVal.textContent = pct;
      }
    }
  });

  const renderSafeZones = () => {
    const isPortrait = state.wallpaper.height > state.wallpaper.width;
    if (isPortrait) {
      safeZonesOverlay.innerHTML = `
        <div class="safe-zone-box" style="left:14%; top:10%; width:72%; height:22%;">
          <span class="safe-zone-label">Clock / Widgets</span>
        </div>
        <div class="safe-zone-box" style="left:8%; bottom:5%; width:84%; height:16%;">
          <span class="safe-zone-label">Dock / Icons</span>
        </div>
      `;
    } else {
      safeZonesOverlay.innerHTML = `
        <div class="safe-zone-box" style="left:2%; top:4%; width:18%; height:82%;">
          <span class="safe-zone-label">Desktop Icons</span>
        </div>
        <div class="safe-zone-box" style="right:2.5%; top:5%; width:22%; height:24%;">
          <span class="safe-zone-label">Clock / Widgets</span>
        </div>
        <div class="safe-zone-box" style="left:0; bottom:0; width:100%; height:6%; border-radius:0;">
          <span class="safe-zone-label">Windows Taskbar</span>
        </div>
      `;
    }
  };

  const updateWallpaperFrameLayout = () => {
    const enabled = state.wallpaper.enabled;
    viewportWrap.classList.toggle('wallpaper-mode', enabled);
    safeZonesOverlay.classList.toggle('visible', enabled && state.wallpaper.showSafeZones);

    if (!enabled) {
      viewportFrame.style.width = '100%';
      viewportFrame.style.height = '100%';
      return;
    }

    renderSafeZones();
    const availW = Math.max(120, viewportWrap.clientWidth - 36);
    const availH = Math.max(120, viewportWrap.clientHeight - 36);
    const targetAspect =
      Math.max(1, state.wallpaper.width) / Math.max(1, state.wallpaper.height);

    let frameW = availW;
    let frameH = frameW / targetAspect;
    if (frameH > availH) {
      frameH = availH;
      frameW = frameH * targetAspect;
    }

    viewportFrame.style.width = `${Math.floor(frameW)}px`;
    viewportFrame.style.height = `${Math.floor(frameH)}px`;
  };

  const syncUndoRedoButtons = () => {
    undoBtn.disabled = !history.canUndo();
    redoBtn.disabled = !history.canRedo();
  };

  const syncShapeButtons = (activeShape: BuiltInShapeId | null) => {
    shapeGrid.querySelectorAll<HTMLButtonElement>('.shape-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.shape === activeShape);
    });
    text3dField.style.display = activeShape === 'text3d' ? 'flex' : 'none';
  };

  const syncPlaybackSpeedUi = (spd: number) => {
    const str = String(spd);
    const label = `${spd.toFixed(2)}×`;
    animSpeedSlider.value = str;
    mediaSpeedSlider.value = str;
    animSpeedVal.textContent = label;
    mediaSpeedVal.textContent = label;
  };

  const syncAnimPlaybackUi = () => {
    const playing = engine.isAnimationPlaying();
    animPlayBtn.textContent = playing ? 'Pause Anim' : 'Play Anim';
    animPlayBtn.classList.toggle('active', playing);
    mediaPlayBtn.textContent = playing ? 'Pause Media' : 'Play Media';
    mediaPlayBtn.classList.toggle('active', playing);
    mediaPlaybackWrap.style.display = engine.hasAnimatedMedia() ? 'flex' : 'none';
  };

  const syncAnimatedButtons = (activeScene: AnimatedSceneId | null) => {
    animatedSceneGrid.querySelectorAll<HTMLButtonElement>('.shape-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.animScene === activeScene);
    });
    animPlaybackWrap.style.display = activeScene ? 'flex' : 'none';
    syncAnimPlaybackUi();
  };

  const applySubjectForState = (target: AsciiState) => {
    if (target.sourceKind === 'animated') {
      engine.setAnimatedScene(target.animatedScene);
    } else {
      engine.setBuiltInShape(target.shape, target.text3d);
    }
  };

  const syncWebcamButton = () => {
    const active = engine.isWebcamActive();
    webcamBtn.textContent = active ? 'Turn Webcam Off' : 'Turn Webcam On';
    webcamBtn.classList.toggle('danger', active);
  };

  const syncUiFromState = () => {
    applyUiTheme(state.ui);

    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === state.viewMode);
    });

    splitHandle.classList.toggle('visible', state.viewMode === 'split');
    splitHandle.style.left = `${(state.splitPosition * 100).toFixed(2)}%`;

    topColsSlider.value = String(state.columns);
    asciiColsSlider.value = String(state.columns);
    topColsValue.textContent = String(state.columns);
    asciiColsValue.textContent = String(state.columns);
    root.querySelectorAll<HTMLButtonElement>('[data-quick-cols]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.quickCols) === state.columns);
    });

    speedSlider.value = String(state.autoRotateSpeed);
    speedValue.textContent = state.autoRotateSpeed.toFixed(2);
    rotateBtn.classList.toggle('active', state.autoRotate);
    wpMotionToggle.checked = state.autoRotate;
    wpMotionSpeed.value = String(state.autoRotateSpeed);
    wpMotionSpeedVal.textContent = state.autoRotateSpeed.toFixed(2);
    wpDesktopDragToggle.checked = state.desktopDrag;
    wpQualitySelect.value = state.wallpaper.quality;
    wpFpsSelect.value = String(state.wallpaper.fpsLimit);
    wpPauseToggle.checked = state.wallpaper.paused;
    wpBatteryToggle.checked = state.wallpaper.pauseOnBattery;

    root.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((b) => {
      const axis = b.dataset.axis as 'x' | 'y' | 'z';
      b.classList.toggle('active', state.rotateAxes[axis]);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-wp-axis]').forEach((b) => {
      const axis = b.dataset.wpAxis as 'x' | 'y' | 'z';
      b.classList.toggle('active', state.rotateAxes[axis]);
    });

    syncShapeButtons(state.sourceKind === 'shape' ? state.shape : null);
    syncAnimatedButtons(state.sourceKind === 'animated' ? state.animatedScene : null);
    syncPlaybackSpeedUi(state.animationSpeed);
    text3dInput.value = state.text3d;

    root.querySelectorAll<HTMLButtonElement>('[data-media-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mediaMode === state.mediaMode);
    });
    reliefDepthGroup.style.display = state.mediaMode === 'relief' ? 'flex' : 'none';
    reliefDepthSlider.value = String(state.reliefDepth);
    reliefDepthValue.textContent = state.reliefDepth.toFixed(2);

    charsetSelect.value = state.charset;
    customCharsetGroup.style.display = state.charset === 'custom' ? 'flex' : 'none';
    customCharsetInput.value = state.customCharset;
    crispGlyphsToggle.checked = state.crispGlyphs;
    invertToggle.checked = state.invert;

    contrastSlider.value = String(state.contrast);
    contrastValue.textContent = state.contrast.toFixed(2);
    brightnessSlider.value = String(state.brightness);
    brightnessValue.textContent = state.brightness.toFixed(2);
    gammaSlider.value = String(state.gamma);
    gammaValue.textContent = state.gamma.toFixed(2);

    root.querySelectorAll<HTMLButtonElement>('[data-dither]').forEach((b) => {
      b.classList.toggle('active', b.dataset.dither === state.dithering);
    });

    const ditherStrengthSlider = root.querySelector<HTMLInputElement>('#dither-strength-slider');
    const ditherStrengthValue = root.querySelector<HTMLElement>('#dither-strength-value');
    if (ditherStrengthSlider) ditherStrengthSlider.value = String(state.ditherStrength ?? 1);
    if (ditherStrengthValue) ditherStrengthValue.textContent = `${Math.round((state.ditherStrength ?? 1) * 100)}%`;

    edgeToggle.checked = state.edgeDetection;
    edgeThresholdGroup.style.display = state.edgeDetection ? 'flex' : 'none';
    edgeThresholdSlider.value = String(state.edgeThreshold);
    edgeThresholdValue.textContent = state.edgeThreshold.toFixed(2);

    root.querySelectorAll<HTMLButtonElement>('[data-palette]').forEach((b) => {
      b.classList.toggle('active', b.dataset.palette === state.palette);
    });
    customGradientGroup.style.display = state.palette === 'custom' ? 'flex' : 'none';
    gradAInput.value = state.customColorA;
    gradAHex.textContent = state.customColorA;
    gradBInput.value = state.customColorB;
    gradBHex.textContent = state.customColorB;
    colorQuantizationSlider.value = String(state.colorQuantization);
    colorQuantizationValue.textContent = `${Math.round(state.colorQuantization * 100)}%`;
    colorDitheringToggle.checked = state.colorDithering;

    bgColorInput.value = state.backgroundColor;
    bgHex.textContent = state.backgroundColor;
    transparentBgToggle.checked = state.transparentBg;
    viewportWrap.classList.toggle('checkerboard', state.transparentBg);

    keyIntensitySlider.value = String(state.lighting.keyIntensity);
    keyIntensityValue.textContent = state.lighting.keyIntensity.toFixed(2);
    lightAngleSlider.value = String(state.lighting.lightAngle);
    lightAngleValue.textContent = `${state.lighting.lightAngle}°`;
    ambientSlider.value = String(state.lighting.ambientLevel);
    ambientValue.textContent = state.lighting.ambientLevel.toFixed(2);
    rimIntensitySlider.value = String(state.lighting.rimIntensity);
    rimIntensityValue.textContent = state.lighting.rimIntensity.toFixed(2);
    lightHeightSlider.value = String(state.lighting.lightHeight);
    lightHeightValue.textContent = state.lighting.lightHeight.toFixed(2);
    keyColorInput.value = state.lighting.keyColor;
    ambientColorInput.value = state.lighting.ambientColor;
    rimColorInput.value = state.lighting.rimColor;

    root.querySelectorAll<HTMLButtonElement>('[data-material]').forEach((b) => {
      b.classList.toggle('active', b.dataset.material === state.material);
    });

    for (const item of EFFECT_ITEMS) {
      const cfg = state.effects[item.key];
      const toggle = root.querySelector<HTMLInputElement>(`[data-fx-toggle="${item.key}"]`);
      const slider = root.querySelector<HTMLInputElement>(`[data-fx-strength="${item.key}"]`);
      const val = root.querySelector<HTMLElement>(`[data-fx-val="${item.key}"]`);
      if (toggle) toggle.checked = cfg.enabled;
      if (slider) slider.value = String(cfg.strength);
      if (val) val.textContent = `${Math.round(cfg.strength * 100)}%`;
    }

    wpPreviewToggle.checked = state.wallpaper.enabled;
    wpGuidesToggle.checked = state.wallpaper.showSafeZones;
    wpPresetSelect.value = state.wallpaper.preset;
    wpWidthInput.value = String(state.wallpaper.width);
    wpHeightInput.value = String(state.wallpaper.height);
    wpOffsetX.value = String(state.wallpaper.offsetX);
    wpOffsetXVal.textContent = state.wallpaper.offsetX.toFixed(2);
    wpOffsetY.value = String(state.wallpaper.offsetY);
    wpOffsetYVal.textContent = state.wallpaper.offsetY.toFixed(2);

    uiAccentInput.value = state.ui.accentColor;
    uiAccentHex.textContent = state.ui.accentColor;
    root.querySelectorAll<HTMLButtonElement>('[data-ui-accent]').forEach((b) => {
      b.classList.toggle(
        'active',
        b.dataset.uiAccent?.toLowerCase() === state.ui.accentColor.toLowerCase(),
      );
    });
    root.querySelectorAll<HTMLButtonElement>('[data-ui-surface]').forEach((b) => {
      b.classList.toggle('active', b.dataset.uiSurface === state.ui.surface);
    });
    uiShowHudToggle.checked = state.ui.showHud;
    uiShowHintsToggle.checked = state.ui.showHints;
    hudPill.style.display = state.ui.showHud ? 'flex' : 'none';
    hintPill.style.display = state.ui.showHints ? 'block' : 'none';

    fovSlider.value = String(state.fov);
    fovValue.textContent = `${state.fov}°`;
    splitPosSlider.value = String(state.splitPosition);
    splitPosValue.textContent = `${Math.round(state.splitPosition * 100)}%`;

    updateWallpaperFrameLayout();
    syncUndoRedoButtons();
  };

  let historyTimer = 0;
  let autosaveTimer = 0;

  const scheduleAutosave = () => {
    window.clearTimeout(autosaveTimer);
    autosaveTimer = window.setTimeout(() => saveAutoSavedState(state), 180);
  };

  const commitState = (mode: 'immediate' | 'debounced' = 'immediate') => {
    engine.updateState(state);
    scheduleAutosave();
    if (mode === 'immediate') {
      window.clearTimeout(historyTimer);
      history.push(state);
      syncUndoRedoButtons();
    } else {
      window.clearTimeout(historyTimer);
      historyTimer = window.setTimeout(() => {
        history.push(state);
        syncUndoRedoButtons();
      }, 280);
    }
    void syncTray();
  };

  // Sync the renderer's wallpaper flags with the tray menu checkboxes whenever
  // state changes, so the tray reflects the current settings.
  let syncTrayDebounce = 0;
  const syncTray = () => {
    window.clearTimeout(syncTrayDebounce);
    syncTrayDebounce = window.setTimeout(() => {
      if (!window.asciiGen?.syncTrayState) return;
      window.asciiGen.syncTrayState({
        autoRotate: state.autoRotate,
        desktopDrag: state.desktopDrag,
        paused: state.wallpaper.paused,
        soundEnabled: videoSoundEnabled,
        quality: state.wallpaper.quality,
        fpsLimit: state.wallpaper.fpsLimit,
      });
    }, 200);
  };

  const applyRestoredState = (next: AsciiState, notice: string) => {
    state = cloneAsciiState(next);
    currentSourceFile = null;
    applySubjectForState(state);
    engine.updateState(state);
    syncUiFromState();
    scheduleAutosave();
    toasts.show(notice, 'info', 1800);
  };

  const performUndo = () => {
    window.clearTimeout(historyTimer);
    const prev = history.undoWithCurrentState(state);
    if (prev) applyRestoredState(prev, 'Undid change');
    else syncUndoRedoButtons();
  };

  const performRedo = () => {
    window.clearTimeout(historyTimer);
    const next = history.redoWithCurrentState(state);
    if (next) applyRestoredState(next, 'Redid change');
    else syncUndoRedoButtons();
  };

  undoBtn.addEventListener('click', performUndo);
  redoBtn.addEventListener('click', performRedo);

  const wpResizeObserver = new ResizeObserver(() => updateWallpaperFrameLayout());
  wpResizeObserver.observe(viewportWrap);

  // Sync initial UI from restored auto-saved state
  syncUiFromState();

  // Modal helpers
  const closeAllModals = () => {
    presetsModal.classList.remove('visible');
    themeModal.classList.remove('visible');
    shortcutsModal.classList.remove('visible');
    welcomeModal.classList.remove('visible');
  };

  const openModal = (modal: HTMLElement) => {
    closeAllModals();
    modal.classList.add('visible');
  };

  root.querySelectorAll<HTMLButtonElement>('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals());
  });
  [presetsModal, themeModal, shortcutsModal, welcomeModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  if (!hasSeenWelcome()) {
    openModal(welcomeModal);
  }
  welcomeStartBtn.addEventListener('click', () => {
    markWelcomeSeen();
    closeAllModals();
  });
  openWelcomeBtn.addEventListener('click', () => openModal(welcomeModal));
  themeBtn.addEventListener('click', () => openModal(themeModal));
  shortcutsBtn.addEventListener('click', () => openModal(shortcutsModal));

  // Presets manager rendering & actions
  const loadPreset = (preset: AsciiPreset) => {
    state = cloneAsciiState(preset.state);
    applySubjectForState(state);
    engine.updateState(state);
    history.push(state);
    syncUiFromState();
    syncWebcamButton();
    scheduleAutosave();
    closeAllModals();
    toasts.show(`Loaded preset "${preset.name}"`, 'success');
  };

  const renderPresetsList = () => {
    const allPresets: AsciiPreset[] = [...BUILTIN_PRESETS, ...userPresets];
    const q = presetSearchInput.value.trim().toLowerCase();
    let filtered = allPresets.filter((p) => {
      if (presetCatFilter === 'animated') return p.state.sourceKind === 'animated';
      if (presetCatFilter === 'shape') return p.state.sourceKind !== 'animated';
      if (presetCatFilter === 'anime') return p.id.startsWith('builtin-anime-');
      if (presetCatFilter === 'retro') return (p.state.columns ?? 140) <= 100;
      if (presetCatFilter === 'ultra') return (p.state.columns ?? 140) >= 600;
      return true;
    });
    if (q) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.state.shape.toLowerCase().includes(q) ||
          p.state.animatedScene.toLowerCase().includes(q) ||
          p.state.sourceKind.toLowerCase().includes(q) ||
          p.state.charset.toLowerCase().includes(q) ||
          p.state.palette.toLowerCase().includes(q) ||
          p.state.material.toLowerCase().includes(q) ||
          String(p.state.columns).includes(q),
      );
    }
    presetCountPill.textContent =
      filtered.length === allPresets.length
        ? String(allPresets.length)
        : `${filtered.length}/${allPresets.length}`;

    presetListEl.innerHTML = filtered.length
      ? filtered
          .map((p) => {
            const [fg, bg] = getPresetSwatchColors(p);
            const axesLabel =
              [
                p.state.rotateAxes.x ? 'X' : '',
                p.state.rotateAxes.y ? 'Y' : '',
                p.state.rotateAxes.z ? 'Z' : '',
              ].join('') || 'None';
            const rotMeta = p.state.autoRotate
              ? `${axesLabel} ${p.state.autoRotateSpeed.toFixed(2)}×`
              : 'Paused';
            return `
          <div class="preset-row">
            <div class="preset-row-meta">
              <span class="preset-swatches">
                <span class="swatch-dot" style="background:${fg};"></span>
                <span class="swatch-dot" style="background:${bg};"></span>
              </span>
              <span class="preset-name">${escapeHtml(p.name)}</span>
              <span class="preset-meta">${p.state.columns}c · ${escapeHtml(p.state.charset)} · ${rotMeta}</span>
              <span class="preset-badge">${p.builtIn ? 'Built-in' : 'Custom'}</span>
            </div>
            <div class="preset-actions">
              <button type="button" class="btn" data-load-preset="${escapeHtml(p.id)}">Load</button>
              <button type="button" class="btn icon-btn" data-export-preset="${escapeHtml(p.id)}" title="Export preset to JSON">⇩</button>
              ${
                p.builtIn
                  ? ''
                  : `<button type="button" class="btn danger icon-btn" data-delete-preset="${escapeHtml(p.id)}" title="Delete custom preset">✕</button>`
              }
            </div>
          </div>
        `;
          })
          .join('')
      : `<div class="shape-empty">No presets match "${escapeHtml(presetSearchInput.value.trim())}"</div>`;

    presetListEl.querySelectorAll<HTMLButtonElement>('[data-load-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = allPresets.find((p) => p.id === btn.dataset.loadPreset);
        if (found) loadPreset(found);
      });
    });

    presetListEl.querySelectorAll<HTMLButtonElement>('[data-export-preset]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const found = allPresets.find((p) => p.id === btn.dataset.exportPreset);
        if (!found) return;
        const slug = found.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'preset';
        const res = await saveWithDialog(
          `${slug}.json`,
          [{ name: 'JSON Preset', extensions: ['json'] }],
          JSON.stringify(found, null, 2),
        );
        if (!res.canceled) toasts.show(`Exported preset "${found.name}"`, 'success');
      });
    });

    presetListEl.querySelectorAll<HTMLButtonElement>('[data-delete-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        userPresets = userPresets.filter((p) => p.id !== btn.dataset.deletePreset);
        saveUserPresets(userPresets);
        renderPresetsList();
        toasts.show('Deleted preset', 'info');
      });
    });
  };

  presetsBtn.addEventListener('click', () => {
    renderPresetsList();
    openModal(presetsModal);
  });

  presetSearchInput.addEventListener('input', renderPresetsList);

  presetRandomBtn.addEventListener('click', () => {
    const allPresets: AsciiPreset[] = [...BUILTIN_PRESETS, ...userPresets];
    if (allPresets.length === 0) return;
    const pick = allPresets[Math.floor(Math.random() * allPresets.length)];
    loadPreset(pick);
    toasts.show(`Random preset: ${pick.name}`, 'success', 1400);
  });

  // Preset category filter pills
  root.querySelectorAll<HTMLButtonElement>('[data-preset-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll<HTMLButtonElement>('[data-preset-cat]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      presetCatFilter = btn.dataset.presetCat as 'all' | 'animated' | 'shape' | 'retro' | 'ultra';
      renderPresetsList();
    });
  });

  presetSaveBtn.addEventListener('click', () => {
    const name = presetNameInput.value.trim();
    if (!name) {
      toasts.show('Enter a name for the preset', 'error');
      return;
    }
    const created: AsciiPreset = {
      id: `user-${Date.now()}`,
      name: name.slice(0, 48),
      builtIn: false,
      state: cloneAsciiState(state),
    };
    userPresets = [created, ...userPresets];
    saveUserPresets(userPresets);
    presetNameInput.value = '';
    renderPresetsList();
    toasts.show(`Saved preset "${created.name}"`, 'success');
  });

  presetExportAllBtn.addEventListener('click', async () => {
    if (userPresets.length === 0) {
      toasts.show('No custom presets to export yet', 'info');
      return;
    }
    const res = await saveWithDialog(
      'ascii-gen-presets.json',
      [{ name: 'JSON Presets', extensions: ['json'] }],
      JSON.stringify(userPresets, null, 2),
    );
    if (!res.canceled) toasts.show(`Exported ${userPresets.length} custom presets`, 'success');
  });

  presetImportBtn.addEventListener('click', () => presetImportInput.click());
  presetImportInput.addEventListener('change', async () => {
    const file = presetImportInput.files?.[0];
    presetImportInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedPresets(text);
      userPresets = [...imported, ...userPresets];
      saveUserPresets(userPresets);
      renderPresetsList();
      toasts.show(`Imported ${imported.length} preset(s)`, 'success');
    } catch (err) {
      toasts.show(err instanceof Error ? err.message : 'Invalid preset JSON', 'error');
    }
  });

  // Sidebar tabs
  root.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.tab;
      root.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b === tabBtn);
      });
      root.querySelectorAll<HTMLElement>('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.dataset.panel === target);
      });
      if (target === 'wallpaper' && !state.wallpaper.enabled) {
        state.wallpaper.enabled = true;
        wpPreviewToggle.checked = true;
        updateWallpaperFrameLayout();
        scheduleAutosave();
      }
    });
  });

  // View mode switcher & draggable Split Screen handle
  root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.view as ViewMode;
      root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      splitHandle.classList.toggle('visible', state.viewMode === 'split');
      splitHandle.style.left = `${(state.splitPosition * 100).toFixed(2)}%`;
      commitState('immediate');
    });
  });

  let draggingSplit = false;
  splitHandle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    draggingSplit = true;
    splitHandle.setPointerCapture(e.pointerId);
  });
  splitHandle.addEventListener('pointermove', (e) => {
    if (!draggingSplit) return;
    const rect = viewportFrame.getBoundingClientRect();
    const pos = Math.min(0.9, Math.max(0.1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    state.splitPosition = pos;
    splitHandle.style.left = `${(pos * 100).toFixed(2)}%`;
    splitPosSlider.value = String(pos);
    splitPosValue.textContent = `${Math.round(pos * 100)}%`;
    engine.updateState(state);
  });
  const endSplitDrag = () => {
    if (!draggingSplit) return;
    draggingSplit = false;
    commitState('immediate');
  };
  splitHandle.addEventListener('pointerup', endSplitDrag);
  splitHandle.addEventListener('pointercancel', endSplitDrag);

  // Synced Columns sliders & quick column pills
  const updateColumns = (val: number, mode: 'immediate' | 'debounced' = 'debounced') => {
    state.columns = val;
    topColsSlider.value = String(val);
    asciiColsSlider.value = String(val);
    topColsValue.textContent = String(val);
    asciiColsValue.textContent = String(val);
    root.querySelectorAll<HTMLButtonElement>('[data-quick-cols]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.quickCols) === val);
    });
    commitState(mode);
  };
  topColsSlider.addEventListener('input', () => updateColumns(Number(topColsSlider.value)));
  asciiColsSlider.addEventListener('input', () => updateColumns(Number(asciiColsSlider.value)));
  root.querySelectorAll<HTMLButtonElement>('[data-quick-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateColumns(Number(btn.dataset.quickCols) || 140, 'immediate');
    });
  });

  speedSlider.addEventListener('input', () => {
    state.autoRotateSpeed = Number(speedSlider.value);
    speedValue.textContent = state.autoRotateSpeed.toFixed(2);
    wpMotionSpeed.value = String(state.autoRotateSpeed);
    wpMotionSpeedVal.textContent = state.autoRotateSpeed.toFixed(2);
    commitState('debounced');
  });

  root.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const axis = btn.dataset.axis as 'x' | 'y' | 'z';
      state.rotateAxes[axis] = !state.rotateAxes[axis];
      root
        .querySelectorAll<HTMLButtonElement>(`[data-axis="${axis}"], [data-wp-axis="${axis}"]`)
        .forEach((b) => b.classList.toggle('active', state.rotateAxes[axis]));
      commitState('immediate');
    });
  });

  wpMotionToggle.addEventListener('change', () => {
    state.autoRotate = wpMotionToggle.checked;
    rotateBtn.classList.toggle('active', state.autoRotate);
    commitState('immediate');
  });

  wpMotionSpeed.addEventListener('input', () => {
    state.autoRotateSpeed = Number(wpMotionSpeed.value);
    wpMotionSpeedVal.textContent = state.autoRotateSpeed.toFixed(2);
    speedSlider.value = String(state.autoRotateSpeed);
    speedValue.textContent = state.autoRotateSpeed.toFixed(2);
    commitState('debounced');
  });

  wpDesktopDragToggle.addEventListener('change', () => {
    state.desktopDrag = wpDesktopDragToggle.checked;
    commitState('immediate');
    void (async () => {
      try {
        const status = await window.asciiGen?.isLiveWallpaperActive?.();
        if (!status?.active) return;
        const res = await window.asciiGen?.setDesktopDrag?.(state.desktopDrag);
        if (state.desktopDrag && res && !res.active) {
          toasts.show('Desktop drag could not start. Re-apply the live wallpaper.', 'error', 3200);
        } else if (state.desktopDrag) {
          toasts.show('Desktop drag enabled', 'success', 1400);
        } else {
          toasts.show('Desktop drag disabled', 'info', 1400);
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('[wallpaper] setDesktopDrag failed', err);
        toasts.show('Could not change desktop drag setting', 'error', 3000);
      }
    })();
  });

  const applyLiveSettings = async () => {
    if (!window.asciiGen?.setLiveWallpaperSettings) return;
    try {
      const res = await window.asciiGen.setLiveWallpaperSettings({
        quality: state.wallpaper.quality,
        fpsLimit: state.wallpaper.fpsLimit,
        paused: state.wallpaper.paused,
        pauseOnBattery: state.wallpaper.pauseOnBattery,
        autoRotate: state.autoRotate,
        autoRotateSpeed: state.autoRotateSpeed,
        rotateAxes: { ...state.rotateAxes },
      });
      if (!res.ok && res.active === false) {
        toasts.show('Settings applied. Start the live wallpaper to see them.', 'info', 2000);
      } else if (res.active) {
        toasts.show('Live wallpaper settings applied', 'success', 1400);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[wallpaper] setLiveWallpaperSettings failed', err);
      toasts.show('Could not apply live wallpaper settings', 'error', 3000);
    }
  };

  wpQualitySelect.addEventListener('change', () => {
    const q = wpQualitySelect.value as WallpaperQuality;
    state.wallpaper.quality = q;
    commitState('immediate');
    void applyLiveSettings();
  });

  wpFpsSelect.addEventListener('change', () => {
    const fps = Number(wpFpsSelect.value);
    state.wallpaper.fpsLimit = fps;
    commitState('immediate');
    void applyLiveSettings();
  });

  wpPauseToggle.addEventListener('change', () => {
    state.wallpaper.paused = wpPauseToggle.checked;
    commitState('immediate');
    void applyLiveSettings();
  });

  wpBatteryToggle.addEventListener('change', () => {
    state.wallpaper.pauseOnBattery = wpBatteryToggle.checked;
    commitState('immediate');
    void applyLiveSettings();
  });


  // ---------- Personal video wallpapers (real MP4/WebM files, e.g. moewalls) ----------
  const wpImportVideoBtn = root.querySelector<HTMLButtonElement>('#wp-import-video-btn')!;
  const wpReapplyVideoBtn = root.querySelector<HTMLButtonElement>('#wp-reapply-video-btn')!;
  const wpVideoSoundToggle = root.querySelector<HTMLInputElement>('#wp-video-sound-toggle')!;
  const wpVideoDrop = root.querySelector<HTMLElement>('#wp-video-drop')!;
  const wpVideoStatus = root.querySelector<HTMLElement>('#wp-video-status')!;
  const VIDEO_FILE_RE = /\.(mp4|webm|m4v|mov|ogv|ogg)$/i;
  let lastVideoPath: string | null = null;

  async function applyVideoPath(filePath: string): Promise<boolean> {
    if (!window.asciiGen?.applyVideoWallpaper) {
      setStatus(wpVideoStatus, 'Le host de live wallpaper nécessite l\'application de bureau.', true);
      return false;
    }
    wpImportVideoBtn.disabled = true;
    wpReapplyVideoBtn.disabled = true;
    setStatus(wpVideoStatus, 'Application de la vidéo en live wallpaper...');
    try {
      const res = (await window.asciiGen.applyVideoWallpaper({
        path: filePath,
        desktopDrag: false,
        sound: videoSoundEnabled,
        settings: {
          quality: state.wallpaper.quality,
          fpsLimit: state.wallpaper.fpsLimit,
          paused: state.wallpaper.paused,
          pauseOnBattery: state.wallpaper.pauseOnBattery,
          autoRotate: false,
          autoRotateSpeed: state.autoRotateSpeed,
          rotateAxes: { ...state.rotateAxes },
        },
      })) as
        | { ok?: boolean; parented?: boolean; name?: string; videoPath?: string; error?: string }
        | undefined;
      if (res && res.ok === false) throw new Error(res.error || 'Impossible d\'appliquer la vidéo.');
      const label = res?.name ?? filePath.split(/[\\/]/).pop() ?? 'vidéo';
      if (res?.videoPath) {
        lastVideoPath = res.videoPath;
        wpReapplyVideoBtn.hidden = false;
      }
      const msg =
        res?.parented === false
          ? `Vidéo "${label}" démarrée (non attachée au bureau — vérifiez l'affichage).`
          : `Vidéo "${label}" active sur le bureau !`;
      setStatus(wpVideoStatus, msg);
      setStatus(wpStatus, `Live wallpaper vidéo actif : ${label}`);
      toasts.show(
        res?.parented === false ? `Vidéo "${label}" démarrée.` : `Vidéo "${label}" appliquée sur le bureau !`,
        'success',
        2500,
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de l\'application de la vidéo.';
      setStatus(wpVideoStatus, msg, true);
      toasts.show(msg, 'error');
      return false;
    } finally {
      wpImportVideoBtn.disabled = false;
      wpReapplyVideoBtn.disabled = false;
    }
  }

  const pickVideo = async () => {
    try {
      const filePath = await window.asciiGen?.pickVideoWallpaper?.();
      if (filePath) await applyVideoPath(filePath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible d\'ouvrir le sélecteur de fichier.';
      setStatus(wpVideoStatus, msg, true);
      toasts.show(msg, 'error');
    }
  };

  wpImportVideoBtn.addEventListener('click', () => void pickVideo());
  wpReapplyVideoBtn.addEventListener('click', () => {
    if (lastVideoPath) void applyVideoPath(lastVideoPath);
  });

  wpVideoSoundToggle.checked = videoSoundEnabled;
  wpVideoSoundToggle.addEventListener('change', () => {
    videoSoundEnabled = wpVideoSoundToggle.checked;
    try {
      window.localStorage.setItem('ascii-gen:video-sound', String(videoSoundEnabled));
    } catch {
      // preference is best-effort
    }
    void window.asciiGen?.setWallpaperSound?.(videoSoundEnabled);
    syncTray();
    toasts.show(videoSoundEnabled ? 'Son du wallpaper activé' : 'Wallpaper en mode muet', 'info', 1600);
  });

  const onVideoDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    wpVideoDrop.classList.add('dragover');
  };
  const onVideoDragLeave = (e: DragEvent) => {
    e.preventDefault();
    wpVideoDrop.classList.remove('dragover');
  };
  const onVideoDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    wpVideoDrop.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!VIDEO_FILE_RE.test(file.name)) {
      const msg = 'Format non supporté. Utilise un fichier MP4, WebM, M4V, MOV ou OGV.';
      setStatus(wpVideoStatus, msg, true);
      toasts.show(msg, 'error');
      return;
    }
    const authorizeFile = window.asciiGen?.authorizeDroppedVideo;
    if (!authorizeFile) {
      const msg = 'Impossible de lire le chemin du fichier. Utilise le bouton "Importer une vidéo MP4...".';
      setStatus(wpVideoStatus, msg, true);
      toasts.show(msg, 'error');
      return;
    }
    void authorizeFile(file).then(applyVideoPath).catch((err) => {
      const msg = err instanceof Error ? err.message : 'Impossible d\'ouvrir cette vidéo.';
      setStatus(wpVideoStatus, msg, true);
      toasts.show(msg, 'error');
    });
  };
  wpVideoDrop.addEventListener('dragover', onVideoDragOver);
  wpVideoDrop.addEventListener('dragleave', onVideoDragLeave);
  wpVideoDrop.addEventListener('drop', onVideoDrop);
  wpVideoDrop.addEventListener('click', () => void pickVideo());
  wpVideoDrop.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      void pickVideo();
    }
  });

  void window.asciiGen
    ?.lastVideoWallpaper?.()
    .then((last) => {
      if (!last) return;
      lastVideoPath = last.path;
      wpReapplyVideoBtn.hidden = false;
      setStatus(wpVideoStatus, `Dernière vidéo : ${last.name}`);
    })
    .catch(() => {
      /* no saved video */
    });

  root.querySelectorAll<HTMLButtonElement>('[data-wp-axis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const axis = btn.dataset.wpAxis as 'x' | 'y' | 'z';
      state.rotateAxes[axis] = !state.rotateAxes[axis];
      root
        .querySelectorAll<HTMLButtonElement>(`[data-axis="${axis}"], [data-wp-axis="${axis}"]`)
        .forEach((b) => b.classList.toggle('active', state.rotateAxes[axis]));
      commitState('immediate');
    });
  });

  const toggleRotate = () => {
    state.autoRotate = !state.autoRotate;
    rotateBtn.classList.toggle('active', state.autoRotate);
    wpMotionToggle.checked = state.autoRotate;
    commitState('immediate');
  };
  rotateBtn.addEventListener('click', toggleRotate);
  resetBtn.addEventListener('click', () => {
    engine.resetView();
    toasts.show('View reset', 'info', 1400);
  });

  // Source controls (searchable & filterable catalogs)
  let activeAnimCategory: AnimatedSceneCategory = 'all';
  let activeShapeCategory: ShapeCategory = 'all';

  const setupFilterableCatalog = <Cat extends string>(opts: {
    searchInput: HTMLInputElement;
    clearBtn: HTMLButtonElement;
    countPill: HTMLElement;
    gridEl: HTMLElement;
    catAttr: string;
    total: number;
    emptyNoun: string;
    getItems: (query: string) => Array<{ id: string; label: string; desc?: string }>;
    getActiveId: () => string | null;
    itemAttr: string;
    onCategoryChange: (cat: Cat) => void;
  }) => {
    const render = () => {
      const query = opts.searchInput.value;
      opts.clearBtn.classList.toggle('visible', query.length > 0);
      const filtered = opts.getItems(query);
      opts.countPill.textContent =
        filtered.length === opts.total ? String(opts.total) : `${filtered.length}/${opts.total}`;

      if (filtered.length === 0) {
        opts.gridEl.innerHTML = `<div class="shape-empty">No ${opts.emptyNoun} match "${escapeHtml(query.trim())}"</div>`;
        return;
      }
      const activeId = opts.getActiveId();
      opts.gridEl.innerHTML = filtered
        .map(
          (item) =>
            `<button type="button" class="shape-btn ${item.id === activeId ? 'active' : ''}" data-${opts.itemAttr}="${item.id}" title="${escapeHtml(item.desc ?? `Switch 3D subject to ${item.label}`)}">${item.label}</button>`,
        )
        .join('');
    };

    opts.searchInput.addEventListener('input', render);
    opts.clearBtn.addEventListener('click', () => {
      opts.searchInput.value = '';
      render();
      opts.searchInput.focus();
    });
    root.querySelectorAll<HTMLButtonElement>(`[data-${opts.catAttr}]`).forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = btn.getAttribute(`data-${opts.catAttr}`) as Cat;
        opts.onCategoryChange(nextCat);
        root.querySelectorAll<HTMLButtonElement>(`[data-${opts.catAttr}]`).forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        render();
      });
    });

    return render;
  };

  const renderAnimList = setupFilterableCatalog<AnimatedSceneCategory>({
    searchInput: animSearchInput,
    clearBtn: animSearchClear,
    countPill: animCountPill,
    gridEl: animatedSceneGrid,
    catAttr: 'anim-cat',
    total: ANIMATED_SCENES.length,
    emptyNoun: 'animations',
    getItems: (q) => filterAnimatedScenes(q, activeAnimCategory),
    getActiveId: () => (state.sourceKind === 'animated' ? state.animatedScene : null),
    itemAttr: 'anim-scene',
    onCategoryChange: (c) => {
      activeAnimCategory = c;
    },
  });

  const renderShapeList = setupFilterableCatalog<ShapeCategory>({
    searchInput: shapeSearchInput,
    clearBtn: shapeSearchClear,
    countPill: shapeCountPill,
    gridEl: shapeGrid,
    catAttr: 'shape-cat',
    total: BUILTIN_SHAPES.length,
    emptyNoun: 'shapes',
    getItems: (q) => filterBuiltInShapes(q, activeShapeCategory),
    getActiveId: () => (state.sourceKind === 'shape' ? state.shape : null),
    itemAttr: 'shape',
    onCategoryChange: (c) => {
      activeShapeCategory = c;
    },
  });

  animatedSceneGrid.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-anim-scene]');
    if (!btn || !btn.dataset.animScene) return;
    const scene = btn.dataset.animScene as AnimatedSceneId;
    currentSourceFile = null;
    state.sourceKind = 'animated';
    state.animatedScene = scene;
    syncShapeButtons(null);
    syncAnimatedButtons(scene);
    engine.setAnimatedScene(scene);
    syncWebcamButton();
    commitState('immediate');
    setStatus(sourceStatus, `Playing animated scene: ${btn.textContent}`);
  });

  const wirePlaybackStrip = (
    playBtn: HTMLButtonElement,
    phaseSlider: HTMLInputElement,
    speedSliderEl: HTMLInputElement,
  ) => {
    playBtn.addEventListener('click', () => {
      engine.setAnimationPlaying(!engine.isAnimationPlaying());
      syncAnimPlaybackUi();
    });

    phaseSlider.addEventListener('input', () => {
      const phase = Number(phaseSlider.value);
      engine.setAnimationPlaying(false);
      engine.setAnimationPhase(phase);
      const pct = `${Math.round(phase * 100)}%`;
      animPhaseSlider.value = phaseSlider.value;
      mediaPhaseSlider.value = phaseSlider.value;
      animPhaseVal.textContent = pct;
      mediaPhaseVal.textContent = pct;
      syncAnimPlaybackUi();
    });

    speedSliderEl.addEventListener('input', () => {
      const spd = Number(speedSliderEl.value);
      state.animationSpeed = spd;
      engine.setAnimationSpeed(spd);
      syncPlaybackSpeedUi(spd);
      commitState('debounced');
    });
  };

  wirePlaybackStrip(animPlayBtn, animPhaseSlider, animSpeedSlider);
  wirePlaybackStrip(mediaPlayBtn, mediaPhaseSlider, mediaSpeedSlider);

  shapeGrid.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.shape-btn');
    if (!btn || !btn.dataset.shape) return;
    const shape = btn.dataset.shape as BuiltInShapeId;
    currentSourceFile = null;
    state.sourceKind = 'shape';
    state.shape = shape;
    syncShapeButtons(shape);
    engine.setBuiltInShape(shape, state.text3d);
    syncAnimatedButtons(null);
    syncWebcamButton();
    commitState('immediate');
    setStatus(sourceStatus, `Active shape: ${btn.textContent}`);
  });

  text3dInput.addEventListener('input', () => {
    state.text3d = text3dInput.value;
    if (state.sourceKind === 'shape' && state.shape === 'text3d') {
      commitState('debounced');
    }
  });

  const handleIncomingFile = async (file: File, announce = true): Promise<boolean> => {
    try {
      if (isSupportedModelFile(file.name)) {
        setStatus(sourceStatus, `Loading model ${file.name}...`);
        const name = await engine.loadModelFile(file);
        currentSourceFile = file;
        state.sourceKind = 'model';
        syncShapeButtons(null);
        syncAnimatedButtons(null);
        syncWebcamButton();
        setStatus(sourceStatus, `Loaded 3D model: ${name}`);
        if (announce) toasts.show(`Loaded model "${name}"`, 'success');
        scheduleAutosave();
        return true;
      } else if (isSupportedMediaFile(file)) {
        setStatus(sourceStatus, `Loading media ${file.name}...`);
        const name = await engine.loadMediaFile(file);
        currentSourceFile = file;
        state.sourceKind = isVideoMediaFile(file) ? 'video' : 'image';
        syncShapeButtons(null);
        syncAnimatedButtons(null);
        syncWebcamButton();
        setStatus(sourceStatus, `Loaded media: ${name}`);
        if (announce) toasts.show(`Loaded "${name}"`, 'success');
        scheduleAutosave();
        return true;
      } else {
        setStatus(sourceStatus, `Unsupported file: ${file.name}`, true);
        toasts.show(`Unsupported file: ${file.name}`, 'error');
        return false;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load file.';
      setStatus(sourceStatus, msg, true);
      toasts.show(msg, 'error');
      return false;
    }
  };

  const pixabayApi = window.asciiGen;
  type OnlineSource = 'pixabay' | 'wikimedia' | 'nasa' | 'artic' | 'met' | 'cleveland' | 'openverse' | 'pinterest';
  type OnlinePhoto = {
    id: string;
    pageUrl: string;
    previewUrl: string;
    user: string;
    tags: string;
    license: string;
  };
  const onlineSourceInfo: Record<OnlineSource, { label: string; home: string; keyPage: string; description: string }> = {
    pixabay: {
      label: 'Pixabay', home: 'https://pixabay.com/', keyPage: 'https://pixabay.com/api/docs/',
      description: 'Pixabay searches are cached for 24 hours. Importing also keeps contributor attribution.',
    },
    wikimedia: {
      label: 'Wikimedia Commons', home: 'https://commons.wikimedia.org/', keyPage: '',
      description: 'Search Wikimedia Commons. Check each file page for its specific license and attribution terms.',
    },
    nasa: {
      label: 'NASA', home: 'https://images.nasa.gov/', keyPage: '',
      description: 'Search the NASA Image and Video Library. Some items include third-party rights; check the source page.',
    },
    artic: {
      label: 'Art Institute of Chicago', home: 'https://www.artic.edu/', keyPage: '',
      description: 'Results are filtered to works marked public domain by the Art Institute of Chicago.',
    },
    met: {
      label: 'The Met', home: 'https://www.metmuseum.org/art/collection/', keyPage: '',
      description: 'Results are filtered to The Met Open Access items marked public domain (CC0).',
    },
    cleveland: {
      label: 'Cleveland Museum of Art', home: 'https://clevelandart.org/open-access', keyPage: '',
      description: 'Results are filtered to works the museum marks CC0. The collection data and images are offered for unrestricted reuse.',
    },
    openverse: {
      label: 'Openverse', home: 'https://openverse.org/', keyPage: '',
      description: 'Search openly licensed images. Check each source page for the license terms, creator credit, and reuse conditions.',
    },
    pinterest: {
      label: 'Pinterest', home: 'https://www.pinterest.com/', keyPage: '',
      description: 'Search opens Pinterest in your browser. ASCII Gen does not scrape or download Pins; import only images you have permission to use.',
    },
  };
  const currentOnlineSource = (): OnlineSource =>
    Object.prototype.hasOwnProperty.call(onlineSourceInfo, onlineMediaProvider.value)
      ? onlineMediaProvider.value as OnlineSource
      : 'pixabay';
  let pixabayKeyConfigured = false;
  const updateOnlineSourceUi = () => {
    const source = currentOnlineSource();
    const info = onlineSourceInfo[source];
    const usesPixabay = source === 'pixabay';
    pixabayKeyControls.hidden = !usesPixabay;
    pixabayImageType.hidden = !usesPixabay;
    pixabayOrientation.hidden = !usesPixabay;
    pixabayQuickSearches.hidden = !usesPixabay;
    pixabaySearchBtn.disabled = usesPixabay && !pixabayKeyConfigured;
    pixabaySearchBtn.textContent = source === 'pinterest' ? 'Search Pinterest' : 'Search';
    pixabayQueryInput.placeholder = usesPixabay ? 'Search photos or illustrations…' : `Search ${info.label} images…`;
    pixabayQueryInput.setAttribute('aria-label', `Search ${info.label} images`);
    onlineMediaSourceDescription.textContent = info.description;
    pixabaySourceLink.href = info.home;
    pixabaySourceLink.textContent = source === 'pinterest' ? 'Open Pinterest search' : `Images provided by ${info.label}`;
    pixabayGetKeyLink.href = info.keyPage || 'https://pixabay.com/api/docs/';
  };
  const updatePixabayKeyStatus = async () => {
    try {
      const status = await pixabayApi?.getPixabayKeyStatus();
      pixabayKeyConfigured = status?.configured === true;
      pixabayKeyStatus.textContent = pixabayKeyConfigured
        ? 'Key saved securely on this PC.'
        : 'No API key saved yet.';
      pixabayKeyStatus.classList.remove('error');
      pixabayRemoveKeyBtn.disabled = !pixabayKeyConfigured;
      if (!pixabayKeyConfigured && currentOnlineSource() === 'pixabay') {
        pixabaySearchStatus.textContent = 'Add your key to search.';
      }
      updateOnlineSourceUi();
    } catch (error) {
      pixabayKeyStatus.textContent = error instanceof Error ? error.message : 'Could not check the saved key.';
      pixabayKeyStatus.classList.add('error');
      updateOnlineSourceUi();
    }
  };

  const openOnlineSourcePage = (source: OnlineSource, url: string) => {
    const open = source === 'pixabay'
      ? pixabayApi?.openPixabayPage(url)
      : source === 'pinterest'
        ? pixabayApi?.openPinterestSearch('')
        : pixabayApi?.openOnlineMediaPage(source, url);
    void open?.catch((error: unknown) => {
      toasts.show(error instanceof Error ? error.message : `Could not open ${onlineSourceInfo[source].label}.`, 'error');
    });
  };

  const preventSourceNavigation = (event: MouseEvent, link: HTMLAnchorElement) => {
    event.preventDefault();
    openOnlineSourcePage(currentOnlineSource(), link.href);
  };
  pixabayGetKeyLink.addEventListener('click', (event) =>
    preventSourceNavigation(event, pixabayGetKeyLink),
  );
  pixabayJoinLink.addEventListener('click', (event) =>
    preventSourceNavigation(event, pixabayJoinLink),
  );
  pixabaySourceLink.addEventListener('click', (event) =>
    preventSourceNavigation(event, pixabaySourceLink),
  );

  pixabaySaveKeyBtn.addEventListener('click', async () => {
    const key = pixabayKeyInput.value.trim();
    if (!key) {
      pixabayKeyStatus.textContent = 'Paste your Pixabay API key first.';
      pixabayKeyStatus.classList.add('error');
      return;
    }
    pixabaySaveKeyBtn.disabled = true;
    pixabayKeyStatus.textContent = 'Saving key…';
    pixabayKeyStatus.classList.remove('error');
    try {
      await pixabayApi?.savePixabayApiKey(key);
      pixabayKeyInput.value = '';
      await updatePixabayKeyStatus();
      toasts.show('Pixabay key saved securely', 'success');
    } catch (error) {
      pixabayKeyStatus.textContent = error instanceof Error ? error.message : 'Could not save the key.';
      pixabayKeyStatus.classList.add('error');
    } finally {
      pixabaySaveKeyBtn.disabled = false;
    }
  });

  pixabayRemoveKeyBtn.addEventListener('click', async () => {
    pixabayRemoveKeyBtn.disabled = true;
    try {
      await pixabayApi?.clearPixabayApiKey();
      pixabayResults.replaceChildren();
      pixabaySearchStatus.textContent = 'Saved key removed.';
      await updatePixabayKeyStatus();
    } catch (error) {
      pixabayKeyStatus.textContent = error instanceof Error ? error.message : 'Could not remove the key.';
      pixabayKeyStatus.classList.add('error');
      pixabayRemoveKeyBtn.disabled = false;
    }
  });

  const renderOnlinePhotos = (photos: OnlinePhoto[], source: OnlineSource) => {
    pixabayResults.replaceChildren();
    const sourceLabel = onlineSourceInfo[source].label;
    for (const photo of photos) {
      const card = document.createElement('article');
      card.className = 'pixabay-photo-card';

      const image = document.createElement('img');
      image.className = 'pixabay-photo-thumb';
      image.src = photo.previewUrl;
      image.alt = photo.tags || `Image by ${photo.user} on ${sourceLabel}`;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        image.hidden = true;
      }, { once: true });

      const info = document.createElement('div');
      info.className = 'pixabay-photo-info';

      const credit = document.createElement('button');
      credit.type = 'button';
      credit.className = 'pixabay-photo-credit';
      credit.textContent = `${photo.user} · ${sourceLabel}${photo.license ? ` · ${photo.license}` : ''}`;
      credit.title = `Open the original page and attribution on ${sourceLabel}`;
      credit.addEventListener('click', () => openOnlineSourcePage(source, photo.pageUrl));

      const importButton = document.createElement('button');
      importButton.type = 'button';
      importButton.className = 'btn pixabay-photo-import';
      importButton.textContent = 'Import photo';
      importButton.addEventListener('click', async () => {
        importButton.disabled = true;
        pixabaySearchStatus.textContent = `Downloading image by ${photo.user}…`;
        pixabaySearchStatus.classList.remove('error');
        try {
          const downloaded = source === 'pixabay'
            ? await pixabayApi?.downloadPixabayPhoto(Number(photo.id))
            : source === 'pinterest'
              ? undefined
              : await pixabayApi?.downloadOnlineMedia(source, photo.id);
          if (!downloaded) throw new Error(`${sourceLabel} image import is unavailable.`);
          const buffer = new ArrayBuffer(downloaded.bytes.byteLength);
          new Uint8Array(buffer).set(downloaded.bytes);
          const file = new File([buffer], downloaded.name, { type: downloaded.mimeType });
          if (await handleIncomingFile(file)) {
            pixabaySearchStatus.textContent = `Imported from ${sourceLabel}. Credit: ${photo.user}. ${photo.license}`;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Could not import that photo.';
          pixabaySearchStatus.textContent = message;
          pixabaySearchStatus.classList.add('error');
          toasts.show(message, 'error');
        } finally {
          importButton.disabled = false;
        }
      });

      info.append(credit, importButton);
      card.append(image, info);
      pixabayResults.append(card);
    }
  };

  const runOnlineSearch = async () => {
    const source = currentOnlineSource();
    const sourceLabel = onlineSourceInfo[source].label;
    if (source === 'pixabay' && !pixabayKeyConfigured) {
      pixabaySearchStatus.textContent = 'Save your Pixabay API key before searching.';
      pixabaySearchStatus.classList.add('error');
      return;
    }
    pixabaySearchBtn.disabled = true;
    pixabaySearchBtn.textContent = 'Searching…';
    pixabaySearchStatus.textContent = `Searching ${sourceLabel}…`;
    pixabaySearchStatus.classList.remove('error');
    try {
      if (source === 'pinterest') {
        const query = pixabayQueryInput.value.trim();
        if (!query) throw new Error('Enter something to search for.');
        await pixabayApi?.openPinterestSearch(query);
        pixabayResults.replaceChildren();
        pixabaySearchStatus.textContent = 'Pinterest opened in your browser. You can import a permitted image with Paste from Clipboard or Choose Image.';
        return;
      }
      let result: { total: number; photos: OnlinePhoto[] } | undefined;
      if (source === 'pixabay') {
        const orientation = pixabayOrientation.value as 'all' | 'horizontal' | 'vertical';
        const imageType = pixabayImageType.value as 'photo' | 'illustration' | 'all';
        const pixabayResult = await pixabayApi?.searchPixabayPhotos(pixabayQueryInput.value, orientation, imageType);
        if (pixabayResult) {
          result = {
            total: pixabayResult.total,
            photos: pixabayResult.photos.map((photo) => ({ ...photo, id: String(photo.id), license: 'Pixabay Content License' })),
          };
        }
      } else {
        result = await pixabayApi?.searchOnlineMedia(source, pixabayQueryInput.value);
      }
      if (!result) throw new Error(`${sourceLabel} search is unavailable.`);
      renderOnlinePhotos(result.photos, source);
      pixabaySearchStatus.textContent = result.photos.length
        ? `Showing ${result.photos.length} of ${result.total.toLocaleString()} images from ${sourceLabel}.`
        : 'No images found. Try a different search.';
    } catch (error) {
      pixabayResults.replaceChildren();
      pixabaySearchStatus.textContent = error instanceof Error ? error.message : `${sourceLabel} search failed.`;
      pixabaySearchStatus.classList.add('error');
    } finally {
      updateOnlineSourceUi();
      pixabaySearchBtn.textContent = 'Search';
    }
  };
  pixabaySearchBtn.addEventListener('click', () => void runOnlineSearch());
  onlineMediaProvider.addEventListener('change', () => {
    pixabayResults.replaceChildren();
    pixabaySearchStatus.textContent = currentOnlineSource() === 'pixabay' && !pixabayKeyConfigured
      ? 'Add your Pixabay key to search.'
      : `Ready to search ${onlineSourceInfo[currentOnlineSource()].label}.`;
    pixabaySearchStatus.classList.remove('error');
    updateOnlineSourceUi();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-pixabay-query]').forEach((button) => {
    button.addEventListener('click', () => {
      onlineMediaProvider.value = 'pixabay';
      updateOnlineSourceUi();
      pixabayQueryInput.value = button.dataset.pixabayQuery ?? '';
      pixabayImageType.value = 'illustration';
      void runOnlineSearch();
    });
  });
  pixabayQueryInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void runOnlineSearch();
    }
  });
  updateOnlineSourceUi();
  void updatePixabayKeyStatus();

  const saveCurrentProject = async () => {
    try {
      let asset:
        | {
            kind: ProjectAssetKind;
            name: string;
            mimeType: string;
            bytes: Uint8Array;
          }
        | undefined;
      if (currentSourceFile) {
        if (currentSourceFile.size > MAX_PROJECT_ASSET_BYTES) {
          throw new Error('Embedded files must be 100 MB or smaller.');
        }
        const kind: ProjectAssetKind = isSupportedModelFile(currentSourceFile.name)
          ? 'model'
          : state.sourceKind === 'video'
            ? 'video'
            : 'image';
        asset = {
          kind,
          name: currentSourceFile.name,
          mimeType: currentSourceFile.type,
          bytes: new Uint8Array(await currentSourceFile.arrayBuffer()),
        };
      }

      const contents = serializeProject(state, asset);
      const result = await saveWithDialog(
        'ASCII-Gen-Project.asciigen',
        [{ name: 'ASCII Gen Project', extensions: ['asciigen'] }],
        contents,
      );
      if (!result.canceled) toasts.show('Project saved', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save this project.';
      toasts.show(message, 'error');
    }
  };

  const openProjectFile = async (file: File) => {
    try {
      if (file.size > MAX_PROJECT_FILE_BYTES) {
        throw new Error('This project is too large to open. Embedded files must be 100 MB or smaller.');
      }
      const project = parseProject(new Uint8Array(await file.arrayBuffer()));
      if (project.asset) {
        const assetBuffer = new ArrayBuffer(project.asset.bytes.byteLength);
        new Uint8Array(assetBuffer).set(project.asset.bytes);
        const embeddedFile = new File([assetBuffer], project.asset.name, {
          type: project.asset.mimeType,
        });
        const supported =
          project.asset.kind === 'model'
            ? isSupportedModelFile(embeddedFile.name)
            : isSupportedMediaFile(embeddedFile) &&
              isVideoMediaFile(embeddedFile) === (project.asset.kind === 'video');
        if (!supported) throw new Error('The project contains an unsupported embedded file.');
        if (!(await handleIncomingFile(embeddedFile, false))) return;
        state = cloneAsciiState(project.state);
        engine.updateState(state);
      } else {
        if (engine.isWebcamActive()) await engine.toggleWebcam(false);
        currentSourceFile = null;
        state = cloneAsciiState(project.state);
        applySubjectForState(state);
      }
      syncUiFromState();
      syncWebcamButton();
      commitState('immediate');
      setStatus(sourceStatus, `Opened project "${file.name}"`);
      toasts.show('Project opened', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not open this project.';
      setStatus(sourceStatus, message, true);
      toasts.show(message, 'error');
    }
  };

  pickModelBtn.addEventListener('click', () => modelInput.click());
  modelInput.addEventListener('change', () => {
    const file = modelInput.files?.[0];
    if (file) void handleIncomingFile(file);
    modelInput.value = '';
  });
  projectInput.addEventListener('change', () => {
    const file = projectInput.files?.[0];
    if (file) void openProjectFile(file);
    projectInput.value = '';
  });

  pickMediaBtn.addEventListener('click', () => mediaInput.click());
  pasteMediaBtn.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.read) {
        toasts.show('Press Ctrl+V anywhere to paste an image', 'info');
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1]?.replace('svg+xml', 'svg') || 'png';
          const file = new File([blob], `clipboard.${ext}`, { type: imgType });
          await handleIncomingFile(file);
          return;
        }
      }
      toasts.show('No image found on clipboard', 'info');
    } catch {
      toasts.show('Press Ctrl+V to paste a copied image', 'info');
    }
  });
  mediaInput.addEventListener('change', () => {
    const file = mediaInput.files?.[0];
    if (file) void handleIncomingFile(file);
    mediaInput.value = '';
  });

  root.querySelectorAll<HTMLButtonElement>('[data-media-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mediaMode = btn.dataset.mediaMode as MediaMode;
      root.querySelectorAll<HTMLButtonElement>('[data-media-mode]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      reliefDepthGroup.style.display = state.mediaMode === 'relief' ? 'flex' : 'none';
      commitState('immediate');
    });
  });

  reliefDepthSlider.addEventListener('input', () => {
    state.reliefDepth = Number(reliefDepthSlider.value);
    reliefDepthValue.textContent = state.reliefDepth.toFixed(2);
    commitState('debounced');
  });

  webcamBtn.addEventListener('click', async () => {
    const turningOn = !engine.isWebcamActive();
    webcamBtn.disabled = true;
    try {
      if (turningOn) {
        setStatus(sourceStatus, 'Starting webcam...');
        await engine.toggleWebcam(true);
        currentSourceFile = null;
        state.sourceKind = 'webcam';
        syncShapeButtons(null);
        syncAnimatedButtons(null);
        setStatus(sourceStatus, 'Webcam active');
        toasts.show('Webcam enabled', 'success');
      } else {
        await engine.toggleWebcam(false);
        state.sourceKind = 'shape';
        syncShapeButtons(state.shape);
        syncAnimatedButtons(null);
        setStatus(sourceStatus, 'Webcam stopped');
        toasts.show('Webcam stopped', 'info');
      }
      syncWebcamButton();
      scheduleAutosave();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not access webcam.';
      setStatus(sourceStatus, msg, true);
      toasts.show(msg, 'error');
      syncWebcamButton();
    } finally {
      webcamBtn.disabled = false;
    }
  });

  // ASCII tab controls
  charsetSelect.addEventListener('change', () => {
    state.charset = charsetSelect.value as CharsetId;
    customCharsetGroup.style.display = state.charset === 'custom' ? 'flex' : 'none';
    commitState('immediate');
  });

  customCharsetInput.addEventListener('input', () => {
    state.customCharset = customCharsetInput.value;
    if (state.charset === 'custom') commitState('debounced');
  });

  crispGlyphsToggle.addEventListener('change', () => {
    state.crispGlyphs = crispGlyphsToggle.checked;
    commitState('immediate');
  });

  invertToggle.addEventListener('change', () => {
    state.invert = invertToggle.checked;
    commitState('immediate');
  });

  contrastSlider.addEventListener('input', () => {
    state.contrast = Number(contrastSlider.value);
    contrastValue.textContent = state.contrast.toFixed(2);
    commitState('debounced');
  });

  brightnessSlider.addEventListener('input', () => {
    state.brightness = Number(brightnessSlider.value);
    brightnessValue.textContent = state.brightness.toFixed(2);
    commitState('debounced');
  });

  gammaSlider.addEventListener('input', () => {
    state.gamma = Number(gammaSlider.value);
    gammaValue.textContent = state.gamma.toFixed(2);
    commitState('debounced');
  });

  root.querySelectorAll<HTMLButtonElement>('[data-dither]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dithering = btn.dataset.dither as DitherMode;
      root.querySelectorAll<HTMLButtonElement>('[data-dither]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      commitState('immediate');
    });
  });

  const ditherStrengthSlider = root.querySelector<HTMLInputElement>('#dither-strength-slider')!;
  const ditherStrengthValue = root.querySelector<HTMLElement>('#dither-strength-value')!;
  ditherStrengthSlider.addEventListener('input', () => {
    state.ditherStrength = Number(ditherStrengthSlider.value);
    ditherStrengthValue.textContent = `${Math.round(state.ditherStrength * 100)}%`;
    commitState('debounced');
  });

  edgeToggle.addEventListener('change', () => {
    state.edgeDetection = edgeToggle.checked;
    edgeThresholdGroup.style.display = state.edgeDetection ? 'flex' : 'none';
    commitState('immediate');
  });

  edgeThresholdSlider.addEventListener('input', () => {
    state.edgeThreshold = Number(edgeThresholdSlider.value);
    edgeThresholdValue.textContent = state.edgeThreshold.toFixed(2);
    commitState('debounced');
  });

  // Color tab controls
  root.querySelectorAll<HTMLButtonElement>('[data-palette]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.palette = btn.dataset.palette as PaletteId;
      root.querySelectorAll<HTMLButtonElement>('[data-palette]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      customGradientGroup.style.display = state.palette === 'custom' ? 'flex' : 'none';
      commitState('immediate');
    });
  });

  gradAInput.addEventListener('input', () => {
    state.customColorA = gradAInput.value;
    gradAHex.textContent = state.customColorA;
    commitState('debounced');
  });

  gradBInput.addEventListener('input', () => {
    state.customColorB = gradBInput.value;
    gradBHex.textContent = state.customColorB;
    commitState('debounced');
  });

  colorQuantizationSlider.addEventListener('input', () => {
    state.colorQuantization = Number(colorQuantizationSlider.value);
    colorQuantizationValue.textContent = `${Math.round(state.colorQuantization * 100)}%`;
    commitState('debounced');
  });

  colorDitheringToggle.addEventListener('change', () => {
    state.colorDithering = colorDitheringToggle.checked;
    commitState('immediate');
  });

  bgColorInput.addEventListener('input', () => {
    state.backgroundColor = bgColorInput.value;
    bgHex.textContent = state.backgroundColor;
    commitState('debounced');
  });

  transparentBgToggle.addEventListener('change', () => {
    state.transparentBg = transparentBgToggle.checked;
    viewportWrap.classList.toggle('checkerboard', state.transparentBg);
    commitState('immediate');
  });

  keyIntensitySlider.addEventListener('input', () => {
    state.lighting.keyIntensity = Number(keyIntensitySlider.value);
    keyIntensityValue.textContent = state.lighting.keyIntensity.toFixed(2);
    commitState('debounced');
  });

  lightAngleSlider.addEventListener('input', () => {
    state.lighting.lightAngle = Number(lightAngleSlider.value);
    lightAngleValue.textContent = `${state.lighting.lightAngle}°`;
    commitState('debounced');
  });

  ambientSlider.addEventListener('input', () => {
    state.lighting.ambientLevel = Number(ambientSlider.value);
    ambientValue.textContent = state.lighting.ambientLevel.toFixed(2);
    commitState('debounced');
  });

  rimIntensitySlider.addEventListener('input', () => {
    state.lighting.rimIntensity = Number(rimIntensitySlider.value);
    rimIntensityValue.textContent = state.lighting.rimIntensity.toFixed(2);
    commitState('debounced');
  });

  lightHeightSlider.addEventListener('input', () => {
    state.lighting.lightHeight = Number(lightHeightSlider.value);
    lightHeightValue.textContent = state.lighting.lightHeight.toFixed(2);
    commitState('debounced');
  });
  keyColorInput.addEventListener('input', () => {
    state.lighting.keyColor = keyColorInput.value;
    commitState('debounced');
  });
  ambientColorInput.addEventListener('input', () => {
    state.lighting.ambientColor = ambientColorInput.value;
    commitState('debounced');
  });
  rimColorInput.addEventListener('input', () => {
    state.lighting.rimColor = rimColorInput.value;
    commitState('debounced');
  });

  // Theme & Studio Options modal controls
  const setUiAccent = (hex: string, mode: 'immediate' | 'debounced') => {
    state.ui.accentColor = hex;
    uiAccentInput.value = hex;
    uiAccentHex.textContent = hex;
    root.querySelectorAll<HTMLButtonElement>('[data-ui-accent]').forEach((b) => {
      b.classList.toggle('active', b.dataset.uiAccent?.toLowerCase() === hex.toLowerCase());
    });
    applyUiTheme(state.ui);
    commitState(mode);
  };

  root.querySelectorAll<HTMLButtonElement>('[data-ui-accent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.uiAccent) setUiAccent(btn.dataset.uiAccent, 'immediate');
    });
  });

  uiAccentInput.addEventListener('input', () => setUiAccent(uiAccentInput.value, 'debounced'));

  root.querySelectorAll<HTMLButtonElement>('[data-ui-surface]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ui.surface = btn.dataset.uiSurface as UiSurfaceId;
      root.querySelectorAll<HTMLButtonElement>('[data-ui-surface]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      applyUiTheme(state.ui);
      commitState('immediate');
    });
  });

  uiShowHudToggle.addEventListener('change', () => {
    state.ui.showHud = uiShowHudToggle.checked;
    hudPill.style.display = state.ui.showHud ? 'flex' : 'none';
    commitState('immediate');
  });

  uiShowHintsToggle.addEventListener('change', () => {
    state.ui.showHints = uiShowHintsToggle.checked;
    hintPill.style.display = state.ui.showHints ? 'block' : 'none';
    commitState('immediate');
  });

  fovSlider.addEventListener('input', () => {
    state.fov = Number(fovSlider.value);
    fovValue.textContent = `${state.fov}°`;
    commitState('debounced');
  });

  splitPosSlider.addEventListener('input', () => {
    state.splitPosition = Number(splitPosSlider.value);
    splitPosValue.textContent = `${Math.round(state.splitPosition * 100)}%`;
    splitHandle.style.left = `${(state.splitPosition * 100).toFixed(2)}%`;
    commitState('debounced');
  });

  const performFullReset = () => {
    window.clearTimeout(historyTimer);
    state = cloneAsciiState(DEFAULT_ASCII_STATE);
    activeAnimCategory = 'all';
    animSearchInput.value = '';
    root.querySelectorAll<HTMLButtonElement>('[data-anim-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.animCat === 'all');
    });
    renderAnimList();
    activeShapeCategory = 'all';
    shapeSearchInput.value = '';
    root.querySelectorAll<HTMLButtonElement>('[data-shape-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.shapeCat === 'all');
    });
    renderShapeList();
    applySubjectForState(state);
    engine.updateState(state);
    engine.resetView();
    history.push(state);
    syncUiFromState();
    syncUndoRedoButtons();
    syncWebcamButton();
    scheduleAutosave();
    setStatus(sourceStatus, 'Reset everything to defaults');
    toasts.show('Reset everything to defaults (Ctrl+Z to undo)', 'info');
  };

  topResetAllBtn.addEventListener('click', performFullReset);
  resetAllSettingsBtn.addEventListener('click', performFullReset);

  root.querySelectorAll<HTMLButtonElement>('[data-material]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.material = btn.dataset.material as MaterialMode;
      root.querySelectorAll<HTMLButtonElement>('[data-material]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      commitState('immediate');
    });
  });

  // Effects tab controls
  root.querySelectorAll<HTMLInputElement>('[data-fx-toggle]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.fxToggle as keyof EffectsState;
      state.effects[key].enabled = input.checked;
      commitState('immediate');
    });
  });

  root.querySelectorAll<HTMLInputElement>('[data-fx-strength]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.dataset.fxStrength as keyof EffectsState;
      const val = Number(slider.value);
      state.effects[key].strength = val;
      const label = root.querySelector<HTMLElement>(`[data-fx-val="${key}"]`);
      if (label) label.textContent = `${Math.round(val * 100)}%`;
      commitState('debounced');
    });
  });

  // Wallpaper tab controls
  wpPreviewToggle.addEventListener('change', () => {
    state.wallpaper.enabled = wpPreviewToggle.checked;
    updateWallpaperFrameLayout();
    commitState('immediate');
  });

  wpGuidesToggle.addEventListener('change', () => {
    state.wallpaper.showSafeZones = wpGuidesToggle.checked;
    updateWallpaperFrameLayout();
    commitState('immediate');
  });

  wpPresetSelect.addEventListener('change', () => {
    const presetId = wpPresetSelect.value as WallpaperPresetId;
    state.wallpaper.preset = presetId;
    const found = WALLPAPER_PRESETS.find((p) => p.id === presetId);
    if (found && presetId !== 'custom') {
      state.wallpaper.width = found.width;
      state.wallpaper.height = found.height;
      wpWidthInput.value = String(found.width);
      wpHeightInput.value = String(found.height);
    }
    state.wallpaper.enabled = true;
    wpPreviewToggle.checked = true;
    updateWallpaperFrameLayout();
    commitState('immediate');
  });

  const applyCustomWallpaperDims = () => {
    state.wallpaper.preset = 'custom';
    wpPresetSelect.value = 'custom';
    state.wallpaper.width = Math.round(Math.min(7680, Math.max(320, Number(wpWidthInput.value) || 1920)));
    state.wallpaper.height = Math.round(Math.min(7680, Math.max(320, Number(wpHeightInput.value) || 1080)));
    updateWallpaperFrameLayout();
    commitState('immediate');
  };
  wpWidthInput.addEventListener('change', applyCustomWallpaperDims);
  wpHeightInput.addEventListener('change', applyCustomWallpaperDims);

  wpOffsetX.addEventListener('input', () => {
    state.wallpaper.offsetX = Number(wpOffsetX.value);
    wpOffsetXVal.textContent = state.wallpaper.offsetX.toFixed(2);
    commitState('debounced');
  });

  wpOffsetY.addEventListener('input', () => {
    state.wallpaper.offsetY = Number(wpOffsetY.value);
    wpOffsetYVal.textContent = state.wallpaper.offsetY.toFixed(2);
    commitState('debounced');
  });

  wpResetOffsetBtn.addEventListener('click', () => {
    state.wallpaper.offsetX = 0;
    state.wallpaper.offsetY = 0;
    wpOffsetX.value = '0';
    wpOffsetY.value = '0';
    wpOffsetXVal.textContent = '0.00';
    wpOffsetYVal.textContent = '0.00';
    commitState('immediate');
    toasts.show('Subject centered', 'info', 1400);
  });

  wpApplyBtn.addEventListener('click', async () => {
    wpApplyBtn.disabled = true;
    try {
      setStatus(
        wpStatus,
        `Rendering ${state.wallpaper.width}×${state.wallpaper.height} wallpaper...`,
      );
      // Wallpaper Engine: render current image/MP4-frame/scene/animated source at wallpaper size, then set it.
      await createWallpaperEngine(engine, state).applyWindowsWallpaper(
        state.wallpaper.width,
        state.wallpaper.height,
      );
      setStatus(wpStatus, 'Windows wallpaper updated!');
      toasts.show('Windows desktop wallpaper applied!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to apply wallpaper.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpApplyBtn.disabled = false;
    }
  });

  wpSavePngBtn.addEventListener('click', async () => {
    wpSavePngBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Rendering wallpaper PNG...');
      const pngBytes = await engine.renderOffscreenPngBytes(
        state.wallpaper.width,
        state.wallpaper.height,
        false,
      );
      const res = await saveWithDialog(
        `ascii-wallpaper-${state.wallpaper.width}x${state.wallpaper.height}.png`,
        [{ name: 'PNG Image', extensions: ['png'] }],
        pngBytes,
      );
      setStatus(wpStatus, res.canceled ? 'Save canceled' : 'Saved wallpaper PNG!');
      if (!res.canceled) toasts.show('Exported wallpaper PNG', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpSavePngBtn.disabled = false;
    }
  });

  wpApplyVideoBtn.addEventListener('click', async () => {
    wpApplyVideoBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Rendering live wallpaper video...');
      const res = await createWallpaperEngine(engine, state).saveVideo('mp4', state.wallpaper.width, state.wallpaper.height, {
        name: `ascii-wallpaper-${state.wallpaper.width}x${state.wallpaper.height}.mp4`,
      });
      setStatus(wpStatus, res.canceled ? 'Save canceled' : 'Saved live wallpaper video!');
      if (!res.canceled) toasts.show('Saved live wallpaper video', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpApplyVideoBtn.disabled = false;
    }
  });

  wpApplyHtmlBtn.addEventListener('click', async () => {
    wpApplyHtmlBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Building standalone live wallpaper HTML...');
      const res = await createWallpaperEngine(engine, state).saveHtml();
      setStatus(wpStatus, res.canceled ? 'Save canceled' : 'Saved live wallpaper .HTML!');
      if (!res.canceled) toasts.show('Saved standalone live wallpaper', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'HTML export failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpApplyHtmlBtn.disabled = false;
    }
  });

  const wpOpenLiveBtn = root.querySelector<HTMLButtonElement>('#wp-open-live-btn');
  wpOpenLiveBtn?.addEventListener('click', async () => {
    wpOpenLiveBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Building standalone live wallpaper HTML...');
      const html = await buildStandaloneLiveWallpaperHtml(engine, state);
      const res = await window.asciiGen?.openLiveHtml({ html, name: 'ascii-live-wallpaper.html' });
      const opened = res?.opened ?? false;
      setStatus(wpStatus, opened ? 'Opened live wallpaper scene in browser!' : 'Failed to open in browser.');
      if (opened) toasts.show('Opened live wallpaper scene', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Open failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpOpenLiveBtn.disabled = false;
    }
  });

  const wpSendWallpaper = async (kind: 'we' | 'lively', btn: HTMLButtonElement): Promise<void> => {
    btn.disabled = true;
    try {
      setStatus(wpStatus, 'Building standalone live wallpaper HTML...');
      const html = await buildStandaloneLiveWallpaperHtml(engine, state);
      let previewPng: Uint8Array | undefined;
      try {
        previewPng = await engine.renderOffscreenPngBytes(640, 360, true);
      } catch {
        /* preview is optional */
      }
      setStatus(wpStatus, kind === 'we' ? 'Sending to Wallpaper Engine...' : 'Sending to Lively Wallpaper...');
      const res =
        kind === 'we'
          ? await window.asciiGen?.sendToWallpaperEngine({ html, name: 'ASCII Gen Live Wallpaper', previewPng })
          : await window.asciiGen?.sendToLively({ html, name: 'ASCII Gen Live Wallpaper', previewPng });
      if (!res) throw new Error('App bridge unavailable.');
      const label = kind === 'we' ? 'Wallpaper Engine' : 'Lively Wallpaper';
      if (res.applied) {
        setStatus(wpStatus, `Wallpaper sent to ${label}!`);
        toasts.show(`Wallpaper applied via ${label}`, 'success');
      } else if (res.ok && res.method === 'imported') {
        setStatus(wpStatus, 'Imported into Lively — pick it in the Lively app.');
        toasts.show('Imported into Lively Wallpaper', 'success');
      } else {
        const msg = res.error ?? 'Could not send the wallpaper.';
        setStatus(wpStatus, msg, true);
        toasts.show(msg, 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Send failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      btn.disabled = false;
    }
  };

  const wpSendWeBtn = root.querySelector<HTMLButtonElement>('#wp-send-we-btn');
  wpSendWeBtn?.addEventListener('click', () => void wpSendWallpaper('we', wpSendWeBtn));
  const wpSendLivelyBtn = root.querySelector<HTMLButtonElement>('#wp-send-lively-btn');
  wpSendLivelyBtn?.addEventListener('click', () => void wpSendWallpaper('lively', wpSendLivelyBtn));

  // Live Wallpaper Host: render current source -> standalone .html -> Windows WorkerW live wallpaper.
  const offLiveLog = window.asciiGen?.onLiveLog?.((level, message) => {
    if (level === 'error') console.error(`[live-log] ${message}`);
    else if (level === 'warn') console.warn(`[live-log] ${message}`);
    else console.log(`[live-log] ${message}`);
  });

  const wpApplyLiveBtn = root.querySelector<HTMLButtonElement>('#wp-apply-live');
  wpApplyLiveBtn?.addEventListener('click', async () => {
    wpApplyLiveBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Starting live wallpaper host...');
      if (!window.asciiGen?.applyLiveWallpaper) throw new Error('Live wallpaper host requires the desktop app.');
      console.info('[wallpaper] applyLiveWallpaper start');
      const html = await buildStandaloneLiveWallpaperHtml(engine, state);
      console.info('[wallpaper] standalone live wallpaper html built', { bytes: html.length });
      const res = (await window.asciiGen.applyLiveWallpaper({
        html,
        name: 'ascii-live-wallpaper.html',
        desktopDrag: state.desktopDrag,
      })) as
        | { ok: boolean; parented: boolean; fallbackStatic: boolean; mouse?: boolean; error?: string }
        | undefined;
      console.info('[wallpaper] applyLiveWallpaper result', res);
      if (res && !res.ok) throw new Error(res.error || 'Live wallpaper failed.');
      const msg = res?.parented
        ? res.mouse
          ? 'Live wallpaper on desktop! Drag on an empty desktop area to rotate.'
          : state.desktopDrag
            ? 'Live wallpaper on desktop, but desktop drag could not start (see log).'
            : 'Live wallpaper on desktop!'
        : 'Live wallpaper started (not parented to WorkerW; check your system)';
      setStatus(wpStatus, msg);
      toasts.show(msg, 'success');
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[wallpaper] applyLiveWallpaper failed', err);
      const msg = err instanceof Error ? err.message : 'Live wallpaper failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpApplyLiveBtn.disabled = false;
    }
  });

  // System tray action listener: the main process forwards clicks from the tray
  // menu (pause, rotate, quality, apply, stop, quit, ...).
  const unsubTrayAction = window.asciiGen?.onTrayAction?.((action: string) => {
    if (action === 'quit') {
      window.close();
      return;
    }
    const handle = async () => {
      switch (action) {
        case 'toggle-auto-rotate':
          state.autoRotate = !state.autoRotate;
          commitState('immediate');
          void applyLiveSettings();
          break;
        case 'toggle-desktop-drag':
          state.desktopDrag = !state.desktopDrag;
          commitState('immediate');
          void (async () => {
            try {
              const status = await window.asciiGen?.isLiveWallpaperActive?.();
              if (!status?.active) return;
              await window.asciiGen?.setDesktopDrag?.(state.desktopDrag);
              toasts.show(
                state.desktopDrag ? 'Desktop drag enabled' : 'Desktop drag disabled',
                'info',
                1400,
              );
            } catch {
              /* ignored */
            }
          })();
          break;
        case 'toggle-pause':
          state.wallpaper.paused = !state.wallpaper.paused;
          commitState('immediate');
          void applyLiveSettings();
          break;
        case 'toggle-sound':
          videoSoundEnabled = !videoSoundEnabled;
          try {
            window.localStorage.setItem('ascii-gen:video-sound', String(videoSoundEnabled));
          } catch {
            /* preference is best-effort */
          }
          wpVideoSoundToggle.checked = videoSoundEnabled;
          void window.asciiGen?.setWallpaperSound?.(videoSoundEnabled);
          syncTray();
          toasts.show(videoSoundEnabled ? 'Wallpaper sound enabled' : 'Wallpaper muted', 'info', 1600);
          break;
        case 'apply-live-wallpaper':
          wpApplyLiveBtn?.click();
          break;
        case 'stop-live-wallpaper':
          try {
            await window.asciiGen?.stopLiveWallpaper?.();
            toasts.show('Live wallpaper stopped', 'info', 1400);
          } catch {
            /* ignored */
          }
          break;
        case 'open-wallpaper-tab': {
          const wpTab = root.querySelector<HTMLButtonElement>('[data-tab="wallpaper"]');
          wpTab?.click();
          break;
        }
        default: {
          const qMatch = action.match(/^set-quality:(performance|balanced|high|ultra)$/);
          if (qMatch) {
            const q = qMatch[1] as WallpaperQuality;
            state.wallpaper.quality = q;
            wpQualitySelect.value = q;
            commitState('immediate');
            void applyLiveSettings();
            return;
          }
          const fMatch = action.match(/^set-fps:(\d+)$/);
          if (fMatch) {
            const fps = Number(fMatch[1]);
            state.wallpaper.fpsLimit = fps;
            wpFpsSelect.value = String(fps);
            commitState('immediate');
            void applyLiveSettings();
          }
        }
      }
    };
    void handle();
  });

  // Save a portable wallpaper pack (scene.html + metadata for my host / Wallpaper Engine / Lively).
  const wpSavePackBtn = root.querySelector<HTMLButtonElement>('#wp-save-pack');
  wpSavePackBtn?.addEventListener('click', async () => {
    wpSavePackBtn.disabled = true;
    try {
      setStatus(wpStatus, 'Building wallpaper pack...');
      await saveWallpaperPack(engine, state, 'ASCII Gen Live Wallpaper');
      setStatus(wpStatus, 'Saved wallpaper pack!');
      toasts.show('Saved wallpaper pack', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pack export failed.';
      setStatus(wpStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      wpSavePackBtn.disabled = false;
    }
  });

  // Export tab controls
  const setExportBusy = (busy: boolean, progress = 0) => {
    [expPngBtn, expTxtBtn, expCopyBtn, expGifBtn, expWebmBtn, expMp4Btn, expHtmlBtn].forEach(
      (b) => {
        b.disabled = busy;
      },
    );
    expProgressWrap.classList.toggle('visible', busy && progress > 0);
    expProgressFill.style.width = `${Math.round(progress * 100)}%`;
  };

  expMatchWpBtn.addEventListener('click', () => {
    expPngW.value = String(state.wallpaper.width);
    expPngH.value = String(state.wallpaper.height);
    toasts.show(`Matched ${state.wallpaper.width}×${state.wallpaper.height}`, 'info', 1400);
  });

  expPngBtn.addEventListener('click', async () => {
    const w = Math.round(Math.min(7680, Math.max(64, Number(expPngW.value) || 1920)));
    const h = Math.round(Math.min(7680, Math.max(64, Number(expPngH.value) || 1080)));
    setExportBusy(true);
    try {
      setStatus(expStatus, `Rendering ${w}×${h} PNG...`);
      const bytes = await engine.renderOffscreenPngBytes(w, h, false);
      const res = await saveWithDialog(
        `ascii-gen-${w}x${h}.png`,
        [{ name: 'PNG Image', extensions: ['png'] }],
        bytes,
      );
      setStatus(expStatus, res.canceled ? 'PNG export canceled' : `Exported PNG (${w}×${h})`);
      if (!res.canceled) toasts.show(`Exported PNG (${w}×${h})`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PNG export failed.';
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      setExportBusy(false);
    }
  });

  expTxtBtn.addEventListener('click', async () => {
    try {
      const text = engine.captureAsciiText();
      const res = await saveWithDialog(
        'ascii-gen.txt',
        [{ name: 'Plain Text', extensions: ['txt'] }],
        text,
      );
      setStatus(expStatus, res.canceled ? 'TXT export canceled' : 'Exported .TXT file');
      if (!res.canceled) toasts.show('Exported .TXT file', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TXT export failed.';
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    }
  });

  expCopyBtn.addEventListener('click', async () => {
    try {
      const text = engine.captureAsciiText();
      await copyToClipboard(text);
      setStatus(expStatus, 'Copied ASCII text to clipboard');
      toasts.show('Copied ASCII to clipboard!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Clipboard copy failed.';
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    }
  });

  const parseAnimRes = (): [number, number] => {
    const [w, h] = expAnimRes.value.split('x').map(Number);
    return [w || 1280, h || 720];
  };

  expGifBtn.addEventListener('click', async () => {
    const [w, h] = parseAnimRes();
    const seconds = Number(expAnimDur.value) || 4;
    const fps = 20;
    const frames = seconds * fps;
    setExportBusy(true, 0.02);
    try {
      setStatus(expStatus, `Encoding ${w}×${h} GIF (${seconds}s loop)...`);
      const gifBytes = await exportRotationGif(engine, {
        width: w,
        height: h,
        frames,
        fps,
        axes: state.rotateAxes,
        direction: state.autoRotateSpeed,
        onProgress: (p) => {
          expProgressFill.style.width = `${Math.round(p * 100)}%`;
        },
      });
      const res = await saveWithDialog(
        'ascii-gen-loop.gif',
        [{ name: 'Animated GIF', extensions: ['gif'] }],
        gifBytes,
      );
      setStatus(expStatus, res.canceled ? 'GIF export canceled' : 'Exported looping GIF');
      if (!res.canceled) toasts.show('Exported looping GIF', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GIF export failed.';
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      setExportBusy(false, 0);
    }
  });

  const handleVideoExport = async (format: 'webm' | 'mp4') => {
    const [w, h] = parseAnimRes();
    const seconds = Number(expAnimDur.value) || 4;
    const fps = Number(expAnimFps.value) || 30;
    const frames = seconds * fps;
    const quality = expVideoQuality.value as 'balanced' | 'high' | 'ultra' | 'max';
    setExportBusy(true, 0.02);
    try {
      setStatus(
        expStatus,
        `Encoding ${w}×${h} ${format.toUpperCase()} (${seconds}s @ ${fps}fps, ${quality} quality)...`,
      );
      const videoBytes = await exportRotationVideo(engine, {
        format,
        width: w,
        height: h,
        frames,
        fps,
        axes: state.rotateAxes,
        direction: state.autoRotateSpeed,
        quality,
        onProgress: (p) => {
          expProgressFill.style.width = `${Math.round(p * 100)}%`;
        },
      });
      const res = await saveWithDialog(
        `ascii-gen-loop.${format}`,
        [{ name: `${format.toUpperCase()} Video`, extensions: [format] }],
        videoBytes,
      );
      setStatus(
        expStatus,
        res.canceled
          ? `${format.toUpperCase()} export canceled`
          : `Exported looping ${format.toUpperCase()}`,
      );
      if (!res.canceled) toasts.show(`Exported looping ${format.toUpperCase()}`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `${format.toUpperCase()} export failed.`;
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      setExportBusy(false, 0);
    }
  };

  expWebmBtn.addEventListener('click', () => void handleVideoExport('webm'));
  expMp4Btn.addEventListener('click', () => void handleVideoExport('mp4'));

  expHtmlBtn.addEventListener('click', async () => {
    setExportBusy(true);
    try {
      setStatus(expStatus, 'Building standalone offline live wallpaper HTML...');
      const html = await buildStandaloneLiveWallpaperHtml(engine, state);
      const res = await saveWithDialog(
        'ascii-gen-live-wallpaper.html',
        [{ name: 'HTML Live Wallpaper', extensions: ['html'] }],
        html,
      );
      setStatus(
        expStatus,
        res.canceled ? 'HTML export canceled' : 'Exported standalone live wallpaper (.HTML)',
      );
      if (!res.canceled) toasts.show('Exported standalone .HTML live wallpaper', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'HTML export failed.';
      setStatus(expStatus, msg, true);
      toasts.show(msg, 'error');
    } finally {
      setExportBusy(false);
    }
  });

  // Drag and drop
  let dragDepth = 0;
  const onDragEnter = (e: DragEvent) => {
    e.preventDefault();
    dragDepth++;
    dropOverlay.classList.add('visible');
  };
  const onDragOver = (e: DragEvent) => e.preventDefault();
  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.remove('visible');
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.remove('visible');
    const file = e.dataTransfer?.files?.[0];
    if (file) void handleIncomingFile(file);
  };

  viewportWrap.addEventListener('dragenter', onDragEnter);
  viewportWrap.addEventListener('dragover', onDragOver);
  viewportWrap.addEventListener('dragleave', onDragLeave);
  viewportWrap.addEventListener('drop', onDrop);

  const onPaste = (e: ClipboardEvent) => {
    const file = e.clipboardData?.files?.[0];
    if (file && (isSupportedMediaFile(file) || isSupportedModelFile(file.name))) {
      e.preventDefault();
      void handleIncomingFile(file);
    }
  };
  window.addEventListener('paste', onPaste);

  const toggleZenMode = (force?: boolean) => {
    const next = typeof force === 'boolean' ? force : !appShellEl.classList.contains('zen');
    appShellEl.classList.toggle('zen', next);
    zenBtn.classList.toggle('active', next);
    window.dispatchEvent(new Event('resize'));
    if (next) {
      toasts.show('Zen Mode enabled (Press F11 or Esc to exit)', 'info', 2000);
    }
  };
  zenBtn.addEventListener('click', () => toggleZenMode());
  zenExitPill.addEventListener('click', () => toggleZenMode(false));

  let activePresetCycleIdx = -1;
  let presetCatFilter: 'all' | 'animated' | 'shape' | 'anime' | 'retro' | 'ultra' = 'all';
  const cyclePreset = (delta: number) => {
    const allPresets: AsciiPreset[] = [...BUILTIN_PRESETS, ...userPresets];
    if (allPresets.length === 0) return;
    activePresetCycleIdx =
      (activePresetCycleIdx + delta + allPresets.length) % allPresets.length;
    const target = allPresets[activePresetCycleIdx];
    loadPreset(target);
    toasts.show(
      `Preset (${activePresetCycleIdx + 1}/${allPresets.length}): ${target.name}`,
      'info',
      1600,
    );
  };

  const QUALITY_ORDER: WallpaperQuality[] = [
    'performance',
    'balanced',
    'high',
    'ultra',
  ];
  const FPS_ORDER: number[] = WALLPAPER_FPS_OPTIONS.map((f) => f.value);

  const cycleWallpaperQuality = () => {
    const cur = QUALITY_ORDER.indexOf(state.wallpaper.quality);
    const next = QUALITY_ORDER[(cur + 1) % QUALITY_ORDER.length];
    state.wallpaper.quality = next;
    wpQualitySelect.value = next;
    commitState('immediate');
    void applyLiveSettings();
    const label = WALLPAPER_QUALITIES.find((q) => q.id === next)?.label ?? next;
    toasts.show(`Wallpaper quality: ${label}`, 'info', 1400);
  };

  const cycleWallpaperFps = () => {
    const cur = FPS_ORDER.indexOf(state.wallpaper.fpsLimit);
    const next = FPS_ORDER[(cur + 1) % FPS_ORDER.length];
    state.wallpaper.fpsLimit = next;
    wpFpsSelect.value = String(next);
    commitState('immediate');
    void applyLiveSettings();
    const label = next === 0 ? 'Unlimited' : `${next} FPS`;
    toasts.show(`Wallpaper frame rate: ${label}`, 'info', 1400);
  };

  // Keyboard shortcuts
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (appShellEl.classList.contains('zen')) {
        toggleZenMode(false);
        return;
      }
      closeAllModals();
      return;
    }

    if (e.key === 'F11') {
      e.preventDefault();
      toggleZenMode();
      return;
    }

    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    if (e.key === '[') {
      e.preventDefault();
      cyclePreset(-1);
      return;
    }
    if (e.key === ']') {
      e.preventDefault();
      cyclePreset(1);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) performRedo();
      else performUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      performRedo();
      return;
    }

    if (e.key === '?') {
      e.preventDefault();
      if (shortcutsModal.classList.contains('visible')) closeAllModals();
      else openModal(shortcutsModal);
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      toggleRotate();
    } else if (e.key === 'r' || e.key === 'R') {
      engine.resetView();
      toasts.show('View reset', 'info', 1400);
    } else if (e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      cycleWallpaperQuality();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      cycleWallpaperFps();
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      state.wallpaper.paused = !state.wallpaper.paused;
      commitState('immediate');
      void applyLiveSettings();
      toasts.show(
        state.wallpaper.paused ? 'Wallpaper paused' : 'Wallpaper resumed',
        'info',
        1400,
      );
    } else if (e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      state.desktopDrag = !state.desktopDrag;
      commitState('immediate');
      void (async () => {
        try {
          const status = await window.asciiGen?.isLiveWallpaperActive?.();
          if (!status?.active) return;
          await window.asciiGen?.setDesktopDrag?.(state.desktopDrag);
          toasts.show(
            state.desktopDrag ? 'Desktop drag enabled' : 'Desktop drag disabled',
            'info',
            1400,
          );
        } catch {
          /* ignored */
        }
      })();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      presetRandomBtn?.click();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      if (window.asciiGen?.stopLiveWallpaper) {
        // hide window -> tray when close-to-tray is on
        void window.asciiGen.stopLiveWallpaper?.();
      }
      try { window.close(); } catch { /* noop */ }
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // Electron native menu actions & double-clicked associated 3D model files
  const switchViewMode = (mode: ViewMode) => {
    state.viewMode = mode;
    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === mode);
    });
    commitState('immediate');
  };

  const isTextInputFocused = (): boolean => {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  };

  const unsubMenu = window.asciiGen?.onMenuAction((action) => {
    switch (action) {
      case 'open-project':
        projectInput.click();
        break;
      case 'save-project':
        void saveCurrentProject();
        break;
      case 'open-model':
        modelInput.click();
        break;
      case 'open-media':
        mediaInput.click();
        break;
      case 'export-png':
        expPngBtn.click();
        break;
      case 'export-txt':
        expTxtBtn.click();
        break;
      case 'export-html':
        expHtmlBtn.click();
        break;
      case 'undo':
        if (isTextInputFocused()) document.execCommand('undo');
        else performUndo();
        break;
      case 'redo':
        if (isTextInputFocused()) document.execCommand('redo');
        else performRedo();
        break;
      case 'copy-ascii':
        expCopyBtn.click();
        break;
      case 'view-ascii':
        switchViewMode('ascii');
        break;
      case 'view-raw':
        switchViewMode('raw');
        break;
      case 'view-split':
        switchViewMode('split');
        break;
      case 'reset-view':
        engine.resetView();
        toasts.show('View reset', 'info', 1400);
        break;
      case 'open-presets':
        renderPresetsList();
        openModal(presetsModal);
        break;
      case 'open-shortcuts':
        openModal(shortcutsModal);
        break;
      case 'open-welcome':
        openModal(welcomeModal);
        break;
    }
  });

  const unsubModel = window.asciiGen?.onOpenModelFile(async ({ name, bytes }) => {
    const copy = new Uint8Array(bytes);
    void handleIncomingFile(new File([copy], name));
  });

  window.asciiGen?.notifyRendererReady();

  return () => {
    unsubMenu?.();
    unsubModel?.();
    unsubTrayAction?.();
    offLiveLog?.();
    window.clearTimeout(historyTimer);
    window.clearTimeout(autosaveTimer);
    wpResizeObserver.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('paste', onPaste);
    viewportWrap.removeEventListener('dragenter', onDragEnter);
    viewportWrap.removeEventListener('dragover', onDragOver);
    viewportWrap.removeEventListener('dragleave', onDragLeave);
    viewportWrap.removeEventListener('drop', onDrop);
    wpVideoDrop.removeEventListener('dragover', onVideoDragOver);
    wpVideoDrop.removeEventListener('dragleave', onVideoDragLeave);
    wpVideoDrop.removeEventListener('drop', onVideoDrop);
    toasts.dispose();
    engine.dispose();
  };
}
