import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { AppThemeColors, useAppTheme } from '@/constants/app-theme';
import { useSession } from '@/context/session';

export default function LoginScreen() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const { signIn } = useSession();

  const canSignIn = loginId.trim().length > 0 && password.length > 0 && !isSigningIn;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
    const hideSubscription = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  async function handleSignIn() {
    if (!canSignIn) {
      return;
    }

    setErrorMessage('');
    setIsSigningIn(true);

    try {
      const result = await signIn(loginId.trim(), password);

      if (!result.success) {
        setErrorMessage(result.message || 'Invalid username or password.');
        return;
      }

      router.replace('/home');
    } catch {
      setErrorMessage('Could not connect to the login server.');
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAwareScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isKeyboardOpen && styles.scrollContentKeyboard,
        ]}>
        <View style={[styles.brandArea, isKeyboardOpen && styles.brandAreaKeyboard]}>
          <Image source={require('@/assets/images/app_icon.png')} style={styles.logo} />
          <Text style={styles.brandName}>Cholo Jai</Text>
          {!isKeyboardOpen ? (
            <Text style={styles.brandSubtext}>Sign in with your username, email, or phone number.</Text>
          ) : null}
        </View>

        <View style={styles.formPanel}>
          <Text style={styles.title}>Sign In</Text>

          {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

          <View style={styles.fieldGroup}>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setLoginId}
              placeholder="Enter username, email, or phone"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              textContentType="username"
              value={loginId}
            />
          </View>

          <View style={styles.fieldGroup}>
            <TextInput
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={colors.placeholder}
              secureTextEntry
              style={styles.input}
              textContentType="password"
              value={password}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!canSignIn}
            onPress={handleSignIn}
            style={({ pressed }) => [
              styles.primaryButton,
              !canSignIn && styles.disabledButton,
              pressed && canSignIn && styles.pressed,
            ]}>
            <Text style={styles.primaryButtonText}>{isSigningIn ? 'Signing In...' : 'Sign In'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/signup')}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>New Account Request</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    paddingBottom: 36,
  },
  scrollContentKeyboard: {
    justifyContent: 'flex-end',
    paddingBottom: 12,
  },
  brandArea: {
    alignItems: 'center',
    marginBottom: 28,
  },
  brandAreaKeyboard: {
    marginBottom: 12,
  },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 18,
    marginBottom: 14,
  },
  brandName: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '700',
  },
  brandSubtext: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    maxWidth: 310,
    textAlign: 'center',
  },
  formPanel: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 22,
    width: '100%',
    maxWidth: 420,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 5,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 18,
  },
  errorText: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    color: colors.textLabel,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 7,
  },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.inputBorder,
    borderRadius: 7,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 7,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 50,
  },
  disabledButton: {
    backgroundColor: colors.primaryDisabled,
  },
  primaryButtonText: {
    color: colors.primaryText,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 50,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
  });
}
