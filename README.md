# ASCII Gen

<p align="center">
  <img src="./docs/readme-banner.svg" alt="ASCII Gen — a GPU-accelerated ASCII art studio for Windows" width="100%" />
</p>

<p align="center">
  Turn 3D scenes, models, images, video, and webcam input into animated ASCII art.<br />
  Tune the look in real time, then export it or make it your Windows wallpaper.
</p>

<p align="center">
  <a href="https://github.com/ZettaiShikara/ascii-gen/releases/latest"><strong>Download for Windows</strong></a>
  &nbsp; · &nbsp;
  <a href="#features">Explore features</a>
  &nbsp; · &nbsp;
  <a href="#build-from-source">Build from source</a>
</p>

<p align="center">
  <a href="https://github.com/ZettaiShikara/ascii-gen/actions/workflows/ci.yml"><img src="https://github.com/ZettaiShikara/ascii-gen/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href="https://github.com/ZettaiShikara/ascii-gen/releases/latest"><img src="https://img.shields.io/github/v/release/ZettaiShikara/ascii-gen" alt="Latest release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Proprietary-red.svg" alt="Proprietary license" /></a>
</p>

## Features

| Create | Export and use |
| --- | --- |
| **Live 3D ASCII preview** with built-in shapes, scenes, animation, lighting, and materials. | **Export your work** as PNG, text, GIF, MP4/WebM, or a self-contained HTML wallpaper. |
| **Bring your own media:** OBJ, GLB/GLTF, STL, images, animated images, video, or a webcam feed. | **Set Windows wallpapers** from ASCII scenes or personal MP4/WebM videos, across multiple monitors. |
| **Shape the image** with character sets, color palettes, dithering, and CRT-style effects. | **Save `.asciigen` projects** with settings and an embedded image, video, or 3D model. |
| **Find source images** from several online collections and import them into your scene. | **Keep creating offline:** core rendering assets and fonts are bundled with the app. |

Exports are capped at 35 megapixels to avoid excessive GPU and system-memory use. A project can embed source files up to 100 MB each; live webcam feeds are not saved into projects.

## See it in motion

[Blooming Lotus](examples/blooming-lotus-ascii.mp4) · [Cyber Pendulum](examples/cyber-pendulum-ascii.mp4) · [Fireworks](examples/fireworks-ascii.mp4)

## Online image sources

Open **Image, GIF & Video → Browse photos & illustrations online** to search and import images from:

- **Pixabay** — needs your own free API key. ASCII Gen stores it with Windows secure storage and caches search results for 24 hours.
- **Wikimedia Commons** — check each file page for its license and attribution requirements.
- **NASA**, **Art Institute of Chicago**, **The Met**, **Cleveland Museum of Art**, and **Openverse** — each result includes its source and available rights or license details. Check those details before reuse; Cleveland results are filtered to works marked CC0.
- **Pinterest** — opens a search in your browser. ASCII Gen does not scrape Pins or import them directly.

Pixabay is the only source here that needs an API key. Get one from the [Pixabay API page](https://pixabay.com/api/docs/) and save it in the app. The anime illustration shortcuts use safe search.

## Install

1. Download **ASCII-Gen-Setup** from [GitHub Releases](https://github.com/ZettaiShikara/ascii-gen/releases/latest) and run it.
2. Or download **ASCII-Gen-Portable** to launch the app without installing it.

Windows builds are currently unsigned, so SmartScreen may show a publisher warning. Download builds only from this project's official [Releases page](https://github.com/ZettaiShikara/ascii-gen/releases).

## Build from source

Use [Node.js 22 LTS](https://nodejs.org/) on Windows. From the repository folder:

```powershell
npm ci
npm run dev
```

Useful project commands:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Checks TypeScript types. |
| `npm test` | Runs the test suite. |
| `npm run build` | Builds the app. |
| `npm run dist` | Builds Windows setup and portable packages in `release/`. |
| `npm run dist:msi` / `npm run dist:appx` | Builds MSI or APPX packages; these need additional Windows tooling. |

`npm run dist` cleans the `release/` output folder before packaging.

## Updates and support

ASCII Gen checks the GitHub Releases feed for updates. To report a bug or suggest a feature, [open an issue](https://github.com/ZettaiShikara/ascii-gen/issues).

## License

Original ASCII Gen materials first published in repository revisions on or after December 11, 2026 are proprietary. No permission is granted to copy, modify, redistribute, or create derivative works from them. Earlier releases distributed under the MIT License retain those terms, and third-party components keep their own licenses. See [LICENSE](LICENSE).
