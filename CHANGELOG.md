# Changelog

All notable changes to **ASCII Gen** are documented in this file.

## [Unreleased]

### Added
- Added six more online image libraries: Wikimedia Commons, NASA Image and Video Library, public-domain works from the Art Institute of Chicago, The Met Open Access collection, Cleveland Museum of Art CC0, and Openverse openly licensed images. Added Pinterest search that opens Pinterest directly without scraping Pins.

### Security
- Validate the top-level renderer frame for privileged IPC and limit privileged actions to the main app window; the About window can only read app version information.
- Bound IPC payload sizes, validate export filters and PNG data, constrain generated wallpaper filenames, and limit video wallpaper paths to files chosen or dropped by the user.
- Tightened the production content security policy and scoped browser permissions to the main app window.

### Changed
- Changed the license for new repository revisions to proprietary. Earlier MIT releases and third-party component licenses retain their existing terms.

## [2.8.6] - 2026-12-11

### Added
- Added optional Pixabay photo and illustration search, including one-click safe-search anime queries, with direct image import, contributor credits, 24-hour result caching, and an API key stored with Windows secure storage.
- Added a startup recovery screen with expandable technical details and a retry action.
- Added a preview recovery overlay that pauses rendering during WebGL context loss and resumes after the GPU restores it.

### Improved
- Reduced peak memory during high-resolution renders by flipping readback pixels in place and cleaning up partially allocated GPU render targets.
- Capped offscreen export renders at 35 megapixels and show a readable error above that size to avoid extreme memory spikes.
- Validate saved and imported shape IDs, animation IDs, and color values before applying them.

### Changed
- Bump the app version to 2.8.6.

## [2.8.5] - 2026-12-05

### Added
- Added adjustable color quantization and optional ordered color dithering to reduce gradient banding and create posterized styles.

### Fixed
- Undo and redo now include settings changed immediately before the action, even while the history debounce is pending.

### Performance
- Suspend the preview render loop while the app document is hidden, then resume with a fresh frame delta when it becomes visible.

### Changed
- Refreshed the app chrome with a branded neon studio header, clearer focus and active states, and a subtle viewport grid.
- Replaced the plain installer panels with custom ASCII Gen pixel artwork.
- **Version:** 2.8.4 -> **2.8.5**.

## [2.8.4] - 2026-12-05

### Added
- Save and reopen `.asciigen` projects with rendering settings and an embedded image, video, or 3D model.
- Open projects with `Ctrl+O` and save them with `Ctrl+S`; imported source files up to 100 MB are included in the project.

### Changed
- **Version:** 2.8.3 -> **2.8.4**.

## [2.8.3] - 2026-12-05

### Added
- **Son des wallpapers vidéo :** les MP4/WebM jouent maintenant leur piste audio sur le bureau (autoplay autorisé, plus de `muted` forcé).
- **Toggle « Son du wallpaper »** dans la section Vidéo perso, mémorisé entre les sessions.
- **Entrée « Wallpaper Sound »** dans le menu du tray pour couper/réactiver le son sans ouvrir l'app.
- **Audio sur l'écran principal uniquement :** les autres écrans restent muets pour éviter tout écho en multi-moniteurs.
- Le son est coupé automatiquement avec Pause / Pause on Battery et à l'arrêt du live wallpaper.

### Changed
- **Version:** 2.8.2 -> **2.8.3**.

## [2.8.2] - 2026-12-05

### Removed
- **Galerie « Wallpapers Prém-Faits » supprimée :** toutes les cartes ASCII générées (Itachi ANBU, Akatsuki, Sharingan, etc.) qui ne représentaient pas les personnages ont été retirées de l'onglet Wallpaper, avec leur code, leurs styles et leurs fichiers de configuration.
- Suppression de la liaison MP4 ↔ cartes prém-faites et des IPC associés (`premade-videos.json`).

### Changed
- L'onglet **Wallpaper** conserve uniquement la section **Vidéo perso — MP4 / WebM** pour importer et appliquer de vrais wallpapers vidéo sur le bureau.
- **Version:** 2.8.1 -> **2.8.2**.

## [2.8.1] - 2026-12-05

