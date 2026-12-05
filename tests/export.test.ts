import { describe, expect, it } from 'vitest';
import { LIVE_WALLPAPER_FONT_BASE64, LIVE_WALLPAPER_PLAYER_JS } from '../src/renderer/export/livePlayerBundle';
import { DEFAULT_ASCII_STATE, WALLPAPER_PRESETS } from '../src/renderer/state/types';

describe('Wallpaper presets & live wallpaper bundle', () => {
  it('includes all expected resolution presets', () => {
    const ids = WALLPAPER_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      '1920x1080',
      '2560x1440',
      '3840x2160',
      '2560x1080',
      '3440x1440',
      '1080x1920',
      'custom',
    ]);
    expect(DEFAULT_ASCII_STATE.wallpaper.width).toBe(1920);
    expect(DEFAULT_ASCII_STATE.wallpaper.height).toBe(1080);
  });

  it('builds a non-empty offline live wallpaper player bundle and embedded font', () => {
    expect(LIVE_WALLPAPER_FONT_BASE64.length).toBeGreaterThan(1000);
    expect(LIVE_WALLPAPER_PLAYER_JS.length).toBeGreaterThan(10000);
  });
});
