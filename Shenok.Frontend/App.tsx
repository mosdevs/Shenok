import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthScreen } from './src/screens/AuthScreen';
import { MainApp } from './src/screens/MainApp';
import { clearSession, lastStorageErrorSnapshot, loadStoredSession, saveSession, subscribeToSession } from './src/api/client';
import type { AuthTokens } from './src/api/types';
import { theme } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Vazirmatn: require('./assets/fonts/Vazirmatn-Regular.ttf'),
    VazirmatnBold: require('./assets/fonts/Vazirmatn-Bold.ttf'),
  });
  const [ready, setReady] = useState(false);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = subscribeToSession((next) => { if (mounted) setTokens(next); });
    loadStoredSession()
      .then((stored) => { if (mounted) setTokens(stored); })
      .catch(() => { if (mounted) setTokens(null); })
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; unsubscribe(); };
  }, []);

  async function authenticated(next: AuthTokens) {
    await saveSession(next);
    if (lastStorageErrorSnapshot()) {
      Alert.alert('ذخیرهٔ ورود انجام نشد', 'ورود فعلی برقرار است، اما پس از بستن برنامه ممکن است لازم باشد دوباره وارد شوید.');
    }
  }

  async function signedOut() {
    await clearSession();
  }

  if (!ready || (!fontsLoaded && !fontError)) {
    return <View style={styles.loading}><ActivityIndicator color={theme.colors.coral} /><Text style={styles.loadingText}>در حال آماده‌سازی شنوک…</Text></View>;
  }

  return <SafeAreaProvider style={styles.canvas}><SafeAreaView edges={['top', 'left', 'right']} style={styles.root}>
    <StatusBar barStyle="dark-content" />
    {tokens?.accessToken
      ? <MainApp onSignedOut={signedOut} />
      : <AuthScreen onAuthenticated={authenticated} />}
  </SafeAreaView></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: theme.colors.tealDeep },
  root: { flex: 1, width: '100%', maxWidth: theme.layout.maxContentWidth, alignSelf: 'center', backgroundColor: theme.colors.background },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background, gap: 12 },
  loadingText: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 14 },
});
