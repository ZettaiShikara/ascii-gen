import { UI_SURFACE_THEMES, type UiThemeState } from '../state/types';

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return `rgba(57, 255, 158, ${alpha})`;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return `rgba(57, 255, 158, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Applies the selected UI accent color and surface palette to root CSS custom properties.
 */
export function applyUiTheme(ui: UiThemeState): void {
  const root = document.documentElement;
  const surface =
    UI_SURFACE_THEMES.find((s) => s.id === ui.surface) ?? UI_SURFACE_THEMES[0];

  root.style.setProperty('--accent', ui.accentColor);
  root.style.setProperty('--accent-dim', hexToRgba(ui.accentColor, 0.15));
  root.style.setProperty('--accent-border', hexToRgba(ui.accentColor, 0.48));
  root.style.setProperty('--accent-soft', hexToRgba(ui.accentColor, 0.32));

  root.style.setProperty('--bg-app', surface.bgApp);
  root.style.setProperty('--bg-panel', surface.bgPanel);
  root.style.setProperty('--bg-elevated', surface.bgElevated);
  root.style.setProperty('--bg-input', surface.bgInput);
  root.style.setProperty('--border', surface.border);
}
