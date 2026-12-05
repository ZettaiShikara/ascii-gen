# Architecture

**ASCII Gen** — Electron + Vite + TypeScript + Three.js, offline, Windows.

## Processes

- `src/main/` — Electron **main** (`main.ts`, `preload.ts`, `menu.ts`,
  `windowState.ts`, `fileArgs.ts`). `contextIsolation`, `sandbox`,
  `nodeIntegration:false`, strict CSP, navigation/origin guard, `setWindowOpenHandler`,
  permission request+check, `isTrustedSender`, single-instance, `electron-updater`.
  Preload exposes a minimal `window.asciiGen`.
- `src/renderer/` — **renderer**. `main.ts` → `mountApp` (`ui/AppShell.ts`) or
  `mountAboutWindow`, or `--render-showcase`.

## Render pipeline (`src/renderer/engine/AsciiEngine.ts`)

3-pass WebGL: 3D scene → `sceneTarget`; **ASCII shader** (`ascii/asciiShader.ts` +
glyph atlas `ascii/glyphAtlas.ts`) → `asciiTarget`; **effects shader**
(`effects/effectsShader.ts`) → screen. State `AsciiState` → uniforms in
`syncUniforms`. Offscreen `renderOffscreenRgba` / `renderOffscreenPngBytes`;
`captureAsciiText` CPU (`ascii/cpuMapper.ts`); `MaterialManager`; `cloneAsciiState`.

Shared `ascii/palette.ts` (`resolvePaletteColors`, `DITHER_INDEX`) and
`ascii/charsets.ts`. `state/mergeSavedState` validates untrusted saved/preset JSON.

## Sources (`src/renderer/shapes/`)

`shapeFactory` (`BUILTIN_SHAPES`, 116), `animatedScenes` + `animatedCatalog`
(`ANIMATED_SCENES`, 112), `modelLoader` (OBJ/GLB/GLTF/STL), `mediaSource`
(image/video/webcam/GIF/WebP/APNG/AVIF/SVG/TGA/Netpbm; relief), `mediaDecoders`,
`materialManager`, `dispose`.

## State (`src/renderer/state/`)

`AsciiState`, `DEFAULT_ASCII_STATE`, `mergeSavedState`, `cloneAsciiState`,
autosave (`localStorage`), `StateHistoryManager`, `presets` (`BUILTIN_PRESETS` 62
+ user + `mergeSavedState`).

## Export (`src/renderer/export/`)

`exportService`, `gifExporter`, `videoExporter` (WebCodecs + muxers),
`htmlExporter` + `livePlayerBundle` (generated `live-wallpaper/player.ts`),
`applyDesktopWallpaper`, `saveWithDialog`.

## Packaging

`electron-builder.config.cjs` (NSIS/portable/MSI/AppX, custom NSIS, generated
art, `electronDist`, `publish`, `electron-updater`, signing), `scripts/*`,
`build/`, `LICENSE`, `dist-*`, `release`.
