export type MushafTheme = 'light' | 'sepia' | 'dark';

export const MUSHAF_THEME_STORAGE_KEY = 'qts_mushaf_theme';

export interface MushafThemeStyle {
  label: string;
  containerBg: string;
  textColor: string;
  borderColor: string;
  ayahMarkerColor: string;
}

export const MUSHAF_THEME_STYLES: Record<MushafTheme, MushafThemeStyle> = {
  light: {
    label: 'Light',
    containerBg: '#FFFFFF',
    textColor: '#181715',
    borderColor: '#DCD6C8',
    ayahMarkerColor: '#236B4E',
  },
  sepia: {
    label: 'Sepia',
    containerBg: '#F7EFE0',
    textColor: '#2B2118',
    borderColor: '#DFD2B8',
    ayahMarkerColor: '#B57C24',
  },
  dark: {
    label: 'Dark',
    containerBg: '#161412',
    textColor: '#EDE8DE',
    borderColor: '#2B2824',
    ayahMarkerColor: '#D4A853',
  },
};

export function resolveDefaultMushafTheme(mode?: 'read' | 'recite' | 'memorize'): MushafTheme {
  if (mode === 'read') return 'sepia';
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'sepia';
}

export function loadMushafTheme(mode?: 'read' | 'recite' | 'memorize'): MushafTheme {
  if (typeof window === 'undefined') return resolveDefaultMushafTheme(mode);
  try {
    const raw = window.localStorage.getItem(MUSHAF_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'sepia' || raw === 'dark') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return resolveDefaultMushafTheme(mode);
}

export function saveMushafTheme(theme: MushafTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUSHAF_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}
