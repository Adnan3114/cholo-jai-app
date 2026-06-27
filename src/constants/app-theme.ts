import { useThemePreference } from '@/context/theme-preference';

export const appThemes = {
  light: {
    background: '#eef5f8',
    surface: '#ffffff',
    surfaceMuted: '#f7fafc',
    surfaceSoft: '#e8f1f7',
    surfaceRaised: '#f8fbfd',
    surfaceBand: '#e6edf2',
    border: '#d7e1ea',
    borderSoft: '#edf2f6',
    inputBorder: '#cbd5df',
    text: '#10283f',
    textMuted: '#516070',
    textLabel: '#24384c',
    placeholder: '#7b8491',
    primary: '#1769aa',
    primaryDisabled: '#9eb8cd',
    primaryText: '#ffffff',
    danger: '#a8071a',
    dangerBg: '#fff1f0',
    dangerBorder: '#ffccc7',
    success: '#17633a',
    successBg: '#f0fff4',
    successBorder: '#b7ebc6',
    shadow: '#123',
    overlay: 'rgba(16, 40, 63, 0.42)',
    previewOverlay: 'rgba(16, 40, 63, 0.76)',
  },
  dark: {
    background: '#071927',
    surface: '#10283f',
    surfaceMuted: '#17344f',
    surfaceSoft: '#1f3c57',
    surfaceRaised: '#132d45',
    surfaceBand: '#0d2235',
    border: '#2d4963',
    borderSoft: '#234058',
    inputBorder: '#3a5872',
    text: '#f7fafc',
    textMuted: '#a9bed0',
    textLabel: '#d8e6f0',
    placeholder: '#8fa9bd',
    primary: '#5bb8ff',
    primaryDisabled: '#486b85',
    primaryText: '#071927',
    danger: '#ffb4ab',
    dangerBg: '#3a171b',
    dangerBorder: '#7d343a',
    success: '#9de8b5',
    successBg: '#12351f',
    successBorder: '#27643d',
    shadow: '#000000',
    overlay: 'rgba(2, 12, 20, 0.62)',
    previewOverlay: 'rgba(2, 12, 20, 0.82)',
  },
} as const;

export type AppThemeColors = (typeof appThemes)[keyof typeof appThemes];

export function useAppTheme() {
  const { colorScheme } = useThemePreference();
  const themeKey = colorScheme === 'dark' ? 'dark' : 'light';

  return appThemes[themeKey];
}
