# Contributing

## Setup

```powershell
nvm use            # Node 22 LTS (.nvmrc); Node 20 LTS also works
npm install
npm run dev        # hot reload + Electron
```

## Checks

```powershell
npm run typecheck  # tsc both projects (runs build:player first)
npm test           # vitest (runs build:player first)
npm run build      # tsc + vite (runs build:player + build:assets first)
npm run dist       # build + clean + electron-builder
npm run verify     # bundle check + typecheck + tests + production build
```

Keep `npm run typecheck`, `npm test`, and `npm run build` green. Don't hand-edit
`src/renderer/export/livePlayerBundle.ts` or `build/*.bmp` — they're generated.
`mergeSavedState` must keep accepting old saved states (add fields with defaults).

## Committing

```powershell
git add -A
git commit -m "..."
```

See `.gitignore`. `node_modules`, `dist-*`, `release`, `.git`, generated
`livePlayerBundle.ts` and `build/*.bmp` are not committed.

## Code style

TypeScript strict. Small modules. Keep `AsciiEngine` rendering changes matched
in `src/live-wallpaper/player.ts` (standalone player shares shaders/materials).
New `AsciiState` fields: `mergeSavedState` + `cloneAsciiState` + defaults + UI.
New effects: `EffectsState` + `effectsShader` + `mergeSavedState` + `fx()` +
`EFFECT_ITEMS` + `eu` in both engines.
