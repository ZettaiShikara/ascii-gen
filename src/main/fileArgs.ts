const SUPPORTED_MODEL_EXT_RE = /\.(obj|glb|gltf|stl)$/i;

/**
 * Extracts a supported 3D model file path (.obj, .glb, .gltf, .stl) from Electron argv.
 */
export function extractModelPathFromArgv(argv: readonly string[]): string | null {
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg || arg.startsWith('-')) continue;
    if (SUPPORTED_MODEL_EXT_RE.test(arg)) {
      return arg;
    }
  }
  return null;
}
