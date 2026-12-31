import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { api, makeClientId, messageFor } from '../api/client';
import type { ScanResult } from '../api/types';
import { ActionButton, Card, ScreenHeader } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { theme } from '../theme';

type ScanScreenProps = {
  active?: boolean;
  onBack: () => void;
  onOpenPage: (id: string) => void;
  onPlay: (result: ScanResult) => void;
};

export function ScanScreen({ active = true, onBack, onOpenPage, onPlay }: ScanScreenProps) {
  const camera = useRef<CameraView>(null);
  const [permissionResponse, requestPermission] = useCameraPermissions();
  const permissionStatus = permissionResponse?.status ?? 'undetermined';
  const [following, setFollowing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [captured, setCaptured] = useState(false);
  const operation = useRef(false);
  const lastScan = useRef<{ file: { uri: string; name: string; type: string }; id: string } | null>(null);

  useEffect(() => {
    if (!active) { setCameraReady(false); return; }
    if (permissionResponse && permissionStatus === 'undetermined') {
      requestPermission().catch((e) => setError(messageFor(e)));
    }
  }, [active, !!permissionResponse, permissionStatus, requestPermission]);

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
    if (!active || permissionStatus !== 'granted' || !cameraReady || busy || result || captured) return;
    const timer = setTimeout(() => { void capture(); }, 700);
    return () => clearTimeout(timer);
  }, [active, permissionStatus, cameraReady, busy, result, captured, capture]);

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
    if (!result || following) return;
    setFollowing(true); setError('');
    try {
      await api.followPage(result.page.id);
      setResult(current => current === result ? { ...result, promptFollow: false } : current);
    } catch (e) { setError(messageFor(e)); }
    finally { setFollowing(false); }
  }, [result, following]);

  if (!active) return null;
  const resultCard = result ? <Card style={styles.scanResult}>
        <Text style={styles.eyebrow}>پیدا شد</Text>
        <Text style={styles.rowTitle}>{result.voice.title}</Text>
        <Text style={styles.rowMeta}>{result.page.title} · ادامه از {formatTime(result.resumePositionSeconds)}</Text>
        <View style={styles.inlineActions}>
          <ActionButton label="پخش قسمت" onPress={() => onPlay(result)} style={{ flex: 1 }} />
          {result.promptFollow ? <ActionButton label="دنبال کردن" variant="secondary" loading={following} onPress={follow} style={{ flex: 1 }} /> : null}
        </View>
        <PressableRegion onPress={() => onOpenPage(result.page.id)}><Text style={styles.link}>رفتن به صفحهٔ صدا</Text></PressableRegion>
      </Card> : null;

  const bars = <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {[6,16,10,22,8,18,27,14,9,20,31,15,24,10,18,7,21,12,28,16,8,14,7].map((height, i) =>
      <View key={i} style={[styles.bar, { height }]} />)}
  </View>;
  if (result) return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
    {bars}{resultCard}
    {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
    <ActionButton label="اسکن یک کارت دیگر" variant="secondary" onPress={() => { lastScan.current = null; setCaptured(false); setCameraReady(false); setResult(null); setError(''); }} />
  </ScrollView>;
  if (permissionStatus !== 'granted') {
    const denied = permissionStatus === 'denied';
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
      <View style={styles.permissionCard}>
        <View style={styles.lens}><AppIcon name="camera" size={54} color={theme.colors.ink} /></View>
        {bars}
        <Text style={styles.permissionTitle}>{denied ? 'دسترسی به دوربین رد شده است' : 'اسکن با دوربین'}</Text>
        <Text style={styles.permissionDetail}>{denied ? 'دسترسی دوربین را در تنظیمات ' + (Platform.OS === 'web' ? 'مرورگر' : 'برنامه') + ' فعال کنید یا تصویر کارت را انتخاب کنید.' : 'برای خواندن موج صوتی روی کارت، به شنوک اجازهٔ استفاده از دوربین را بدهید.'}</Text>
      </View>
      <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} loading={busy} />
      {denied && Platform.OS !== 'web' ? <ActionButton label="باز کردن تنظیمات" variant="secondary" onPress={openSettings} style={{ marginTop: 12 }} /> : null}
      {!denied || permissionResponse?.canAskAgain ? <ActionButton label="اجازه دسترسی به دوربین" variant="secondary" onPress={() => { requestPermission().catch(e => setError(messageFor(e))); }} style={{ marginTop: 12 }} /> : null}
      {error ? <><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current ? <ActionButton label="تلاش دوباره با همین تصویر" onPress={retryScan} disabled={busy} variant="secondary" style={{ marginTop: 10 }} /> : null}</> : null}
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
        onMountError={() => { setCaptured(true); setCameraReady(false); setError('دوربین آماده نشد. تصویر را از گالری انتخاب کنید.'); }}
      />
      <View style={styles.frameOverlay}>
        <View style={styles.scanCorners} />
        <Text style={styles.scanHint}>الگوی موج صوتی چاپ‌شده را داخل کادر قرار دهید</Text>
      </View>
      {busy ? <View style={[StyleSheet.absoluteFill, styles.processingOverlay]}><ActivityIndicator color={theme.colors.accent} size="large" /><Text style={styles.processingText}>در حال شناسایی موج صوتی…</Text></View> : null}
      {!cameraReady && !busy && !error ? <View style={[StyleSheet.absoluteFill, styles.readyOverlay]}><ActivityIndicator color={theme.colors.accent} /><Text style={styles.processingText}>دوربین در حال راه‌اندازی…</Text></View> : null}
    </Card>
    {error ? <Card style={styles.errorCard}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current ? <ActionButton label="تلاش دوباره با همین تصویر" onPress={retryScan} disabled={busy} variant="secondary" style={{ marginTop: 10 }} /> : null}</Card> : null}
    <View style={styles.buttonRow}>
      <ActionButton label={captured ? 'گرفتن عکس دوباره' : 'گرفتن عکس'} onPress={capture} disabled={busy || !cameraReady} variant="secondary" style={{ flex: 1 }} />
      <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} disabled={busy} variant="secondary" style={{ flex: 1 }} />
    </View>
    {bars}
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
  return (mins + ':' + secs).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: 'transparent' },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  permissionCard: { padding: 24, alignItems: 'center', marginBottom: 24, backgroundColor: '#141618', borderRadius: 28 },
  lens: { width: 124, height: 124, marginTop: 16, backgroundColor: '#08090B', alignItems: 'center', justifyContent: 'center', borderRadius: 32 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, marginVertical: 26 },
  bar: { width: 3, borderRadius: 2, backgroundColor: theme.colors.white },
  permissionTitle: { color: theme.colors.heading, fontSize: 15, fontFamily: theme.fontBold, textAlign: 'center', marginBottom: 6 },
  permissionDetail: { color: theme.colors.heading, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 18 },
  eyebrow: { color: theme.colors.link, fontSize: 11, fontFamily: theme.fontBold, textAlign: 'right', marginBottom: 5 },
  scanPreview: { height: 360, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', marginTop: 6, overflow: 'hidden' },
  frameOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 12 },
  scanCorners: { width: '90%', height: 145, borderWidth: 2, borderColor: theme.colors.accent, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scanHint: { marginTop: 22, color: theme.colors.white, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'center', borderRadius: 6 },
  processingOverlay: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  processingText: { color: theme.colors.white, fontSize: 13, marginTop: 8, fontFamily: theme.fontBold },
  readyOverlay: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  scanResult: { marginVertical: 12, backgroundColor: theme.colors.panel, borderColor: theme.colors.secondary },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
  buttonRow: { flexDirection: 'row-reverse', gap: 9, width: '100%', marginTop: 14 },
  rowTitle: { color: theme.colors.heading, fontSize: 15, fontFamily: theme.fontBold, textAlign: 'right' },
  rowMeta: { color: theme.colors.heading, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  link: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 13, textAlign: 'right', marginTop: 8 },
  pressable: { minHeight: 44, paddingVertical: 6, justifyContent: 'center' },
  errorCard: { padding: 16, alignItems: 'center', marginTop: 10, backgroundColor: theme.colors.errorTint, borderColor: theme.colors.error },
  errorText: { paddingVertical: 10, color: theme.colors.error, fontSize: 13, textAlign: 'center', fontFamily: theme.fontBold },
});