### Added
- **Cartes anime liées à un vrai MP4 :** cliquer sur une carte Anime (Itachi ANBU, Akatsuki, Sharingan, etc.) propose maintenant **« Utiliser ma vidéo importée »**, **« Choisir un autre MP4 »** ou **« Version ASCII »**. Une fois la vidéo liée, la carte joue le vrai wallpaper vidéo sur le bureau et affiche un badge **▶ MP4 lié**. Le choix est mémorisé dans `userData/premade-videos.json`.
- **Clic droit sur une carte liée** pour dissocier la vidéo et revenir à la scène ASCII générée.
- Les mappings sont chargés au démarrage et les fichiers manquants sont ignorés automatiquement.

### Changed
- **Version:** 2.8.0 -> **2.8.1**.

## [2.8.0] - 2026-12-05

### Added
- **Vraies vidéos en live wallpaper (MP4 / WebM):** nouvelle section **Vidéo perso** dans l'onglet Wallpaper. Bouton **Importer une vidéo MP4...**, glisser-déposer sur la zone dédiée, ou bouton **Réappliquer la dernière vidéo**. Le fichier est copié dans `userData/wallpapers`, joué en boucle, muet, plein écran (`object-fit: cover`) sur tous les écrans via l'host WorkerW — aucun export ni conversion nécessaire.
- **Contrôles pause/lecture:** les réglages Pause et Pause on Battery de l'app et du tray mettent aussi la vidéo en pause.
- Idéal pour les wallpapers anime style moewalls (Itachi ANBU Full Moon, etc.) que le moteur ASCII ne peut pas dessiner.

### Changed
- **Version:** 2.7.0 -> **2.8.0**.

## [2.7.0] - 2026-12-05

### Added
- **Anime & Manga style presets:** 15 new anime-inspired presets with glowing colors, bloom, chromatic aberration, scanlines, and vignette effects — Anime Moonlight, Neon Anime Girl, Sakura Anime, Cyber Anime City, Starry Anime Sky, Spirit Fire, Ocean Spirit, Cherry Blossom Storm, Anime Mecha Core, Dreamy Anime, Magic Circle, Anime Sunset, Glitch Anime, Anime Void, Neon Lotus.
- **Anime preset filter:** new "Anime" category pill in the Presets Manager to instantly show all anime-style presets.
- **Massive preset catalog expansion:** 45+ new presets including animated scenes (Matrix Digital Rain, Supernova Blast, Cyber Iris Portal, Abyss Jellyfish, Kinetic Wave, Crystal Bloom, 3D Sonar Radar, Data Conduit, Neural Network, High Voltage Plasma, Sacred Mandala, Aurora Borealis, Phoenix Rising, 3-Axis Gimbal, Saturn & Moons, Event Horizon) and static shapes.
- **Random Preset button:** click 🎲 in the Presets Manager to instantly load a random built-in or custom preset.
- **Preset category filters:** All / Animated / Shapes / Anime / Retro (≤100 cols) / Ultra (600c+) pills in the Presets Manager.
- **Keyboard shortcuts:** Q (cycle wallpaper quality), F (cycle frame rate), P (pause/resume wallpaper), D (toggle desktop drag), G (random preset), M (minimize to tray / close).
- **Preset count badge:** shows filtered/total built-in + custom presets in the Presets Manager header.
- **Pre-made Wallpaper Gallery (Tous Types):** 16 wallpapers prêts à l'emploi dans l'onglet Wallpaper — **Anime** (Itachi ANBU Full Moon, Akatsuki Red Moon, Sharingan Eye, Blue Anime Moon, Sakura Moon Night, Neon Tokyo Night, Kitsune Spirit), **Cyberpunk** (Cyber City, Cyber Grid), **Nature** (Enchanté Forest, Deep Ocean), **Abstrait** (Crystal Prism, Neon Void), **Rétro** (Retro Terminal, Arcade Pixel). Chaque carte applique instantanément le style en live wallpaper sur le bureau via l'host WorkerW — pas besoin d'exporter puis d'importer manuellement.

### Fixed
- **Flat Poster preset:** removed zero-strength invert effect that did nothing.
- **Preset count:** now accurately reflects built-in + custom preset total.

### Changed
- **Version:** 2.6.0 -> **2.7.0**.

## [2.6.0] - 2026-12-05

### Added
- **Wallpaper quality settings:** Performance / Balanced / High / Ultra render-resolution multiplier for the live wallpaper, so you can trade GPU load for sharpness.
- **Frame-rate limiter:** cap the live wallpaper at 30/60/90/120/144 FPS (or unlimited) to save GPU and battery.
- **Pause controls:** Pause the live wallpaper animation on demand, plus an option to auto-pause on battery power.
- **System tray:** ASCII Gen now stays in the tray when you close the window (optional). The tray menu lets you toggle Auto-Rotate, Drag on Desktop, Pause, change Quality and Frame Rate, apply or stop the live wallpaper, open settings, or quit.

