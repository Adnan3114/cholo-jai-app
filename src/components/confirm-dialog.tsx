import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppThemeColors, useAppTheme } from '@/constants/app-theme';

type ConfirmMessage = string | {
  before: string;
  strong: string;
  after: string;
};

type ConfirmState = {
  title: string;
  message: ConfirmMessage;
  onConfirm: () => void;
  isDestructive: boolean;
};

export function useConfirmDialog() {
  const colors = useAppTheme();
  const styles = createStyles(colors);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!confirmState) {
      return;
    }

    progress.setValue(0);
    Animated.timing(progress, {
      duration: 110,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [confirmState, progress]);

  function animateClose(onDone?: () => void) {
    Animated.timing(progress, {
      duration: 80,
      easing: Easing.in(Easing.quad),
      toValue: 0,
      useNativeDriver: true,
    }).start(() => {
      setConfirmState(null);
      onDone?.();
    });
  }

  function closeConfirmDialog() {
    animateClose();
  }

  function confirmAction(
    title: string,
    message: ConfirmMessage,
    onConfirm: () => void,
    isDestructive = false
  ) {
    setConfirmState({
      title,
      message,
      onConfirm,
      isDestructive,
    });
  }

  function ConfirmDialog() {
    const dialogScale = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.96, 1],
    });
    const dialogTranslateY = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [8, 0],
    });

    return (
      <Modal
        animationType="none"
        transparent
        visible={Boolean(confirmState)}
        onRequestClose={closeConfirmDialog}>
        <View style={styles.modalRoot}>
          <Animated.View style={[styles.backdrop, { opacity: progress }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={closeConfirmDialog} />
          </Animated.View>
          <Animated.View
            style={[
              styles.dialog,
              {
                opacity: progress,
                transform: [{ scale: dialogScale }, { translateY: dialogTranslateY }],
              },
            ]}>
            <Text style={styles.title}>{confirmState?.title}</Text>
            {typeof confirmState?.message === 'string' ? (
              <Text style={styles.message}>{confirmState.message}</Text>
            ) : (
              <Text style={styles.message}>
                {confirmState?.message.before}
                <Text style={styles.strongText}>{confirmState?.message.strong}</Text>
                {confirmState?.message.after}
              </Text>
            )}

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={closeConfirmDialog}
                style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const action = confirmState?.onConfirm;

                  animateClose(action);
                }}
                style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}>
                <Text style={styles.continueText}>Continue</Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return {
    ConfirmDialog,
    confirmAction,
  };
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  modalRoot: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 22,
  },
  backdrop: {
    backgroundColor: colors.overlay,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 18,
    width: '100%',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  message: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
  },
  strongText: {
    color: colors.text,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  cancelText: {
    color: colors.primary,
    fontWeight: '700',
  },
  continueButton: {
    alignItems: 'center',
    backgroundColor: colors.successBg,
    borderRadius: 7,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  continueText: {
    color: colors.success,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
  });
}
