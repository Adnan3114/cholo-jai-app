import { SymbolView } from 'expo-symbols';
import { Image, Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';

import { API_BASE_URL } from '@/constants/api';
import { useSession } from '@/context/session';
import { useThemePreference } from '@/context/theme-preference';

export function SessionDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const { sessionToken, signOut, user } = useSession();
  const { isDarkTheme, setDarkTheme } = useThemePreference();

  if (!sessionToken || !user) {
    return null;
  }

  const imageSource = user.hasImage && !imageFailed
    ? {
        uri: `${API_BASE_URL}/api/me/image?sessionToken=${encodeURIComponent(sessionToken)}`,
      }
    : undefined;

  async function handleSignOut() {
    setIsOpen(false);
    await signOut();
    router.replace('/');
  }

  return (
    <>
      <Pressable
        accessibilityLabel="Open menu"
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}>
        <SymbolView
          name={{ ios: 'line.3.horizontal', android: 'menu', web: 'menu' }}
          size={24}
          tintColor="#1769aa"
          weight="bold"
        />
      </Pressable>

      <Modal animationType="slide" transparent visible={isOpen} onRequestClose={() => setIsOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setIsOpen(false)} />

          <View style={[styles.drawer, isDarkTheme && styles.drawerDark]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsOpen(false)}
              style={({ pressed }) => [
                styles.closeButton,
                isDarkTheme && styles.closeButtonDark,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.closeButtonText, isDarkTheme && styles.closeButtonTextDark]}>Close</Text>
            </Pressable>

            <View style={[styles.profileArea, isDarkTheme && styles.profileAreaDark]}>
              {imageSource ? (
                <Image source={imageSource} style={styles.profileImage} onError={() => setImageFailed(true)} />
              ) : (
                <View style={styles.profileImageFallback}>
                  <Text style={styles.profileImageFallbackText}>{user.userName.slice(0, 1).toUpperCase()}</Text>
                </View>
              )}

              <Text style={[styles.userName, isDarkTheme && styles.userNameDark]}>{user.userName}</Text>
            </View>

            <View style={styles.infoList}>
              <InfoRow isDarkTheme={isDarkTheme} label="Mobile" value={user.mobileNo || '-'} />
              <InfoRow isDarkTheme={isDarkTheme} label="Email" value={user.email || '-'} />

              <View style={[styles.themeRow, isDarkTheme && styles.infoRowDark]}>
                <View>
                  <Text style={[styles.themeLabel, isDarkTheme && styles.infoLabelDark]}>Dark Theme</Text>
                  <Text style={[styles.themeValue, isDarkTheme && styles.infoValueDark]}>
                    {isDarkTheme ? 'On' : 'Off'}
                  </Text>
                </View>
                <Switch
                  onValueChange={setDarkTheme}
                  thumbColor="#ffffff"
                  trackColor={{ false: '#cbd5df', true: '#1769aa' }}
                  value={isDarkTheme}
                />
              </View>
            </View>

            <View style={[styles.drawerFooter, isDarkTheme && styles.drawerFooterDark]}>
              <Pressable
                accessibilityRole="button"
                onPress={handleSignOut}
                style={({ pressed }) => [
                  styles.signOutButton,
                  isDarkTheme && styles.signOutButtonDark,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.signOutButtonText, isDarkTheme && styles.signOutButtonTextDark]}>
                  Sign Out
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function InfoRow({
  isDarkTheme,
  label,
  value,
}: {
  isDarkTheme: boolean;
  label: string;
  value: string;
}) {
  return (
    <View style={[styles.infoRow, isDarkTheme && styles.infoRowDark]}>
      <Text style={[styles.infoLabel, isDarkTheme && styles.infoLabelDark]}>{label}</Text>
      <Text style={[styles.infoValue, isDarkTheme && styles.infoValueDark]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  menuButton: {
    alignItems: 'center',
    backgroundColor: '#e8f1f7',
    borderRadius: 7,
    elevation: 6,
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    bottom: 24,
    right: 18,
    shadowColor: '#123',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    width: 44,
    zIndex: 20,
  },
  modalRoot: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: 'rgba(16, 40, 63, 0.35)',
    flex: 1,
  },
  drawer: {
    backgroundColor: '#ffffff',
    flex: 1,
    maxWidth: 360,
    paddingHorizontal: 22,
    paddingTop: 54,
    width: '82%',
  },
  drawerDark: {
    backgroundColor: '#10283f',
  },
  closeButton: {
    alignSelf: 'flex-end',
    backgroundColor: '#e8f1f7',
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  closeButtonDark: {
    backgroundColor: '#1f3c57',
  },
  closeButtonText: {
    color: '#1769aa',
    fontWeight: '700',
  },
  closeButtonTextDark: {
    color: '#d8ecfb',
  },
  profileArea: {
    alignItems: 'center',
    borderBottomColor: '#d7e1ea',
    borderBottomWidth: 1,
    paddingBottom: 24,
    paddingTop: 14,
  },
  profileAreaDark: {
    borderBottomColor: '#2d4963',
  },
  profileImage: {
    backgroundColor: '#e8f1f7',
    borderRadius: 52,
    height: 104,
    marginBottom: 14,
    width: 104,
  },
  profileImageFallback: {
    alignItems: 'center',
    backgroundColor: '#1769aa',
    borderRadius: 52,
    height: 104,
    justifyContent: 'center',
    marginBottom: 14,
    width: 104,
  },
  profileImageFallbackText: {
    color: '#ffffff',
    fontSize: 42,
    fontWeight: '700',
  },
  userName: {
    color: '#10283f',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  userNameDark: {
    color: '#f7fafc',
  },
  infoList: {
    flex: 1,
    paddingTop: 22,
  },
  infoRow: {
    borderBottomColor: '#edf2f6',
    borderBottomWidth: 1,
    paddingVertical: 14,
  },
  infoRowDark: {
    borderBottomColor: '#2d4963',
  },
  infoLabel: {
    color: '#516070',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  infoLabelDark: {
    color: '#a9bed0',
  },
  infoValue: {
    color: '#10283f',
    fontSize: 16,
    fontWeight: '600',
  },
  infoValueDark: {
    color: '#f7fafc',
  },
  themeRow: {
    alignItems: 'center',
    borderBottomColor: '#edf2f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  themeLabel: {
    color: '#516070',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  themeValue: {
    color: '#10283f',
    fontSize: 16,
    fontWeight: '600',
  },
  drawerFooter: {
    borderTopColor: '#d7e1ea',
    borderTopWidth: 1,
    paddingBottom: 26,
    paddingTop: 18,
  },
  drawerFooterDark: {
    borderTopColor: '#2d4963',
  },
  signOutButton: {
    alignItems: 'center',
    backgroundColor: '#e8f1f7',
    borderRadius: 7,
    justifyContent: 'center',
    minHeight: 50,
    width: '100%',
  },
  signOutButtonDark: {
    backgroundColor: '#1f3c57',
  },
  signOutButtonText: {
    color: '#1769aa',
    fontSize: 16,
    fontWeight: '700',
  },
  signOutButtonTextDark: {
    color: '#d8ecfb',
  },
  pressed: {
    opacity: 0.78,
  },
});
