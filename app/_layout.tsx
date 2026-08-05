import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Slot, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';

import { AppThemeProvider, useAppTheme } from '@/hooks/use-app-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { auth, firestore } from '@/firebase';
import { registerPushTokenForUser } from '@/services/push';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageProvider, useLanguage } from '@/hooks/use-language';
import { LanguageToggle } from '@/components/language-toggle';

export const unstable_settings = {
  anchor: '(tabs)',
};

const toastStyles = {
  success: {
    accent: '#22C55E',
    icon: 'checkmark-circle-outline',
    glow: '#14532D',
  },
  error: {
    accent: '#F87171',
    icon: 'alert-circle-outline',
    glow: '#7F1D1D',
  },
  info: {
    accent: '#60A5FA',
    icon: 'chatbubble-ellipses-outline',
    glow: '#1E3A8A',
  },
} as const;

const toastConfig = {
  success: (props: any) => <AppToast {...props} variant="success" />,
  error: (props: any) => <AppToast {...props} variant="error" />,
  info: (props: any) => <AppToast {...props} variant="info" />,
};

function AppToast({
  text1,
  text2,
  variant,
}: {
  text1?: string;
  text2?: string;
  variant: keyof typeof toastStyles;
}) {
  const style = toastStyles[variant];
  const styles = useThemedStyles(baseStyles);

  return (
    <View style={[styles.toastShell, { borderColor: style.accent }]}>
      <View style={[styles.toastIconWrap, { backgroundColor: style.glow }]}>
        <Ionicons name={style.icon as any} size={22} color={style.accent} />
      </View>
      <View style={styles.toastTextWrap}>
        {!!text1 && <Text style={styles.toastTitle}>{text1}</Text>}
        {!!text2 && (
          <Text style={styles.toastBody} numberOfLines={2}>
            {text2}
          </Text>
        )}
      </View>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <LanguageProvider>
        <RootLayoutContent />
      </LanguageProvider>
    </AppThemeProvider>
  );
}

function RootLayoutContent() {
  const colorScheme = useColorScheme();
  const { colors } = useAppTheme();
  const { t } = useLanguage();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<typeof auth.currentUser | null>(null);
  const initializedRef = useRef(false);
  const prevUnreadRef = useRef<Record<string, number>>({});
  const prevMessageAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user ?? null);
      initializedRef.current = false;
      prevUnreadRef.current = {};
      prevMessageAtRef.current = {};
      if (!user) return;
      registerPushTokenForUser(user.uid).catch(() => null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!currentUser?.uid) return;
    const uid = currentUser.uid;
    const q = query(collection(firestore, 'chats'), where('members', 'array-contains', uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const nextUnread: Record<string, number> = { ...prevUnreadRef.current };
        const nextMessageAt: Record<string, number> = { ...prevMessageAtRef.current };

        snap.docs.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const chatId = docSnap.id;
          const unreadRaw = data?.unreadCount?.[uid];
          const unread = typeof unreadRaw === 'number' ? unreadRaw : null;
          const lastRead = data?.lastReadAt?.[uid]?.toMillis?.() ?? 0;
          const lastMessageAt = data?.lastMessageAt?.toMillis?.() ?? 0;
          const prevUnread = prevUnreadRef.current[chatId] ?? 0;
          const prevMessageAt = prevMessageAtRef.current[chatId] ?? 0;

          const hasNewByCount = unread !== null ? unread > prevUnread : false;
          const hasNewByTime = lastMessageAt > lastRead && lastMessageAt > prevMessageAt;

          if (initializedRef.current && (hasNewByCount || hasNewByTime)) {
            Toast.show({
              type: 'info',
              text1: t('New message'),
              text2: data?.lastMessage || t('You have a new message'),
              position: 'top',
              visibilityTime: 2500,
              onPress: () => router.push(`/chat/${chatId}`),
            });
          }

          if (unread !== null) nextUnread[chatId] = unread;
          nextMessageAt[chatId] = lastMessageAt;
        });

        prevUnreadRef.current = nextUnread;
        prevMessageAtRef.current = nextMessageAt;
        if (!initializedRef.current) initializedRef.current = true;
      },
      () => {
        // Ignore chat permission errors at the global layout level to avoid crashing the app.
      }
    );

    return () => unsub();
  }, [currentUser?.uid, router, t]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { chatId?: string };
      if (data?.chatId) {
        router.push(`/chat/${data.chatId}`);
      }
    });
    return () => sub.remove();
  }, [router]);

  return (
    <ThemeProvider
      value={{
        ...(colorScheme === 'dark' ? DarkTheme : DefaultTheme),
        colors: {
          ...(colorScheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
          primary: colors.accent,
        },
      }}
    >
      <Slot />
      <ThemeToggle />
      <LanguageToggle />
      <Toast config={toastConfig} topOffset={52} />
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

const baseStyles = StyleSheet.create({
  toastShell: {
    width: '90%',
    minHeight: 68,
    backgroundColor: '#080D1C',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  toastIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toastTextWrap: {
    flex: 1,
  },
  toastTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '900',
  },
  toastBody: {
    color: '#AAB7D4',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
});
