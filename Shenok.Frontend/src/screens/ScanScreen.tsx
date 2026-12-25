import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);

  const selectAndScan = useCallback(async (camera: boolean) => {
    setError(''); setResult(null);
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { setError('برای گرفتن عکس کارت صوتی، اجازه دوربین لازم است.'); return; }
      }
      const picker = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false });
      if (picker.canceled || !picker.assets.length) return;
      const asset = picker.assets[0];
      const type = asset.mimeType || (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      if (!['image/jpeg', 'image/png'].includes(type)) { setError('فقط عکس JPEG یا PNG قابل اسکن است.'); return; }
      setBusy(true);
      const found = await api.scan(makeClientId(), { uri: asset.uri, name: asset.fileName || 'waveform.jpg', type });
      setResult(found);
    } catch (e) { setError(messageFor(e)); }
    finally { setBusy(false); }
  }, []);

  const follow = useCallback(async () => {
    if (!result) return;
    try { await api.followPage(result.page.id); Alert.alert('دنبال شد', 'این صفحه به فهرست دنبال‌شده‌ها اضافه شد.'); }
    catch (e) { Alert.alert('امکان دنبال‌کردن نیست', messageFor(e)); }
  }, [result]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="اسکن کارت صوتی" onBack={onBack} />
    <Card style={styles.scanPreview}>
      <Text style={styles.scanIcon}>≈♫≈</Text>
      <View style={styles.scanCorners}><Text style={styles.scanBars}>▂ ▅ ▃ ▆ ▄ ▇ ▂ ▅ ▃ ▆</Text></View>
      <Text style={styles.scanHint}>الگوی موج صوتی چاپ‌شده را داخل کادر قرار دهید</Text>
    </Card>
    <Text style={styles.scanDescription}>از کارت صوتی عکس بگیرید یا تصویر آن را از گالری انتخاب کنید. برای خوانایی بهتر نور کافی باشد.</Text>
    {busy ? <Card style={styles.processing}><ActivityIndicator color={theme.colors.coral} /><Text style={styles.rowTitle}>در حال پردازش و تطبیق موج صوتی…</Text></Card> : null}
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
    <ActionButton label="گرفتن عکس با دوربین" onPress={() => selectAndScan(true)} disabled={busy} style={{ marginTop: 14 }} />
    <ActionButton label="انتخاب از گالری" variant="secondary" onPress={() => selectAndScan(false)} disabled={busy} style={{ marginTop: 10 }} />
    <Text style={styles.footerNote}>این الگو QR code نیست؛ تصویر موج صوتی چاپ‌شده را اسکن کنید.</Text>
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
  eyebrow: { color: theme.colors.coralDeep, fontSize: 11, fontWeight: '800', textAlign: 'right', marginBottom: 5 },
  scanPreview: { height: 360, backgroundColor: '#243A3B', alignItems: 'center', justifyContent: 'center', marginTop: 6, overflow: 'hidden' },
  scanIcon: { color: theme.colors.tealTint, fontSize: 32, fontWeight: '800', marginBottom: 20 },
  scanCorners: { width: '90%', height: 145, borderWidth: 2, borderColor: theme.colors.coral, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scanBars: { color: theme.colors.white, fontSize: 20, letterSpacing: 1 },
  scanHint: { color: theme.colors.white, fontSize: 13, textAlign: 'center', marginTop: 19 },
  scanDescription: { color: theme.colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 21, marginVertical: 14 },
  processing: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  scanResult: { marginVertical: 12 },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  link: { color: theme.colors.teal, fontWeight: '800', fontSize: 13, textAlign: 'right', marginTop: 8 },
  pressable: { paddingVertical: 6 },
  footerNote: { color: theme.colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 18, marginTop: 16 },
});
