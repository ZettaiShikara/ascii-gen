import type { AsciiEngine } from '../engine/AsciiEngine';
import type { AsciiState } from '../state/types';

function escapeInlineScript(text: string): string {
  return text.replace(/<\/script/gi, '<\\/script');
}

/**
 * Generates a self-contained offline HTML live wallpaper file that reproduces
 * the exact current 3D scene, camera framing, ASCII settings, colors, and effects.
 */
export async function buildStandaloneLiveWallpaperHtml(
  engine: AsciiEngine,
  state: AsciiState,
): Promise<string> {
  // Load the ~800 KB generated player + font only when exporting, keeping it out of the main chunk.
  const { LIVE_WALLPAPER_FONT_BASE64, LIVE_WALLPAPER_PLAYER_JS } = await import('./livePlayerBundle');

  const cameraSnap = engine.getCameraSnapshot();
  const rot = engine.getSubjectRotation();
  const snapshot = engine.getSourceSnapshot();

  const payload = {
    state,
    cameraPosition: cameraSnap.position,
    cameraTarget: cameraSnap.target,
    subjectRotation: [rot.x, rot.y, rot.z],
    animation: engine.getAnimationPlaybackSnapshot(),
    snapshot,
  };

  const payloadJson = escapeInlineScript(JSON.stringify(payload));
  const playerJs = escapeInlineScript(LIVE_WALLPAPER_PLAYER_JS);
  const bg = state.transparentBg ? 'transparent' : state.backgroundColor;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ASCII Gen — Live Wallpaper</title>
  <style>
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 500;
      font-display: swap;
      src: url('data:font/woff2;base64,${LIVE_WALLPAPER_FONT_BASE64}') format('woff2');
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${bg};
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <script>window.__ASCII_GEN_PAYLOAD__ = ${payloadJson};</script>
  <script>${playerJs}</script>
</body>
</html>
`;
}
