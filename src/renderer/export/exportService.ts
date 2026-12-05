import type { SaveFileFilter } from '../env';

export async function saveWithDialog(
  defaultName: string,
  filters: SaveFileFilter[],
  data: Uint8Array | string,
): Promise<{ canceled: boolean; filePath?: string }> {
  if (window.asciiGen?.saveFile) {
    return window.asciiGen.saveFile({ defaultName, filters, data });
  }

  // Fallback for plain browser preview
  const blob =
    typeof data === 'string'
      ? new Blob([data], { type: 'text/plain;charset=utf-8' })
      : new Blob([data.slice().buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return { canceled: false, filePath: defaultName };
}

export async function copyToClipboard(text: string): Promise<void> {
  if (window.asciiGen?.copyText) {
    await window.asciiGen.copyText(text);
    return;
  }
  await navigator.clipboard.writeText(text);
}

export async function applyDesktopWallpaper(pngBytes: Uint8Array): Promise<string> {
  if (!window.asciiGen?.setWallpaper) {
    throw new Error('Setting Windows desktop wallpaper requires the Electron desktop app.');
  }
  return window.asciiGen.setWallpaper(pngBytes);
}
