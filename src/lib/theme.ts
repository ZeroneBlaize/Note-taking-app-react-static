import type { ThemeMode } from '../types';

export type PaletteId = 'indigo' | 'slate' | 'forest' | 'ocean' | 'amber' | 'rose';

export interface PaletteOption {
  id: PaletteId;
  label: string;
  swatch: string;
}

export const PALETTES: readonly PaletteOption[] = [
  { id: 'slate', label: 'Slate', swatch: '#27272a' },
  { id: 'indigo', label: 'Indigo', swatch: '#3f38c2' },
  { id: 'forest', label: 'Forest', swatch: '#1f6f4a' },
  { id: 'ocean', label: 'Ocean', swatch: '#0c6b94' },
  { id: 'amber', label: 'Amber', swatch: '#a15c07' },
  { id: 'rose', label: 'Rose', swatch: '#b4234a' },
];

export const THEME_KEY = 'folio.theme.v1';
export const PALETTE_KEY = 'folio.palette.v1';

export function isPaletteId(val: unknown): val is PaletteId {
  return PALETTES.some((p) => p.id === val);
}

export function loadPalette(): PaletteId {
  try {
    const val = window.localStorage.getItem(PALETTE_KEY);
    return isPaletteId(val) ? val : 'slate';
  } catch {
    return 'slate';
  }
}

export function saveAndApplyPalette(palette: PaletteId): void {
  try {
    window.localStorage.setItem(PALETTE_KEY, palette);
  } catch {
    // Non-fatal
  }
  document.documentElement.setAttribute('data-palette', palette);
}

export function loadTheme(): ThemeMode {
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    return val === 'light' || val === 'dark' || val === 'system' ? val : 'system';
  } catch {
    return 'system';
  }
}

export function saveAndApplyTheme(theme: ThemeMode): void {
  try {
    if (theme === 'system') window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Non-fatal
  }
  const root = document.documentElement;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (theme === 'system') {
    root.removeAttribute('data-theme');
    if (meta) meta.content = 'light dark';
  } else {
    root.setAttribute('data-theme', theme);
    if (meta) meta.content = theme;
  }
}
