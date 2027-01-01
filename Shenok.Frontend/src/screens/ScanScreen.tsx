import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { api, makeClientId, messageFor, subscribeToSession } from '../api/client';
import type { ScanResult } from '../api/types';
import { ActionButton, ScreenHeader } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { theme } from '../theme';
import { readFrame, releaseFrame, saveGuide } from '../scanning/readFrame';
import { findWaveformCandidate, guideRect, sampleGuide, stableCandidate, type Candidate } from '../scanning/waveformCandidate';

type ScanFile = { uri: string; name: string; type: string; size?: number };
type ScanScreenProps = { active?: boolean; onBack: () => void; onOpenPage: (id: string) => void; onPlay: (result: ScanResult) => void };
type SavedScan = { file: ScanFile; id: string; session: number; camera: boolean };
const WAITING = 'کارت را داخل کادر نگه دارید؛ شناسایی خودکار است.';
const session = () => api.sessionGeneration();

export function ScanScreen({ active = true, onBack, onOpenPage, onPlay }: ScanScreenProps) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const status = permission?.status ?? 'undetermined';
  const [foreground, setForeground] = useState(AppState.currentState === 'active' || !AppState.currentState);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraEpoch, setCameraEpoch] = useState(0);
  const [pictureSize, setPictureSize] = useState<string>();
  const [preview, setPreview] = useState({ width: 0, height: 0 });
  const [paused, setPaused] = useState(false);
  const [working, setWorking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [following, setFollowing] = useState(false);
  const [hint, setHint] = useState(WAITING);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const operation = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  const accountGeneration = useRef(session());
  const controller = useRef<AbortController | null>(null);
  const lastScan = useRef<SavedScan | null>(null);
  const nativePicker = useRef<number | null>(null);
  const foregroundWaiters = useRef(new Set<() => void>());
  const stable = useRef<Candidate | null>(null);
  const rejected = useRef<{ candidate: Candidate; at: number } | null>(null);
  const live = useRef({ active, foreground, result });
  live.current = { active, foreground, result };

  const invalidate = useCallback(() => {
    generation.current++; controller.current?.abort(); controller.current = null; stable.current = null;
    nativePicker.current = null;
    for (const wake of foregroundWaiters.current) wake();
    operation.current = false;
  }, []);
  const discardSaved = useCallback(() => {
    const previous = lastScan.current; lastScan.current = null;
    if (previous?.camera) void releaseFrame(previous.file.uri);
  }, []);
  useEffect(() => {
    mounted.current = true;
    const appSubscription = AppState.addEventListener('change', value => setForeground(value === 'active'));
    const onVisibility = () => setForeground(document.visibilityState === 'visible');
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    const stopSession = subscribeToSession(() => { if (accountGeneration.current === session()) return; accountGeneration.current = session(); invalidate(); discardSaved(); if (mounted.current) { setResult(null); setWorking(false); setUploading(false); setPaused(true); setError('نشست شما تغییر کرده است. برای ادامه دوباره اسکن را شروع کنید.'); } });
    return () => { mounted.current = false; invalidate(); discardSaved(); appSubscription.remove(); stopSession(); if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility); };
  }, [discardSaved, invalidate]);
  useEffect(() => {
    if (!active || !foreground) {
      // The native system picker temporarily backgrounds the app. Keep only its
      // selection alive; the camera is unmounted and no upload starts until return.
      const selecting = active && nativePicker.current !== null;
      if (!selecting) invalidate();
      setCameraReady(false); if (!selecting) setWorking(false); setUploading(false);
    }
    for (const wake of foregroundWaiters.current) wake();
    // The live camera is mounted only after permission, while this screen is visible.
  }, [active, foreground, invalidate]);
  const valid = (request: number, account: number) => mounted.current && live.current.active && live.current.foreground && request === generation.current && account === session();
  const validSelection = (request: number, account: number) => mounted.current && live.current.active && request === generation.current && account === session();
  const waitForSelectionForeground = useCallback((request: number, account: number) => new Promise<boolean>(resolve => {
    const wake = () => {
      if (!validSelection(request, account) || live.current.foreground) {
        foregroundWaiters.current.delete(wake);
        resolve(validSelection(request, account) && live.current.foreground);
      }
    };
    foregroundWaiters.current.add(wake); wake();
  }), []);

  const upload = useCallback(async (saved: SavedScan, request: number) => {
    if (!valid(request, saved.session)) return;
    lastScan.current = saved;
    const abort = new AbortController(); controller.current = abort;
    setUploading(true); setError(''); setHint('کارت پیدا شد؛ در حال اتصال به صدا…');
    try {
      const next = await api.scan(saved.id, saved.file, abort.signal);
      if (!valid(request, saved.session)) return;
      setResult(next); setPaused(true); setHint('صدای کارت پیدا شد.'); discardSaved();
    } finally { if (controller.current === abort) controller.current = null; if (valid(request, saved.session)) setUploading(false); }
  }, [discardSaved]);

  const inspect = useCallback(async (manual = false) => {
    if (operation.current || !cameraReady || !preview.width || !live.current.active || !live.current.foreground) return;
    operation.current = true;
    const request = ++generation.current; const account = session();
    let photoUri: string | undefined;
    setWorking(true);
    try {
      // Keep bar edges and the square anchor at the camera's available resolution.
      // Half-size JPEG captures introduce geometry errors that grow across the 24-bar lane.
      const photo = await camera.current?.takePictureAsync({ quality: 0.9, base64: true, exif: false, skipProcessing: false, imageType: Platform.OS === 'web' ? 'png' : 'jpg', scale: 1 });
      photoUri = photo?.uri;
      if (!photo) throw new Error('تصویر دوربین دریافت نشد. دوباره شروع کنید.');
      if (!valid(request, account)) return;
      const pixels = await readFrame(photo);
      if (!valid(request, account)) return;
      const cropped = sampleGuide(pixels, preview);
      const candidate = findWaveformCandidate(cropped);
      if (!candidate) { stable.current = null; rejected.current = null; setHint('کل کارت و نشان مربعی آن را واضح داخل کادر قرار دهید.'); return; }
      if (rejected.current && stableCandidate(rejected.current.candidate, candidate) && Date.now() - rejected.current.at < 8000) { setHint('این کارت شناسایی نشد؛ کارت را جابه‌جا کنید یا تصویر واضح‌تری بگیرید.'); return; }
      const steady = stableCandidate(stable.current, candidate);
      stable.current = candidate;
      if (!steady && !manual) { setHint('کارت دیده شد؛ یک لحظه ثابت نگه دارید…'); return; }
      const id = makeClientId();
      const croppedUri = await saveGuide(cropped, id);
      if (!valid(request, account)) { void releaseFrame(croppedUri); return; }
      const saved = { file: { uri: croppedUri, name: 'waveform-camera.png', type: 'image/png' }, id, session: account, camera: true };
      discardSaved();
      try { await upload(saved, request); }
      catch (exception) {
        if (!valid(request, account)) return;
        if ((exception as { status?: number })?.status === 404) {
          rejected.current = { candidate, at: Date.now() }; stable.current = null; discardSaved();
          setHint('کارت ثبت‌شده‌ای پیدا نشد. کارت را واضح‌تر داخل کادر قرار دهید.');
        } else { setPaused(true); setError(messageFor(exception)); }
      }
    } catch (exception) { if (valid(request, account)) { setPaused(true); setError(messageFor(exception)); } }
    finally {
      if (photoUri) void releaseFrame(photoUri);
      if (valid(request, account)) { operation.current = false; setWorking(false); }
    }
  }, [cameraReady, preview, discardSaved, upload]);

  useEffect(() => {
    if (!active || !foreground || status !== 'granted' || !cameraReady || !preview.width || paused || result) return;
    let cancelled = false; let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await inspect();
      if (!cancelled && live.current.active && live.current.foreground && !live.current.result) timer = setTimeout(loop, 850);
    };
    timer = setTimeout(loop, 450);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [active, foreground, status, cameraReady, paused, result, preview.width, inspect]);

  const ready = useCallback(async () => {
    if (!live.current.active || !live.current.foreground) return;
    try {
      if (Platform.OS !== 'web') {
        const sizes = await camera.current?.getAvailablePictureSizesAsync();
        const options = (sizes ?? []).map(value => ({ value, pixels: value.split('x').reduce((total, n) => total * Number(n), 1) })).filter(value => value.pixels > 0 && value.pixels <= 4_000_000).sort((a, b) => Math.abs(a.pixels - 800_000) - Math.abs(b.pixels - 800_000));
        if (!options.length) throw new Error('اندازهٔ مناسب بررسی زنده در این دوربین در دسترس نیست. از گالری استفاده کنید.');
        setPictureSize(options[0].value);
      }
      setCameraReady(true);
    } catch (exception) { setPaused(true); setError(messageFor(exception)); }
  }, []);

  const pickFromGallery = useCallback(async () => {
    if (operation.current) return;
    invalidate(); operation.current = true; setPaused(true); setWorking(true); setError(''); setResult(null); discardSaved();
    const request = generation.current; const account = session();
    if (Platform.OS !== 'web') nativePicker.current = request;
    try {
      const access = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!await waitForSelectionForeground(request, account)) return;
      if (!access.granted) throw new Error('برای انتخاب عکس از گالری، اجازه دسترسی به تصاویر لازم است.');
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false });
      if (!await waitForSelectionForeground(request, account) || selection.canceled || !selection.assets.length) return;
      const asset = selection.assets[0];
      const type = asset.mimeType || (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      if (!['image/jpeg', 'image/png'].includes(type)) throw new Error('فقط عکس JPEG یا PNG قابل اسکن است.');
      if (asset.fileSize !== undefined && asset.fileSize > 8 * 1024 * 1024) throw new Error('حجم عکس باید حداکثر ۸ مگابایت باشد.');
      nativePicker.current = null;
      await upload({ file: { uri: asset.uri, name: asset.fileName || 'waveform.jpg', type }, id: makeClientId(), session: account, camera: false }, request);
    } catch (exception) { if (validSelection(request, account)) setError(messageFor(exception)); }
    finally { if (nativePicker.current === request) nativePicker.current = null; if (validSelection(request, account)) { operation.current = false; setWorking(false); } }
  }, [discardSaved, invalidate, upload, waitForSelectionForeground]);

  const retry = useCallback(async () => {
    const saved = lastScan.current;
    if (operation.current || !saved || saved.session !== session()) return;
    operation.current = true; const request = ++generation.current; setWorking(true); setError('');
    try { await upload(saved, request); }
    catch (exception) { if (valid(request, saved.session)) setError(messageFor(exception)); }
    finally { if (valid(request, saved.session)) { operation.current = false; setWorking(false); } }
  }, [upload]);
  const resume = useCallback(() => { invalidate(); discardSaved(); rejected.current = null; setResult(null); setError(''); setHint(WAITING); setWorking(false); setUploading(false); setPaused(false); if (!cameraReady) setCameraEpoch(value => value + 1); }, [cameraReady, discardSaved, invalidate]);
  const follow = useCallback(async () => {
    if (!result || following || operation.current) return;
    operation.current = true; setFollowing(true); setError('');
    const request = generation.current; const account = session();
    try { await api.followPage(result.page.id); if (valid(request, account)) setResult(current => current === result ? { ...result, promptFollow: false } : current); }
    catch (exception) { if (valid(request, account)) setError(messageFor(exception)); }
    finally { if (valid(request, account)) { operation.current = false; setFollowing(false); } }
  }, [result, following]);
  const askPermission = () => { requestPermission().catch(exception => setError(messageFor(exception))); };
  const openSettings = () => { Linking.openSettings().catch(exception => setError(messageFor(exception))); };
  if (!active) return null;
  const guide = guideRect(preview);
  const canUseCamera = status === 'granted' && foreground && !result;

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
    <Text style={styles.intro}>کارت را روبه‌روی دوربین بگیرید</Text>
    <Text style={styles.description}>نشان مربعی و تمام موج صوتی باید داخل کادر باشند. تصویرهای بدون الگوی کارت به سرور فرستاده نمی‌شوند.</Text>
    {result ? <View style={styles.result}>
      <View style={styles.successIcon}><AppIcon name="check" color={theme.colors.onPrimary} size={32} /></View>
      <Text style={styles.eyebrow}>صدای کارت پیدا شد</Text><Text style={styles.title}>{result.voice.title}</Text>
      <Text style={styles.description}>{result.page.title} · ادامه از {formatTime(result.resumePositionSeconds)}</Text>
      <ActionButton label="پخش قسمت" onPress={() => onPlay(result)} />
      {result.promptFollow && <ActionButton label="دنبال کردن" variant="secondary" loading={following} onPress={follow} />}
      <ActionButton label="رفتن به صفحهٔ صدا" variant="quiet" onPress={() => onOpenPage(result.page.id)} />
    </View> : status === 'granted' ? <>
      <View style={styles.preview} onLayout={event => setPreview({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
        {canUseCamera && <CameraView key={cameraEpoch} ref={camera} style={StyleSheet.absoluteFill} facing="back" active={canUseCamera} mode="picture" pictureSize={pictureSize} flash="off" onCameraReady={ready} onMountError={() => { invalidate(); setCameraReady(false); setPaused(true); setWorking(false); setError('دوربین آماده نشد. تصویر کارت را از گالری انتخاب کنید.'); }} />}
        <View pointerEvents="none" style={[styles.guide, { left: guide.x, top: guide.y, width: guide.width, height: guide.height }, uploading && styles.foundGuide]}>
          <View style={[styles.corner, styles.topLeft]} /><View style={[styles.corner, styles.topRight]} /><View style={[styles.corner, styles.bottomLeft]} /><View style={[styles.corner, styles.bottomRight]} />
          <View style={styles.guideAnchor}><View style={styles.guideAnchorInner} /></View>
          <View style={styles.guideBars}>{[15, 28, 20, 38, 24, 44, 30, 19, 35, 25, 41, 22].map((height, index) => <View key={index} style={[styles.guideBar, { height }]} />)}</View>
        </View>
        {!cameraReady && !error && <View style={styles.cameraStatus}><ActivityIndicator color={theme.colors.accent} /><Text style={styles.statusText}>در حال آماده‌سازی دوربین…</Text></View>}
        {uploading && <View style={styles.processing}><ActivityIndicator color={theme.colors.accent} size="large" /><Text style={styles.statusText}>در حال شناسایی کارت…</Text></View>}
        {!foreground && <View style={styles.processing}><Text style={styles.statusText}>دوربین در پس‌زمینه متوقف است</Text></View>}
      </View>
      <View style={styles.hint}><View style={[styles.indicator, paused && styles.indicatorPaused]} /><Text accessibilityLiveRegion="polite" style={styles.hintText}>{paused ? 'اسکن خودکار متوقف است.' : hint}</Text></View>
    </> : <View style={styles.permission}>
      <AppIcon name="camera" size={60} color={theme.colors.accent} />
      <Text style={styles.title}>{status === 'denied' ? 'اجازهٔ دوربین لازم است' : 'دوربین را فعال کنید'}</Text>
      <Text style={styles.description}>{Platform.OS === 'web' ? 'برای اسکن زنده، دسترسی دوربین مرورگر را فعال کنید. در گوشی باید صفحه از HTTPS باز شود.' : 'فقط هنگام باز بودن این صفحه از دوربین استفاده می‌شود.'}</Text>
      {(status !== 'denied' || permission?.canAskAgain) && <ActionButton label="اجازه دسترسی به دوربین" onPress={askPermission} />}
      {status === 'denied' && Platform.OS !== 'web' && <ActionButton label="باز کردن تنظیمات" variant="secondary" onPress={openSettings} />}
    </View>}
    {error ? <View style={styles.error}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{lastScan.current && <ActionButton label="تلاش دوباره با همین تصویر" onPress={retry} disabled={working} variant="secondary" />}</View> : null}
    {status === 'granted' && !result && <View style={styles.controls}>
      <ActionButton label={paused ? 'شروع دوباره اسکن' : 'بررسی همین کادر'} variant="secondary" onPress={paused ? resume : () => void inspect(true)} disabled={working || (!paused && !cameraReady)} style={styles.flex} />
      {!paused && <Pressable accessibilityRole="button" accessibilityLabel="توقف اسکن خودکار" onPress={() => { invalidate(); setPaused(true); setWorking(false); setUploading(false); }} style={styles.pause}><AppIcon name="pause" color={theme.colors.ink} /></Pressable>}
    </View>}
    {result && <ActionButton label="اسکن یک کارت دیگر" variant="secondary" onPress={resume} />}
    <ActionButton label="انتخاب از گالری" onPress={pickFromGallery} disabled={working} variant="quiet" style={styles.gallery} />
    <Text style={styles.privacy}>فریم‌های دوربین روی دستگاه بررسی می‌شوند؛ فقط تصویر دارای الگوی کارت برای شناسایی ارسال می‌شود.</Text>
  </ScrollView>;
}
function formatTime(seconds: number): string { const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0; return (Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0')).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]); }
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#121212' }, content: { padding: 20, paddingTop: 12, paddingBottom: 30 },
  intro: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 21, lineHeight: 34, textAlign: 'right', marginTop: 20 },
  description: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 13, lineHeight: 25, textAlign: 'right', marginTop: 8, marginBottom: 18 },
  title: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 20, lineHeight: 33, textAlign: 'right', marginTop: 18 },
  preview: { height: 350, backgroundColor: '#060606', borderRadius: 12, overflow: 'hidden', position: 'relative' },
  guide: { position: 'absolute', borderWidth: 1, borderColor: '#FFFFFF30', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 13, backgroundColor: '#FFFFFF08' },
  foundGuide: { borderColor: theme.colors.accent }, corner: { position: 'absolute', width: 24, height: 24, borderColor: theme.colors.accent },
  topLeft: { top: -2, left: -2, borderTopWidth: 3, borderLeftWidth: 3 }, topRight: { top: -2, right: -2, borderTopWidth: 3, borderRightWidth: 3 },
  bottomLeft: { bottom: -2, left: -2, borderBottomWidth: 3, borderLeftWidth: 3 }, bottomRight: { bottom: -2, right: -2, borderBottomWidth: 3, borderRightWidth: 3 },
  guideAnchor: { width: 40, height: 40, borderWidth: 4, borderColor: '#FFFFFF55', padding: 5 }, guideAnchorInner: { flex: 1, backgroundColor: '#FFFFFF55' },
  guideBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 }, guideBar: { width: 3, borderRadius: 2, backgroundColor: '#FFFFFF40' },
  cameraStatus: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 28, gap: 9 },
  processing: { ...StyleSheet.absoluteFill, backgroundColor: '#000000B0', alignItems: 'center', justifyContent: 'center', gap: 12 },
  statusText: { fontFamily: theme.fontRegular, color: theme.colors.white, fontSize: 13, lineHeight: 24, textAlign: 'center' },
  hint: { flexDirection: 'row-reverse', gap: 8, alignItems: 'center', marginVertical: 17 }, indicator: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.accent }, indicatorPaused: { backgroundColor: theme.colors.muted },
  hintText: { flex: 1, fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, lineHeight: 24, textAlign: 'right' },
  permission: { paddingVertical: 35, alignItems: 'center', gap: 14 }, result: { gap: 8, paddingVertical: 25 },
  successIcon: { width: 64, height: 64, borderRadius: 32, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent },
  eyebrow: { color: theme.colors.accent, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 23, textAlign: 'center', marginTop: 12 },
  error: { backgroundColor: theme.colors.errorTint, borderRadius: 8, padding: 15, marginVertical: 12, gap: 8 },
  errorText: { color: theme.colors.error, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 24, textAlign: 'right' },
  controls: { flexDirection: 'row-reverse', gap: 10, alignItems: 'center' }, flex: { flex: 1 }, pause: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft },
  gallery: { marginTop: 12 }, privacy: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, lineHeight: 23, textAlign: 'right', marginTop: 18 },
});