### Changed
- **Version:** 2.5.1 -> **2.6.0**.

## [2.5.1] - 2026-12-04

### Fixed
- **Desktop drag no longer freezes the cursor:** the mouse hook now lets pointer moves through while still forwarding drag deltas, so the cursor follows your hand and the orbit feels responsive. The initial button-down is still swallowed, so Explorer does not start a rubber-band selection.
- **Rapid Desktop Drag toggling:** turning the toggle off/on quickly can no longer leave a duplicate hook running.

### Changed
- **Version:** 2.5.0 -> **2.5.1**.

## [2.5.0] - 2026-12-04

### Added
- **Desktop drag-to-rotate:** left-drag on an empty area of the desktop now orbits the live wallpaper camera. A low-level mouse hook only takes over drags that start on empty desktop space (icon hit-testing via `LVM_HITTEST`), so icons, the taskbar, right-click menus and other windows keep working. Plain desktop clicks are replayed so click-to-deselect still works.
- **Desktop Drag toggle** in the 3D Motion (Wallpaper) panel, on by default. Disable it if you prefer the old desktop rubber-band selection.
- **DPI-aware drag sensitivity:** rotation is normalized by the display scale factor.

### Changed
- **Version:** 2.4.0 -> **2.5.0**.

## [2.4.0] - 2026-12-04

### Added
- **3D Motion controls in the Wallpaper tab:** auto-rotate toggle, X/Y/Z axis buttons and a speed slider (negative = reverse) so the live wallpaper always spins without leaving the wallpaper workflow.

### Changed
- **Rotation controls stay in sync:** the 3D tab and the Wallpaper tab now update each other (toggle, axes and speed) instead of drifting apart.
- **Version:** 2.3.0 -> **2.4.0**.

## [2.3.0] - 2026-12-04

### Added
- **Send to Wallpaper Engine:** detects the Steam installation, builds a real Wallpaper Engine web-wallpaper project (`project.json` + `scene.html` + `preview.png`) and applies it with `wallpaper64.exe -control openWallpaper`.
- **Send to Lively Wallpaper:** detects the installer edition, copies a valid Lively package (`LivelyInfo.json` + `LivelyProperties.json` + `scene.html` + preview) into its library and applies it with `Lively.exe setwp`.
- **App detection:** `ascii-gen:detect-wallpaper-apps` IPC + preload/renderer API.

### Fixed
- **Native desktop host on Windows 11 24H2+:** the "raised desktop" layout keeps `SHELLDLL_DefView` inside `Progman`; the host now converts the Electron window to `WS_CHILD`, adds `WS_EX_LAYERED` (opaque), parents to `Progman` and inserts just below the icons. Classic `WorkerW` is still used on older builds. This is the actual fix for the invisible live wallpaper.
- **DPI / multi-monitor positioning:** `SetWindowPos` now receives physical pixels (`screen.dipToScreenRect`) and coordinates relative to the host window, so scaled displays land correctly.
- **Lively pack schema:** `LivelyInfo.json` now uses the real fields (`Title`, `Desc`, `Type: 1`, `FileName`), so Lively can import the exported pack.

### Changed
- **Version:** 2.2.0 -> **2.3.0**.

## [2.2.0] - 2026-12-04

### Added
- **Live wallpaper UX:** standalone scene export → open-in-browser (`ascii-gen:open-live-html`), live-log bridge to renderer console, hosted-window diagnostics (`did-fail-load`, page console forwarding, visibility/bounds logging), `show` fallback + focusable reassert in host.
- **UI looks:** 3 new accent presets (Ultraviolet, Sunset, Matrix), 2 new surface themes (Graphite, Lagoon).
- **Version:** 2.1.0 -> **2.2.0**.

### Fixed
- **Live wallpaper host startup crash:** `Session can only be received when app is ready` (wallpaper session now created in `app.whenReady`).

### Changed
- **Live wallpaper host CSP:** dedicated `persist:livewallpaper` session now carries the standalone-scene CSP (`script-src 'self' 'unsafe-inline'`, etc.) so the generated HTML player is allowed.

