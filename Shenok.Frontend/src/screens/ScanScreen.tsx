import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { api, makeClientId, messageFor } from '../api/client';
import type { ScanResult } from '../api/types';
import { ActionButton, Card, ScreenHeader } from '../components/ui';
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
  const operation = useRef(false);
  const lastScan = useRef<{ file: { uri: string; name: string; type: string }; id: string } | null>(null);

  useEffect(() => {
    if (permissionStatus === 'undetermined') {
      requestPermission().catch((e) => setError(messageFor(e)));
    }
  }, [permissionStatus, requestPermission]);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch((e) => setError(messageFor(e)));
  }, []);

  const scanAsset = useCallback(async (file: { uri: string; name: string; type: string; size?: number }, id = makeClientId()) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('فقط عکس JPEG یا PNG قابل اسکن است.');
    if (file.size !== undefined && file.size > 8 * 1024 * 1024) throw new Error('حجم عکس باید حداکثر ۸ مگابایت باشد.');
    lastScan.current = { file, id };
    setResult(await api.scan(id, file));
  }, []);

  const capture = useCallback(async () => {
    if (operation.current || !cameraReady) return;
    operation.current = true;
    setCaptured(true); setBusy(true); setError(''); setResult(null);
    lastScan.current = null;
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.85 });
      if (!photo) throw new Error('عکس دریافت نشد. دوباره تلاش کنید.');
      await scanAsset({ uri: photo.uri, name: 'waveform.jpg', type: 'image/jpeg' });
    } catch (e) { setError(messageFor(e)); }
    finally { operation.current = false; setBusy(false); }
  }, [cameraReady, scanAsset]);

  // A new camera session captures once. Errors and gallery cancellation keep
  // auto-capture stopped until the user explicitly starts another operation.
  useEffect(() => {
    if (permissionStatus !== 'granted' || !cameraReady || busy || result || captured) return;
    const timer = setTimeout(() => { void capture(); }, 700);
    return () => clearTimeout(timer);
  }, [permissionStatus, cameraReady, busy, result, captured, capture]);

  const pickFromGallery = useCallback(async () => {
    if (operation.current) return;
    operation.current = true;
    setCaptured(true); setBusy(true); setError(''); setResult(null);
    lastScan.current = null;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new Error('برای انتخاب عکس از گالری، اجازه دسترسی به تصاویر لازم است.');
      const picker = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false });
      if (picker.canceled || !picker.assets.length) return;
      const asset = picker.assets[0];
      const type = asset.mimeType || (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      await scanAsset({ uri: asset.uri, name: asset.fileName || 'waveform.jpg', type, size: asset.fileSize });
    } catch (e) { setError(messageFor(e)); }
    finally { operation.current = false; setBusy(false); }
  }, [scanAsset]);

  const retryScan = useCallback(async () => {
    if (operation.current || !lastScan.current) return;
    operation.current = true;
    setBusy(true); setError('');
    try { await scanAsset(lastScan.current.file, lastScan.current.id); }
    catch (e) { setError(messageFor(e)); }
    finally { operation.current = false; setBusy(false); }
  }, [scanAsset]);

  const follow = useCallback(async () => {
    if (!result) return;
    try { await api.followPage(result.page.id); Alert.alert('دنبال شد', 'این صفحه به فهرست دنبال‌شده‌ها اضافه شد.'); }
    catch (e) { Alert.alert('امکان دنبال‌کردن نیست', messageFor(e)); }
  }, [result]);

  const resultCard = result ? <Card style={styles.scanResult}>
        <Text style={styles.eyebrow}>پیدا شد</Text>
        <Text style={styles.rowTitle}>{result.voice.title}</Text>
        <Text style={styles.rowMeta}>{result.page.title} · ادامه از {formatTime(result.resumePositionSeconds)}</Text>
        <View style={styles.inlineActions}>
          <ActionButton label="پخش قسمت" onPress={() => onPlay(result)} style={{ flex: 1 }} />
          {result.promptFollow ? <ActionButton label="دنبال کردن" variant="secondary" onPress={follow} style={{ flex: 1 }} /> : null}
        </View>
        <PressableRegion onPress={() => onOpenPage(result.page.id)}><Text style={styles.link}>رفتن به صفحه پادکست</Text></PressableRegion>
      </Card> : null;

  if (permissionStatus === 'undetermined') {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
      <Card style={styles.permissionCard}>
        <Text style={styles.permissionTitle}>برای اسکن کارت صوتی به دوربین نیاز است</Text>
        <Text style={styles.permissionDetail}>دوربین فعال شود تا الگو در کادر شناسایی شود.</Text>
        <ActionButton label="اجازه دسترسی به دوربین" onPress={() => { requestPermission().catch((e) => setError(messageFor(e))); }} style={{ marginTop: 14 }} />
        <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} disabled={busy} variant="secondary" style={{ marginTop: 10 }} />
        {error ? <><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current ? <ActionButton label="تلاش دوباره با همین تصویر" onPress={retryScan} disabled={busy} variant="secondary" style={{ marginTop: 10 }} /> : null}</> : null}
      </Card>
      {resultCard}
    </ScrollView>;
  }

  if (permissionStatus === 'denied') {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
      <Card style={styles.permissionCard}>
        <Text style={styles.permissionTitle}>دسترسی به دوربین رد شده است</Text>
        <Text style={styles.permissionDetail}>اسکن با دوربین امکان‌پذیر نیست. اجازه دسترسی را در تنظیمات برنامه فعال کنید یا تصویر را از گالری انتخاب کنید.</Text>
        <View style={styles.permissionActions}>
          <ActionButton label="باز کردن تنظیمات" onPress={openSettings} style={{ flex: 1 }} />
          <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} disabled={busy} variant="secondary" style={{ flex: 1 }} />
        </View>
        {error ? <><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current ? <ActionButton label="تلاش دوباره با همین تصویر" onPress={retryScan} disabled={busy} variant="secondary" style={{ marginTop: 10 }} /> : null}</> : null}
      </Card>
      {resultCard}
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
        onMountError={(event) => { setCaptured(true); setCameraReady(false); setError(event.message); }}
      />
      <View style={styles.frameOverlay}>
        <View style={styles.scanCorners}><Text style={styles.scanBars}>▂ ▅ ▃ ▆ ▄ ▇ ▂ ▅ ▃ ▆</Text></View>
        <Text style={styles.scanHint}>الگوی موج صوتی چاپ‌شده را داخل کادر قرار دهید</Text>
      </View>
      {busy ? <View style={[StyleSheet.absoluteFill, styles.processingOverlay]}><ActivityIndicator color={theme.colors.coral} size="large" /><Text style={styles.processingText}>در حال شناسایی موج صوتی…</Text></View> : null}
      {!cameraReady && !busy && !result ? <View style={[StyleSheet.absoluteFill, styles.readyOverlay]}><ActivityIndicator color={theme.colors.coral} /><Text style={styles.processingText}>دوربین در حال راه‌اندازی…</Text></View> : null}
    </Card>
    {error ? <Card style={styles.errorCard}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current ? <ActionButton label="تلاش دوباره با همین تصویر" onPress={retryScan} disabled={busy} variant="secondary" style={{ marginTop: 10 }} /> : null}</Card> : null}
    <View style={styles.buttonRow}>
      <ActionButton label="گرفتن عکس دوباره" onPress={capture} disabled={busy || !cameraReady} variant="secondary" style={{ flex: 1 }} />
      <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} disabled={busy} variant="secondary" style={{ flex: 1 }} />
    </View>
    <Text style={styles.footerNote}>این الگو QR code نیست؛ تصویر موج صوتی چاپ‌شده را اسکن کنید.</Text>
    {resultCard}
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
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  permissionCard: { padding: 24, alignItems: 'center', marginTop: 30, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
  permissionTitle: { color: theme.colors.tealDeep, fontSize: 15, fontFamily: theme.fontBold, textAlign: 'center', marginBottom: 6 },
  permissionDetail: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 18 },
  permissionActions: { flexDirection: 'row-reverse', gap: 8, width: '100%' },
  eyebrow: { color: theme.colors.coralDeep, fontSize: 11, fontFamily: theme.fontBold, textAlign: 'right', marginBottom: 5 },
  scanPreview: { height: 360, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', marginTop: 6, overflow: 'hidden' },
  frameOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12 },
  scanCorners: { width: '90%', height: 145, borderWidth: 2, borderColor: theme.colors.coral, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scanBars: { color: theme.colors.white, fontFamily: theme.fontRegular, fontSize: 20, letterSpacing: 1 },
  scanHint: { color: theme.colors.white, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'center', borderRadius: 6 },
  processingOverlay: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  processingText: { color: theme.colors.white, fontSize: 13, marginTop: 8, fontFamily: theme.fontBold },
  readyOverlay: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  scanResult: { marginVertical: 12, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
  buttonRow: { flexDirection: 'row-reverse', gap: 9, width: '100%', marginTop: 14 },
  rowTitle: { color: theme.colors.tealDeep, fontSize: 15, fontFamily: theme.fontBold, textAlign: 'right' },
  rowMeta: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  link: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 13, textAlign: 'right', marginTop: 8 },
  pressable: { minHeight: 44, paddingVertical: 6, justifyContent: 'center' },
  errorCard: { padding: 16, alignItems: 'center', marginTop: 10, backgroundColor: theme.colors.errorTint, borderColor: theme.colors.error },
  errorText: { color: theme.colors.error, fontSize: 13, textAlign: 'center', fontFamily: theme.fontBold },
  footerNote: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 11, textAlign: 'center', lineHeight: 18, marginTop: 16 },
});
