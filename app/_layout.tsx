import type { Session } from '@supabase/supabase-js';
import { DarkTheme, DefaultTheme, type Href, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import '@/lib/reanimated-setup';

import '@/lib/web-polyfills';

import { BiometricLock } from '@/components/biometric-lock';
import { NotificationToast } from '@/components/notification-toast';
import { WebFrame } from '@/components/web-frame';
import { FollowProvider } from '@/contexts/follow-context';
import { RepostProvider } from '@/contexts/repost-context';
import { SavedProvider } from '@/contexts/saved-context';
import { ThemeProvider as AppThemeProvider, useTheme } from '@/contexts/theme-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useNotificationListener } from '@/hooks/use-notification-listener';
import { setLoginLanding, takePostLoginRedirect } from '@/lib/post-login-redirect';
import { supabase } from '@/lib/supabase';
import { signOut, syncProfileFromMetadata } from '@/services/auth';
import { isBiometricAvailable } from '@/services/biometrics';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutContent() {
  const colorScheme = useColorScheme();
  const { palette } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [isSessionLoaded, setIsSessionLoaded] = useState(false);
  const [needsBiometricUnlock, setNeedsBiometricUnlock] = useState(false);
  // Website: set when someone logs in during this visit (not when a saved session is restored).
  const justLoggedInRef = useRef(false);
  const hadSessionRef = useRef(false);

  useEffect(() => {
    // A session restored on cold start belongs to a returning user -> gate it behind
    // biometrics if the device supports it. A session created via onAuthStateChange
    // (fresh login/logout during this run) already proved identity, so it's not gated.
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) hadSessionRef.current = true;
      setSession(data.session);
      setIsSessionLoaded(true);
      syncProfileFromMetadata(data.session);

      if (data.session && (await isBiometricAvailable())) {
        setNeedsBiometricUnlock(true);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (Platform.OS === 'web' && event === 'SIGNED_IN' && newSession && !hadSessionRef.current) {
        justLoggedInRef.current = true;
        setLoginLanding(true);
      }
      if (!newSession) setLoginLanding(false);
      hadSessionRef.current = !!newSession;
      setSession(newSession);
      syncProfileFromMetadata(newSession);
      setNeedsBiometricUnlock(false);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  useNotificationListener(session?.user?.id ?? null);

  // Website, right after logging in: back to the event they wanted to apply to, or else to
  // their profile. Neither is ever set on iOS/Android, so this does nothing there.
  useEffect(() => {
    if (!session) return;
    const redirect = takePostLoginRedirect();
    const loggedInNow = justLoggedInRef.current;
    justLoggedInRef.current = false;
    if (redirect) router.replace(redirect as Href);
    else if (loggedInNow) router.replace('/profile');
  }, [session]);

  if (!isSessionLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: palette.gradient[0] }}>
        <ActivityIndicator size="large" color={palette.text} />
      </View>
    );
  }

  if (needsBiometricUnlock) {
    return (
      <BiometricLock
        onUnlock={() => setNeedsBiometricUnlock(false)}
        onUsePassword={() => {
          setNeedsBiometricUnlock(false);
          signOut();
        }}
      />
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SavedProvider>
        <RepostProvider>
          <FollowProvider>
            <WebFrame signedIn={!!session}>
            <Stack>
              <Stack.Protected guard={!!session}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="event" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="user" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="chat" options={{ headerShown: false }} />
                <Stack.Screen name="watch" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
              </Stack.Protected>
              <Stack.Protected guard={!session}>
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              </Stack.Protected>
              {/* Public website pages, open with or without login. Web only: the mobile app never shows them. */}
              <Stack.Protected guard={Platform.OS === 'web'}>
                <Stack.Screen name="explore" options={{ headerShown: false }} />
                <Stack.Screen name="email-confirmed" options={{ headerShown: false, title: 'Email confirmed' }} />
              </Stack.Protected>
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            </WebFrame>
            {session ? <NotificationToast /> : null}
            <StatusBar style="auto" />
          </FollowProvider>
        </RepostProvider>
      </SavedProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <RootLayoutContent />
    </AppThemeProvider>
  );
}