## [2.1.0] - 2026-12-04

### Added
- **Expanded presets:** 40 -> 62 quality-tuned built-in presets.
- **More ASCII options:** character sets 8 -> 21; new `ditherStrength` (0-1).
- **More color options:** palettes 7 -> 22; materials 5 -> 10; `keyColor` / `ambientColor` / `rimColor` / `lightHeight`.
- **More effects:** `grain`, `pixelate`, `sepia`, `posterize`, `invert` (effects 5 -> 10).
- **Robustness & security:** untrusted-state enum validation + safe shader/material fallbacks; `renderOffscreenPngBytes` size clamping; Unicode-safe CPU ASCII; precise animation/export restoration + auto-rotate suppression; Electron permission request/check + `isTrustedSender` + navigation origin + `save-file` leak; `electron-updater`.
- **Packaging:** NSIS + portable + MSI + AppX; custom NSIS; generated art; `compression` / `electronLanguages`; `electronDist`; `publish`; `artifactName` + `latest.yml`; `requestedExecutionLevel`; `LICENSE`; `release` clean; `esbuild`; `typecheck`.

### Changed
- **Version:** 2.0.1 -> **2.1.0**.

## [2.0.1] - 2026-12-03

### Fixed & Improved
- **Source UI State Sync:** Fixed `state.sourceKind` and playback/button highlights getting out of sync when loading images, GIFs, videos, toggling the live webcam, or opening associated 3D model files.
- **Animation Switch & Export Restore:** Switching animations cleanly resets paused/scrubbed state so new scenes start animating smoothly; MP4/WebM/GIF exporters now restore prior paused frame or playing state cleanly when done.
- **Frame-Exact Video Exports:** Loaded video files now await asynchronous Chromium `<video>` `seeked` frames during MP4/WebM/GIF loop export so exported frames match every timestamp without repeating stale frames.
- **Standalone HTML Live Wallpapers:** Offline `.html` wallpaper exports now preserve `animationSpeed`, frozen/paused state, and animated GIF/WebP/APNG/AVIF raster loops (`ImageDecoder`) instead of freezing animated GIFs to a single frame.
- **Binary PBM (`P4`) Support & Persistent Speed:** Implemented bit-packed `P4` Netpbm image decoding and saved `animationSpeed` (`0.25×–3.00×`) across presets, undo history, and auto-save.

## [2.0.0] - 2026-12-03

### Major Release Highlights
- **112 Animated 3D Scenes (MP4 / GIF / Live Wallpaper Loops):** Searchable, categorized animation engine featuring `Blooming Lotus`, `Supernova`, `Pendulum Wave`, `Newtons Cradle`, `Rubiks Twist`, `Clockwork Train`, `Cyber Heartbeat`, `ASCII Fireworks`, and 104 more seamless periodic scenes.
- **Full Animation & Media Playback Controls:** Live Play/Pause, Loop Speed (`0.25×–3.00×`), Timeline Scrubbing (`0–100%`), `2s` / `4s` Loop Duration, and `30` / `60 FPS` MP4/WebM export.
- **Animated GIF & Extended Media Engine:** Native multi-frame **GIF, WebP, APNG, and AVIF** playback (`ImageDecoder`), high-res **SVG** rasterization, **TGA / PPM / PGM / PBM / BMP / ICO** decoders, expanded video containers, and `Ctrl+V` clipboard image pasting.
- **116 Static 3D Shapes & 40 Unique Presets:** Searchable, categorized 3D shape catalog (`20–800` columns), tailored per-preset rotation axes/speeds, `[` / `]` preset cycling hotkeys, **Reset All** top-bar button, **Zen Mode (`F11`)**, Theme & Studio Options modal, and 6-size custom app icon (`build/icon.ico`).

## [0.1.0] - 2026-12-03

### Added
- **Core GPU ASCII Engine:** Three.js WebGL 3-pass pipeline (3D Scene → GPU Glyph Atlas ASCII Shader → Post-Processing Effects) with locally bundled `JetBrains Mono` and `Inter` fonts (`100%` offline) plus a CPU fallback mapper for text export.
- **Animated 3D Scenes & Seamless Loop Exports:**
  - 112 looping procedural 3D scenes in the Source tab (Nature, Space, Cyber, Physics, Geo, and Art & FX) with live keyword search, category filters, distinct 3D geometry variants, Play/Pause, Loop Speed (`0.25×–3.00×`), and Timeline Scrubbing (`0–100%`) synchronized across GIF, WebM/MP4 (30/60 FPS), and HTML exports.
  - Added Loop Duration (`2s` / `4s`) & Video Frame Rate (`30 FPS` / `60 FPS`) selectors in the Export tab and headless `--render-showcase=<outputPath>` CLI mode for automated showcase rendering.
