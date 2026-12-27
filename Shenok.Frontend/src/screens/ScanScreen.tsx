import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { api, makeClientId, messageFor } from '../api/client';
import type { ScanResult } from '../api/types';
import { ActionButton, AsyncState, Card, ScreenHeader } from '../components/ui';
import { theme } from '../theme';

type ScanScreenProps = {
  onBack: () => void;
  onOpenPage: (id: string) => void;
  onPlay: (result: ScanResult) => void;
};

export function ScanScreen({ onBack, onOpenPage, onPlay }: ScanScreenProps) {
  const camera = useRef<CameraView>(null);
  const [permissionResponse, requestPermission] = useCameraPermissions();
  const permissionStatus = permissionResponse?.status ?? 'undetermined';
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [captured, setCaptured] = useState(false);

  useEffect(() => {
    if (permissionStatus === 'undetermined') {
      requestPermission();
    }
  }, [permissionStatus, requestPermission]);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => undefined);
  }, []);

  const capture = useCallback(async () => {
    if (busy || result) return;
    const photo = await camera.current?.takePictureAsync({ quality: 0.85 });
    if (!photo) return;
    setCaptured(true);
    scanAsset({ uri: photo.uri, name: 'waveform.jpg', type: 'image/jpeg' });
  }, [busy, result]);

  const scanAsset = useCallback(async (file: { uri: string; name: string; type: string }) => {
    setError(''); setResult(null); setCaptured(false);
    try {
      if (!['image/jpeg', 'image/png'].includes(file.type)) { setError('فقط عکس JPEG یا PNG قابل اسکن است.'); return; }
      setBusy(true);
      const found = await api.scan(makeClientId(), file);
      setResult(found);
    } catch (e) {
      setError(messageFor(e));
      setCaptured(false);
    } finally {
      setBusy(false);
    }
  }, []);

  // Auto-capture once the camera preview is ready, so a waveform correctly
  // framed inside the scan area is scanned without an extra tap. A failed
  // scan is retried manually (capture resets `captured`).
  useEffect(() => {
    if (permissionStatus !== 'granted' || !cameraReady || busy || result || captured) return;
    const timer = setTimeout(() => capture(), 700);
    return () => clearTimeout(timer);
  }, [permissionStatus, cameraReady, busy, result, captured, capture]);

  const pickFromGallery = useCallback(async () => {
    setError(''); setResult(null); setCaptured(false);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) { setError('برای انتخاب عکس از گالрея، اجازه دسترسی به تصاویر لازم است.'); return; }
      setCaptured(true);
      const picker = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false });
      if (picker.canceled || !picker.assets.length) return;
      const asset = picker.assets[0];
      const type = asset.mimeType || (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      if (!['image/jpeg', 'image/png'].includes(type)) { setError('فقط عکس JPEG یا PNG قابل اسکن است.'); return; }
      await scanAsset({ uri: asset.uri, name: asset.fileName || 'waveform.jpg', type });
    } catch (e) { setError(messageFor(e)); }
  }, [scanAsset]);

  const follow = useCallback(async () => {
    if (!result) return;
    try { await api.followPage(result.page.id); Alert.alert('دنبال شد', 'این صفحه به فهرست دنبال‌شده‌ها اضافه شد.'); }
    catch (e) { Alert.alert('امکان دنبال‌کردن نیست', messageFor(e)); }
  }, [result]);

  if (permissionStatus === 'undetermined') {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
      <Card style={styles.permissionCard}>
        <Text style={styles.permissionTitle}>برای اسکن کارت صوتی به دوربین نیاز است</Text>
        <Text style={styles.permissionDetail}>دوربین فعال شود تا الگو μέσα در کادر شناسایی شود.</Text>
        <ActionButton label="اجازه دسترسی به دوربین" onPress={() => requestPermission()} style={{ marginTop: 14 }} />
      </Card>
    </ScrollView>;
  }

  if (permissionStatus === 'denied') {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
      <Card style={styles.permissionCard}>
        <Text style={styles.permissionTitle}>دسترسی به دوربین رد شده است</Text>
        <Text style={styles.permissionDetail}>اسکن با دوربین امکان‌پذیر نیست. اجازه دسترسی را در تنظیمات برنامه فعال کنید یا تصویر را از گالрея انتخاب کنید.</Text>
        <View style={styles.permissionActions}>
          <ActionButton label="باز کردن تنظیمات" onPress={openSettings} style={{ flex: 1 }} />
        </View>
      </Card>
    </ScrollView>;
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
    <Card style={styles.scanPreview}>
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        active={true}
        flash="off"
        onCameraReady={() => setCameraReady(true)}
        onMountError={(event) => setError(event.message)}
      />
      <View style={styles.frameOverlay}>
        <View style={styles.scanCorners}><Text style={styles.scanBars}>▂ ▅ ▃ ▆ ▄ ▇ ▂ ▅ ▃ ▆</Text></View>
        <Text style={styles.scanHint}>الگوی موج صوتی چاپ‌شده را داخل کادر قرار دهید</Text>
      </View>
      {busy ? <View style={[StyleSheet.absoluteFill, styles.processingOverlay]}><ActivityIndicator color={theme.colors.coral} size="large" /><Text style={styles.processingText}>در حال شناسایی موج صوتی…</Text></View> : null}
      {!cameraReady && !busy && !result ? <View style={[StyleSheet.absoluteFill, styles.readyOverlay]}><ActivityIndicator color={theme.colors.coral} /><Text style={styles.processingText}>دوربین در حال راه‌اندازی…</Text></View> : null}
    </Card>
    {error ? <Card style={styles.errorCard}><Text style={styles.errorText}>{error}</Text></Card> : null}
    <View style={styles.buttonRow}>
      <ActionButton label="گرفتن عکس دوباره" onPress={capture} disabled={busy || !cameraReady} variant="secondary" style={{ flex: 1 }} />
      <ActionButton label="انتخاب از گالрея" onPress={pickFromGallery} disabled={busy} variant="secondary" style={{ flex: 1 }} />
    </View>
    <Text style={styles.footerNote}>این الگو QR code نیست؛ تصویر موج صوتی چاپ‌شده را اسکن کنید.</Text>
    <AsyncState loading={false} error={error} empty={!result}>
      <Card style={styles.scanResult}>
        <Text style={styles.eyebrow}>پیدا شد</Text>
        <Text style={styles.rowTitle}>{result!.voice.title}</Text>
        <Text style={styles.rowMeta}>{result!.page.title} · ادامه از {formatTime(result!.resumePositionSeconds)}</Text>
        <View style={styles.inlineActions}>
          <ActionButton label="پخش قسمت" onPress={() => onPlay(result!)} style={{ flex: 1 }} />
          {result!.promptFollow ? <ActionButton label="دنبال کردن»" variant="secondary" onPress={follow} style={{ flex: 1 }} /> : null}
        </View>
        <PressableRegion onPress={() => onOpenPage(result!.page.id)}><Text style={styles.link}>رفتن به صفحه پادکست</Text></PressableRegion>
      </Card>
    </AsyncState>
  </ScrollView>;
}

