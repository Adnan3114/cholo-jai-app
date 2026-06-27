import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { useAppTheme } from '@/constants/app-theme';
import { SessionDrawer } from '@/components/session-drawer';
import { SessionProvider } from '@/context/session';
import { ThemePreferenceProvider, useThemePreference } from '@/context/theme-preference';

export default function TabLayout() {
  return (
    <ThemePreferenceProvider>
      <AppLayout />
    </ThemePreferenceProvider>
  );
}

function AppLayout() {
  const { colorScheme } = useThemePreference();
  const colors = useAppTheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <StatusBar
          barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background}
          translucent={false}
        />
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="home" />
          <Stack.Screen name="vehicles" />
          <Stack.Screen name="vehicle-entry" />
        </Stack>
        <SessionDrawer />
      </SessionProvider>
    </ThemeProvider>
  );
}
