# ASCII Gen

Real-time, GPU-accelerated 3D ASCII art generator for Windows. Pick a 3D shape, drop in a 3D model, image, video, or webcam feed, customize characters, color palettes, and CRT post-effects, and export high-resolution PNGs, text, looping animations, offline `.html` live wallpapers, or apply directly as your Windows desktop wallpaper.

- **App Name:** ASCII Gen
- **App ID:** `com.ZettaiShikara.ASCIIGen`
- **Offline Ready:** All fonts (`JetBrains Mono`, `Inter`) and Three.js assets are bundled locally—no CDNs or internet connection required.

### Real video wallpapers (MP4 / WebM)

The **Wallpaper** tab now has a **Vidéo perso — MP4 / WebM** section. Click **Importer une vidéo MP4...** or drag & drop a video file (for example an anime wallpaper downloaded from moewalls) and ASCII Gen plays it looped and full-screen on your desktop behind the icons, on every display. The file is copied into the app's user data so the wallpaper keeps working even if you move the original. This is the way to use real character art (Itachi ANBU, etc.) that the ASCII 3D engine cannot draw by itself.

Video sound is supported: use the **Son du wallpaper** toggle in the Video section or the tray **Wallpaper Sound** item to mute/unmute it. Audio only plays on the primary display, so multi-monitor setups don't echo.

---

## 1. Installing Node.js

If you don't have Node.js installed yet:

1. Download the **Node.js LTS** Windows installer (`.msi`, 64-bit) from [https://nodejs.org](https://nodejs.org).
2. Run the installer with the default options (make sure **"Add to PATH"** is checked).
3. Open **PowerShell** or **Command Prompt** and verify it works:
   ```powershell
   node -v
   npm -v
   ```
   *(Recommended: Node.js 20 LTS or 22 LTS. Note: On Node.js 26, if `npm install` ever leaves `node_modules/electron/dist/electron.exe` missing, run `Expand-Archive` on the cached Electron zip or use Node 22 LTS.)*

---

## 2. Running the App Locally

Open a terminal inside the project folder (`ASCII Gen`):

```powershell
# 1. Install project dependencies (only needed once)
npm install

# 2. Run in development mode (hot reload + Electron window)
npm run dev
```

To run the compiled production build locally without hot reload:

```powershell
npm start
```

To run unit tests:

```powershell
npm test
```

---

## 3. Building the Windows Installer (`.exe`)

To compile TypeScript, bundle the renderer, and build the Windows x64 NSIS installer:

```powershell
npm run dist
```

### Where the Output File Appears

After `npm run dist` finishes, your installer is located at:

```
release\ASCII-Gen-Setup-2.8.3.exe
```

A single-file **portable** build is also produced at `release\ASCII-Gen-Portable-2.8.3.exe`, plus an unpacked folder at `release\win-unpacked\ASCII Gen.exe` for quick local testing. `release/` is cleaned (`npm run clean`) before each `dist`/`dist:*` build so only the latest artifacts remain.

The NSIS installer lets you choose the installation directory, offers a language selector, creates Start Menu and Desktop shortcuts, registers optional `.obj` / `.glb` / `.gltf` / `.stl` file associations, ships the MIT license page, uses custom installer/uninstaller artwork, runs as `asInvoker` (no admin requested), supports smaller differential updates (`.blockmap` + `latest.yml`), and includes a standard Windows uninstaller. See `electron-builder.config.cjs`.

Additional targets:
```powershell
npm run dist:portable   # portable .exe only
npm run dist:msi        # Windows Installer (.msi, needs WiX; downloaded automatically)
npm run dist:appx       # Windows Store .appx (needs Windows SDK; unsigned "Windows Store only build")
npm run dist:publish    # npm run dist + `--publish always` (requires `publish` provider credentials, e.g. GitHub token)
```

**Auto-update:** the app ships `electron-updater`. A packaged build emits `app-update.yml` + `latest.yml`, checks the configured `publish` feed (default GitHub `ZettaiShikara/ascii-gen` releases) on startup, downloads updates, and exposes `quitAndInstall` / `onUpdateDownloaded`; `npm run dist` does **not** publish unless `--publish` is passed (`npm run dist:publish`). On Windows, update signature verification is tied to code signing (`verifyUpdateCodeSignature` when Azure signing is enabled).

---

## 4. Replacing the Placeholder App Icon

A placeholder multi-resolution icon (`16×16`, `32×32`, `48×48`, `256×256`) is located at:

```
build\icon.ico
```

To use your own custom icon:
1. Create a `256×256` (or multi-size) `.ico` file (for example, export a `256×256` PNG and convert it to `.ico`).
2. Replace `build\icon.ico` with your file (keep the exact filename `icon.ico`).
3. Re-run `npm run dist` so the new icon is embedded into `ASCII Gen.exe` and the installer.

*(You can also re-generate the default placeholder icon anytime by running `node scripts/generate-icon.mjs`.)*

---

## 5. Code Signing & Windows SmartScreen Warning

### What is Windows SmartScreen?
When you build a `.exe` locally without a commercial code-signing certificate and share it with others, Windows Defender SmartScreen may show a blue **"Windows protected your PC"** popup the first time someone runs it. This happens because Windows hasn't seen a cryptographic publisher signature or download reputation yet—it does **not** mean the app is unsafe. Users can click **More info → Run anyway** on an unsigned local build.

### How Azure Artifact Signing Works in This Project
[electron-builder.config.cjs](electron-builder.config.cjs) is pre-configured for **Azure Artifact Signing** (`win.azureSignOptions`):

- **Local unsigned builds (default):** If the Azure signing environment variables are **not** set, `signExecutable` is automatically set to `false` so `npm run dist` completes cleanly with no errors.
- **Signed release builds:** Set these environment variables (plus your Microsoft Entra ID credentials `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`) before running `npm run dist`:
  - `AZURE_SIGN_ENDPOINT` — Azure Trusted Signing endpoint URI (for your region)
  - `AZURE_CODE_SIGNING_ACCOUNT` — Your Trusted Signing account name
  - `AZURE_CODE_SIGNING_PROFILE` — Your Certificate Profile name
  - `AZURE_SIGN_PUBLISHER` — Exact publisher subject name on your certificate

When all four variables are present, `electron-builder` automatically signs `ASCII Gen.exe`, the uninstaller, and the setup `.exe`.