- **3D & Media Sources:**
  - 116 built-in procedural 3D shapes across Geometry/Math (38), Space/Sci-Fi (22), Tech/Mechanical (22), Nature/Organic (15), and Art/Architecture (19) with live keyword search and category filtering.
  - Drag-and-drop and file-picker import for `.OBJ`, `.GLB`/`.GLTF`, and `.STL` models with automatic centering and uniform scaling.
  - Image, GIF & Video input supporting **animated GIF / WebP / APNG / AVIF** frame-by-frame playback + scrubbing/speed control (`ImageDecoder`), high-resolution **SVG** rasterization, **TGA / PPM / PGM / PBM / BMP / ICO** images, expanded video containers (`.mp4`, `.m4v`, `.webm`, `.mov`, `.mkv`, `.avi`, `.ogv`, `.3gp`), clipboard image paste (`Ctrl+V`), and **Flat 2D** / height-mapped **3D Relief** modes.
  - Live Webcam toggle with clean track teardown.
- **Viewport & Controls:** Damped mouse orbit/zoom/pan, auto-rotation with reverse speed and selectable X/Y/Z axes, pause-on-drag, `R` reset view, top-bar **Reset All**, `Space` rotation toggle, `[` / `]` preset cycling, `F11` **Zen Mode**, ASCII / Raw 3D / Split Screen modes, and live FPS + Grid HUD.
- **ASCII, Color & Effects:**
  - 20–800 columns with quick column preset pills (`60`, `120`, `240`, `400`, `600`, `800`), crisp pixel glyph toggle, and true character aspect ratio.
  - Draggable Split Screen comparison divider on the viewport.
  - Character sets: Standard, Detailed (70), Blocks, Braille, Binary, Hex, Katakana, and Custom.
  - Invert, Contrast, Brightness, Gamma, Bayer 4×4 / Bayer 8×8 / Noise dithering, and Sobel Edge Detection (`/ \ | - _`).
  - Palettes (Matrix Green, Cyan, Amber, Cyberpunk Gradient, Original Colors, Monochrome White, Custom Two-Color Gradient), background color + transparency toggle, Key/Angle/Ambient/Rim lighting, Camera FOV (`25°–75°`), and 5 materials (Standard, Toon, Chrome, Normals, Wireframe).
  - Independent CRT Scanlines, Glow/Bloom, Vignette, Chromatic Aberration, and CRT Flicker effects.
- **Wallpaper Mode & Exports:**
  - Wallpaper presets (`1920×1080`, `2560×1440`, `3840×2160`, `2560×1080`, `3440×1440`, `1080×1920`, Custom), aspect-locked preview frame, optional safe-zone guides, subject horizontal/vertical offsets, and immediate Windows Desktop Wallpaper application.
  - Native Windows save dialogs for offscreen PNG (with optional transparency), `.TXT`, clipboard copy, seamless looping animated GIF (`gifenc`), WebM/MP4 video (`webm-muxer`/`mp4-muxer` + WebCodecs), and self-contained offline `.HTML` live wallpaper export.
- **Quality of Life & Windows Integration:**
  - Theme & Studio Options modal: 6 UI accent color swatches + custom color picker, 4 dark surface themes (`Obsidian`, `Midnight Blue`, `Carbon Slate`, `Pitch Black`), HUD/Hint toggles, FOV, split divider slider, and reset-to-defaults.
  - Auto-saved settings, 40 built-in presets with live color swatches and search (including 4 animated presets such as *Sakura Lotus Bloom*) + custom JSON preset manager, 50-step Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), `?` shortcuts overlay, toast notifications, custom dark scrollbars, and first-launch welcome tips.
  - Hardened Electron setup (`contextIsolation`, `sandbox`, strict CSP, popup/navigation guards), native menu bar, About window, remembered window size/position, single-instance lock, and `.obj`/`.glb`/`.stl` file associations.
  - Windows x64 NSIS installer via `electron-builder` with placeholder `build/icon.ico` and conditional Azure Artifact Signing (`win.azureSignOptions`).
