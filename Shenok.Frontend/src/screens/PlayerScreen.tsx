import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { api, messageFor } from '../api/client';
import { ActionButton, Card, IconButton, InlineMessage, ScreenHeader, SectionTitle } from '../components/ui';
import { theme } from '../theme';

type RoutePlayer = {
  kind: 'player';
  voiceId: string;
  title: string;
  audioUrl: string;
  duration: number | null;
  resumeAt: number;
  pageId?: string;
  notice?: string;
  storePath?: string;
  demoAudioSource?: number;
  artwork?: any;
  pageTitle?: string;
};

type PlayerScreenProps = {
  route: RoutePlayer;
  onBack: () => void;
  onStore: () => void;
  onDownload: () => void;
};

export function PlayerScreen({ route, onBack, onStore, onDownload }: PlayerScreenProps) {
  const isDemo = route.demoAudioSource !== undefined;
  const player = useAudioPlayer(route.demoAudioSource ?? route.audioUrl, { updateInterval: 1000 });
  const status = useAudioPlayerStatus(player);
  const currentTime = useRef(0);
  const lastProgress = useRef(0);
  const completedOnce = useRef(false);
  const sessionId = useRef(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  const [speed, setSpeed] = useState(1);
  currentTime.current = status.currentTime || 0;

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); }, []);
  useEffect(() => {
    if (status.isLoaded) {
      if (route.resumeAt > 0) player.seekTo(route.resumeAt).catch(() => undefined);
      player.play();
    }
    return () => { player.pause(); };
  }, [player, route.resumeAt, status.isLoaded]);
  useEffect(() => {
    if (isDemo || !status.playing) return;
    const timer = setInterval(() => {
      const position = Math.floor(currentTime.current);
      if (position - lastProgress.current >= 15) {
        lastProgress.current = position;
        api.reportProgress(route.voiceId, { playSessionId: sessionId.current, positionSeconds: position, completed: false, isSeek: false }).catch(() => undefined);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [isDemo, route.voiceId, status.playing]);
  useEffect(() => {
    if (!isDemo && status.duration > 0 && status.currentTime >= status.duration - 2 && !completedOnce.current) {
      completedOnce.current = true;
      api.reportProgress(route.voiceId, { playSessionId: sessionId.current, positionSeconds: Math.floor(status.duration), completed: true, isSeek: false }).catch(() => undefined);
    }
  }, [isDemo, route.voiceId, status.currentTime, status.duration]);

  const seek = useCallback(async (delta: number) => {
    const target = Math.max(0, Math.min(status.duration || route.duration || Infinity, status.currentTime + delta));
    await player.seekTo(target);
    if (!isDemo) api.reportProgress(route.voiceId, { playSessionId: sessionId.current, positionSeconds: Math.floor(target), completed: false, isSeek: delta < 0 }).catch(() => undefined);
  }, [isDemo, route.voiceId, player, status.duration, status.currentTime, sessionId]);

  const togglePlayback = useCallback(() => {
    if (status.playing) { player.pause(); return; }
    if (status.duration > 0 && status.currentTime >= status.duration - 0.25) player.seekTo(0);
    player.play();
  }, [status, player]);
  const setRate = useCallback((next: number) => { setSpeed(next); player.setPlaybackRate(next); }, [player]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.playerPage}>
    <ScreenHeader title="در حال پخش" onBack={onBack} />
    <View style={styles.playerArtwork}>{route.artwork ? <Image source={route.artwork} style={{ width: '100%', height: '100%', borderRadius: 30 }} /> : <Text style={styles.playerWave}>≈  ♫  ≈</Text>}</View>
    <Text style={styles.playerOverline}>{isDemo ? 'قطعهٔ نمونه · پخش آفلاین' : 'قسمت صوتی شنوک'}</Text>
    <Text style={styles.playerTitle}>{route.title}</Text>
    <Text style={styles.playerMeta}>{route.pageTitle || 'صدای شنوک · روایت شنیدنی'}</Text>
    <Card style={styles.playerCard}>
      <View style={styles.timeline}><View style={[styles.timelineFill, { width: `${status.duration ? Math.min(100, status.currentTime / status.duration * 100) : 0}%` }]} /></View>
      <View style={styles.timeRow}><Text style={styles.rowMeta}>{formatTime(status.duration || route.duration || 0)}</Text><Text style={styles.rowMeta}>{formatTime(status.currentTime || route.resumeAt)}</Text></View>
      <View style={styles.playerControls}>
        <Pressable onPress={() => seek(15)} style={styles.skip}><Text style={styles.skipText}>+۱۵</Text></Pressable>
        <Pressable onPress={togglePlayback} accessibilityRole="button" accessibilityLabel={status.playing ? 'مکث' : 'پخش'} style={styles.playButton}><Text style={styles.playGlyph}>{status.playing ? 'Ⅱ' : '▶'}</Text></Pressable>
        <Pressable onPress={() => seek(-15)} style={styles.skip}><Text style={styles.skipText}>−۱۵</Text></Pressable>
      </View>
      <View style={styles.playerExtras}>
        <Pressable onPress={() => setRate(speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1)} style={styles.pill}><Text style={styles.pillText}>{speed}×</Text></Pressable>
        <Text style={styles.rowMeta}>{isDemo ? 'فایل نمونهٔ داخل برنامه' : 'کیفیت تطبیقی HLS'}</Text>
        {!isDemo ? <Pressable onPress={onDownload} style={styles.pill}><Text style={styles.pillText}>↓ ثبت درخواست</Text></Pressable> : null}
      </View>
    </Card>
    {status.isBuffering ? <InlineMessage message="در حال بارگذاری صدا…" /> : null}
    {status.error ? <InlineMessage message={`پخش انجام نشد: ${status.error}`} error /> : null}
    <InlineMessage message={isDemo ? 'صدای نمونه به‌صورت مصنوعی ساخته شده است. می‌توانید مکث، جابه‌جایی، تغییر سرعت و پخش دوباره را امتحان کنید؛ پیشرفت در سرور ثبت نمی‌شود.' : 'لینک پخش موقت است؛ در صورت انقضا دوباره پخش را از صفحه قسمت آغاز کنید.'} />
    {route.notice ? <Card style={{ marginTop: 13 }}><Text style={styles.rowMeta}>{route.notice}</Text><ActionButton label="مشاهده وضعیت فروشگاه" variant="secondary" onPress={onStore} disabled={!route.pageId} style={{ marginTop: 10 }} /></Card> : null}
    {route.pageId ? <ActionButton label="مشاهده صفحه پادکست" variant="secondary" onPress={onBack} style={{ marginTop: 16 }} /> : null}
    <Text style={styles.footerNote}>گزینه‌های زمان‌سنج و صف پخش با سرور همگام نمی‌شوند.</Text>
  </ScrollView>;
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
  playerPage: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 13, paddingBottom: 30, alignItems: 'stretch' },
  playerArtwork: { height: 300, borderRadius: 30, backgroundColor: theme.colors.teal, alignItems: 'center', justifyContent: 'center', marginVertical: 18 },
  playerWave: { color: theme.colors.tealTint, fontSize: 45, fontWeight: '800' },
  playerOverline: { color: theme.colors.coralDeep, fontSize: 12, textAlign: 'center', fontWeight: '800' },
  playerTitle: { color: theme.colors.ink, fontSize: 24, textAlign: 'center', fontWeight: '800', marginTop: 8 },
  playerMeta: { color: theme.colors.muted, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  playerCard: { padding: 17 },
  timeline: { width: '100%', height: 5, backgroundColor: '#E5E0D8', borderRadius: 3, overflow: 'hidden' },
  timelineFill: { height: '100%', backgroundColor: theme.colors.coral, borderRadius: 3 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  playerControls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 27, marginTop: 17 },
  playButton: { width: 68, height: 68, borderRadius: 24, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: theme.colors.white, fontSize: 27, fontWeight: '800' },
  skip: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft, borderRadius: 16 },
  skipText: { color: theme.colors.ink, fontWeight: '700' },
  playerExtras: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 19 },
  pill: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.colors.surfaceSoft },
  pillText: { color: theme.colors.teal, fontWeight: '800', fontSize: 12 },
  footerNote: { color: theme.colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 18, marginTop: 16 },
  rowMeta: { color: theme.colors.muted, fontSize: 13, textAlign: 'right', lineHeight: 20 },
});
