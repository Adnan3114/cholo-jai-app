import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/keyboard-aware-scroll-view';
import { AppThemeColors, useAppTheme } from '@/constants/app-theme';
import { API_BASE_URL } from '@/constants/api';

export default function SignUpScreen() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nid, setNid] = useState('');
  const [message, setMessage] = useState('');
  const [isErrorMessage, setIsErrorMessage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSignUp = username.trim().length > 0 && email.trim().length > 0 && !isSubmitting;

  async function handleSignUp() {
    if (!canSignUp) {
      return;
    }

    setMessage('');
    setIsErrorMessage(false);
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          nid: nid.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setIsErrorMessage(true);
        setMessage(data.message || 'Could not send account request.');
        return;
      }

      setMessage('New account request sent successfully.');
      setUsername('');
      setEmail('');
      setPhone('');
      setNid('');
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);

      setIsErrorMessage(true);
      setMessage(`Could not connect to the signup server (${API_BASE_URL}). ${details}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAwareScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>New Account Request</Text>
          <Text style={styles.subtitle}>Name and email are required. Phone and NID can be added now or later.</Text>
        </View>

        <View style={styles.formPanel}>
          {message ? (
            <Text style={[styles.messageText, isErrorMessage ? styles.errorText : styles.successText]}>
              {message}
            </Text>
          ) : null}

          <View style={styles.fieldGroup}>
            <TextInput
              autoCapitalize="words"
              onChangeText={setUsername}
              placeholder="User name *"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              textContentType="name"
              value={username}
            />
          </View>

          <View style={styles.fieldGroup}>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="Email address *"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              textContentType="emailAddress"
              value={email}
            />
          </View>

          <View style={styles.fieldGroup}>
            <TextInput
              keyboardType="phone-pad"
              onChangeText={setPhone}
              placeholder="Enter phone number"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              textContentType="telephoneNumber"
              value={phone}
            />
          </View>

          <View style={styles.fieldGroup}>
            <TextInput
              keyboardType="number-pad"
              onChangeText={setNid}
              placeholder="Enter NID"
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              value={nid}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!canSignUp}
            onPress={handleSignUp}
            style={({ pressed }) => [
              styles.primaryButton,
              !canSignUp && styles.disabledButton,
              pressed && canSignUp && styles.pressed,
            ]}>
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? 'Sending Request...' : 'New Account Request'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>Back to Sign In</Text>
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
  header: {
    alignSelf: 'center',
    marginBottom: 24,
    maxWidth: 420,
    width: '100%',
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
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
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    color: colors.textLabel,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 7,
  },
  required: {
    color: colors.danger,
  },
  messageText: {
    borderRadius: 7,
    borderWidth: 1,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    color: colors.danger,
  },
  successText: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
    color: colors.success,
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
