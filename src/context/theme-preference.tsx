import { createContext, PropsWithChildren, useContext, useMemo, useState } from 'react';
import { Appearance, ColorSchemeName, useColorScheme } from 'react-native';

type ThemePreferenceContextValue = {
  colorScheme: NonNullable<ColorSchemeName>;
  isDarkTheme: boolean;
  setDarkTheme: (isDarkTheme: boolean) => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

export function ThemePreferenceProvider({ children }: PropsWithChildren) {
  const systemColorScheme = useColorScheme();
  const [preferredColorScheme, setPreferredColorScheme] = useState<NonNullable<ColorSchemeName>>(
    systemColorScheme === 'dark' ? 'dark' : 'light'
  );

  const value = useMemo(
    () => ({
      colorScheme: preferredColorScheme,
      isDarkTheme: preferredColorScheme === 'dark',
      setDarkTheme: (isDarkTheme: boolean) => {
        const nextColorScheme = isDarkTheme ? 'dark' : 'light';

        Appearance.setColorScheme(nextColorScheme);
        setPreferredColorScheme(nextColorScheme);
      },
    }),
    [preferredColorScheme]
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference() {
  const value = useContext(ThemePreferenceContext);

  if (!value) {
    throw new Error('useThemePreference must be used within ThemePreferenceProvider');
  }

  return value;
}