function PressableRegion({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.pressable}>{children}</Pressable>;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰:۰۰';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = `${total % 60}`.padStart(2, '0');
  return `${mins}:${secs}`;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  permissionCard: { padding: 24, alignItems: 'center', marginTop: 30 },
  permissionTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  permissionDetail: { color: theme.colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 18 },
  permissionActions: { flexDirection: 'row-reverse', gap: 8, width: '100%' },
  eyebrow: { color: theme.colors.coralDeep, fontSize: 11, fontWeight: '800', textAlign: 'right', marginBottom: 5 },
  scanPreview: { height: 360, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', marginTop: 6, overflow: 'hidden' },
  frameOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12 },
  scanCorners: { width: '90%', height: 145, borderWidth: 2, borderColor: theme.colors.coral, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scanBars: { color: theme.colors.white, fontSize: 20, letterSpacing: 1 },
  scanHint: { color: theme.colors.white, fontSize: 13, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'center', borderRadius: 6 },
  processingOverlay: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  processingText: { color: theme.colors.white, fontSize: 13, marginTop: 8, fontWeight: '600' },
  readyOverlay: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  scanResult: { marginVertical: 12 },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
  buttonRow: { flexDirection: 'row-reverse', gap: 9, width: '100%', marginTop: 14 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  link: { color: theme.colors.teal, fontWeight: '800', fontSize: 13, textAlign: 'right', marginTop: 8 },
  pressable: { paddingVertical: 6 },
  errorCard: { padding: 16, alignItems: 'center', marginTop: 10 },
  errorText: { color: theme.colors.error, fontSize: 13, textAlign: 'center', fontWeight: '600' },
  footerNote: { color: theme.colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 18, marginTop: 16 },
});
