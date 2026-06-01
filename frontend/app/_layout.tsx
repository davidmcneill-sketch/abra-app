import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, View, StyleSheet, Text } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import {
  useFonts,
  Lora_400Regular,
  Lora_400Regular_Italic,
  Lora_500Medium,
  Lora_600SemiBold,
  Lora_700Bold,
} from '@expo-google-fonts/lora';
import { PostHogProvider } from 'posthog-react-native';
import { AppProvider } from '../src/store/AppContext';
import { colors, fonts } from '../src/theme';
import { posthog } from '../src/analytics';
import {
  configureNotificationChannel,
  requestPermissionsIfNeeded,
  scheduleOrCancelDailyNotification,
} from '../src/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Ensure foreground notifications are shown as banners (not silently dropped).
// expo-notifications SDK 52+ uses shouldShowBanner/shouldShowList.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    Lora_400Regular,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_600SemiBold,
    Lora_700Bold,
  });
  const [hidden, setHidden] = useState(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  // ── Analytics: app_opened ──────────────────────────────────────────────────
  useEffect(() => {
    posthog.capture('app_opened');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Splash screen ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
      setHidden(true);
    }
  }, [fontsLoaded, fontError]);

  // ── Notification setup (runs once after fonts/splash are done) ─────────────
  useEffect(() => {
    if (!hidden) return;
    (async () => {
      // Android needs a channel before any notification is scheduled.
      await configureNotificationChannel();
      // Show the OS permission dialog exactly once (first launch).
      await requestPermissionsIfNeeded();
      // Schedule the first 7 AM notification with current review count + streak.
      await scheduleOrCancelDailyNotification();

      // If the app was cold-launched by tapping a notification, route to Review.
      const lastResponse = await Notifications.getLastNotificationResponseAsync();
      if (lastResponse) {
        router.push('/(tabs)/review');
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);

  // ── Reschedule when app is backgrounded ────────────────────────────────────
  // Cancels the stale notification and schedules a fresh one at the next 7 AM
  // with an updated review count and streak, so the copy is always accurate.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const prev = appState.current;
      appState.current = nextState;
      // Fire when transitioning TO background / inactive from an active state.
      if (
        (prev === 'active') &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        scheduleOrCancelDailyNotification();
      }
    });
    return () => sub.remove();
  }, []);

  // ── Navigate to Review tab when user taps a notification (warm launch) ─────
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      router.push('/(tabs)/review');
    });
    return () => sub.remove();
  // router is stable across renders in expo-router
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (!hidden) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashTitle}>Abra</Text>
      </View>
    );
  }

  return (
    <PostHogProvider client={posthog} autocapture={false}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <AppProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
                animation: 'fade',
              }}
            />
          </AppProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </PostHogProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashTitle: {
    fontFamily: fonts.bold,
    fontSize: 48,
    color: colors.terracotta,
    letterSpacing: 2,
  },
});
