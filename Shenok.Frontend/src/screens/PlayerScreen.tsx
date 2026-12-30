import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { api, messageFor } from '../api/client';
import { ActionButton, Card, InlineMessage, ScreenHeader } from '../components/ui';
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
  const resumeAt = Number.isFinite(route.resumeAt) ? Math.max(0, route.resumeAt) : 0;
  const currentTime = useRef(resumeAt);
  const lastProgress = useRef(resumeAt);
  const completedOnce = useRef(false);
  const initialized = useRef(false);
  const wasPlaying = useRef(false);
  const progressQueue = useRef(Promise.resolve());
  const lastReport = useRef('');
  const sessionId = useRef(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  const [speed, setSpeed] = useState(1);
  const [initializing, setInitializing] = useState(true);
  const [playbackError, setPlaybackError] = useState('');
  const duration = status.duration > 0 ? status.duration : Math.max(0, route.duration ?? 0);
  const position = initialized.current
    ? status.isLoaded ? Math.max(0, status.currentTime ?? 0) : currentTime.current
    : resumeAt;
  currentTime.current = position;
  const nextSpeed = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
  const speedLabel = persianNumber(String(speed).replace('.', '٫'));

  const saveProgress = useCallback((positionSeconds = currentTime.current, completed = completedOnce.current, isSeek = false) => {
    if (isDemo || !initialized.current) return Promise.resolve();
    const positionSecondsSafe = Math.max(0, Math.floor(positionSeconds));
    const key = `${positionSecondsSafe}:${completed}:${isSeek}`;
    if (lastReport.current === key) return progressQueue.current;
    lastReport.current = key;
    lastProgress.current = positionSecondsSafe;
    // Preserve report order so an earlier update cannot overwrite a later seek.
    progressQueue.current = progressQueue.current
      .then(() => api.reportProgress(route.voiceId, { playSessionId: sessionId.current, positionSeconds: positionSecondsSafe, completed, isSeek }))
      .catch(() => { if (lastReport.current === key) lastReport.current = ''; });
    return progressQueue.current;
  }, [isDemo, route.voiceId]);

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); }, []);
  useEffect(() => {
    if (!status.isLoaded || initialized.current) return;
    let active = true;
    const start = async () => {
      try {
        if (resumeAt > 0) await player.seekTo(Math.min(duration || Infinity, resumeAt));
        if (active) {
          initialized.current = true;
          setInitializing(false);
          player.play();
        }
      } catch (e) { if (active) { setInitializing(false); setPlaybackError(messageFor(e)); } }
    };
    void start();
    return () => { active = false; };
  }, [player, resumeAt, status.isLoaded]);
  useEffect(() => () => {
    void saveProgress();
    player.pause();
  }, [player, saveProgress]);
  useEffect(() => {
    if (wasPlaying.current && !status.playing) void saveProgress();
    wasPlaying.current = status.playing;
  }, [saveProgress, status.playing]);
  useEffect(() => {
    if (isDemo || !status.playing) return;
    const timer = setInterval(() => {
      const position = Math.floor(currentTime.current);
      if (position - lastProgress.current >= 15) {
        void saveProgress(position, false);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [isDemo, saveProgress, status.playing]);
  useEffect(() => {
    if (!isDemo && status.duration > 0 && status.didJustFinish && !completedOnce.current) {
      completedOnce.current = true;
      void saveProgress(status.duration, true);
    }
  }, [isDemo, saveProgress, status.didJustFinish, status.duration]);

  const seek = useCallback(async (delta: number) => {
    const target = Math.max(0, Math.min(duration || Infinity, currentTime.current + delta));
    try {
      await player.seekTo(target);
      currentTime.current = target;
      completedOnce.current = false;
      setPlaybackError('');
      void saveProgress(target, false, true);
    } catch (e) { setPlaybackError(messageFor(e)); }
  }, [duration, player, saveProgress]);

  const togglePlayback = useCallback(async () => {
    try {
      setPlaybackError('');
      if (status.playing) { player.pause(); void saveProgress(); return; }
      if (duration > 0 && currentTime.current >= duration - 0.25) {
        await player.seekTo(0);
        currentTime.current = 0;
        completedOnce.current = false;
        void saveProgress(0, false, true);
      }
      player.play();
    } catch (e) { setPlaybackError(messageFor(e)); }
  }, [duration, status.playing, player, saveProgress]);
  const leavePlayer = useCallback(() => {
    player.pause();
    void saveProgress();
    onBack();
  }, [onBack, player, saveProgress]);
  const setRate = useCallback((next: number) => {
    try { player.setPlaybackRate(next); setSpeed(next); setPlaybackError(''); }
    catch (e) { setPlaybackError(messageFor(e)); }
  }, [player]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.playerPage}>
    <ScreenHeader title="در حال پخش" onBack={leavePlayer} />
    <View style={styles.playerArtwork}>{route.artwork ? <Image source={route.artwork} style={{ width: '100%', height: '100%', borderRadius: 30 }} /> : <Text style={styles.playerWave}>≈  ♫  ≈</Text>}</View>
    <Text style={styles.playerOverline}>{isDemo ? 'قطعهٔ نمونه · پخش آفلاین' : 'قسمت صوتی شنوک'}</Text>
    <Text style={styles.playerTitle}>{route.title}</Text>
    <Text style={styles.playerMeta}>{route.pageTitle || 'صدای شنوک · روایت شنیدنی'}</Text>
    <Card style={styles.playerCard}>
      <View accessibilityRole="progressbar" accessibilityLabel="پیشرفت پخش" accessibilityValue={{ min: 0, max: duration || 1, now: Math.min(duration || 1, position), text: `${formatTime(position)} از ${formatTime(duration)}` }} style={styles.timeline}><View style={[styles.timelineFill, { width: `${duration ? Math.min(100, position / duration * 100) : 0}%` }]} /></View>
      <View style={styles.timeRow}><Text style={styles.rowMeta}>{formatTime(duration)}</Text><Text style={styles.rowMeta}>{formatTime(position)}</Text></View>
      <View style={styles.playerControls}>
        <Pressable onPress={() => seek(15)} accessibilityRole="button" accessibilityLabel="۱۵ ثانیه جلو" disabled={initializing} accessibilityState={{ disabled: initializing }} style={styles.skip}><Text style={styles.skipText}>+۱۵</Text></Pressable>
        <Pressable onPress={togglePlayback} accessibilityRole="button" accessibilityLabel={status.playing ? 'مکث' : 'پخش'} disabled={initializing} accessibilityState={{ disabled: initializing, busy: initializing }} style={styles.playButton}><Text style={styles.playGlyph}>{status.playing ? 'Ⅱ' : '▶'}</Text></Pressable>
        <Pressable onPress={() => seek(-15)} accessibilityRole="button" accessibilityLabel="۱۵ ثانیه عقب" disabled={initializing} accessibilityState={{ disabled: initializing }} style={styles.skip}><Text style={styles.skipText}>−۱۵</Text></Pressable>
      </View>
      <View style={styles.playerExtras}>
        <Pressable onPress={() => setRate(nextSpeed)} accessibilityRole="button" accessibilityLabel={`سرعت پخش ${speedLabel} برابر`} accessibilityHint={`تغییر سرعت به ${persianNumber(String(nextSpeed).replace('.', '٫'))} برابر`} disabled={initializing} accessibilityState={{ disabled: initializing }} style={styles.pill}><Text accessibilityLiveRegion="polite" style={styles.pillText}>{speedLabel}×</Text></Pressable>
        <Text style={styles.rowMeta}>{isDemo ? 'فایل نمونهٔ داخل برنامه' : 'پخش با کیفیت تطبیقی'}</Text>
        {!isDemo ? <Pressable onPress={onDownload} accessibilityRole="button" accessibilityLabel="ثبت درخواست دریافت فایل" style={styles.pill}><Text style={styles.pillText}>↓ ثبت درخواست</Text></Pressable> : null}
      </View>
    </Card>
    {initializing ? <InlineMessage message="در حال آماده‌سازی صدا…" /> : null}
    {status.isBuffering ? <InlineMessage message="در حال بارگذاری صدا…" /> : null}
    {playbackError || status.error ? <InlineMessage message={`پخش انجام نشد: ${playbackError || status.error}`} error /> : null}
    <InlineMessage message={isDemo ? 'صدای نمونه به‌صورت مصنوعی ساخته شده است. می‌توانید مکث، جابه‌جایی، تغییر سرعت و پخش دوباره را امتحان کنید؛ پیشرفت در سرور ثبت نمی‌شود.' : 'لینک پخش موقت است؛ در صورت انقضا دوباره پخش را از صفحه قسمت آغاز کنید.'} />
    {route.notice ? <Card style={{ marginTop: 13 }}><Text style={styles.rowMeta}>{route.notice}</Text><ActionButton label="مشاهده وضعیت فروشگاه" variant="secondary" onPress={onStore} disabled={!route.pageId} style={{ marginTop: 10 }} /></Card> : null}
    {route.pageId ? <ActionButton label="مشاهده صفحه پادکست" variant="secondary" onPress={leavePlayer} style={{ marginTop: 16 }} /> : null}
    <Text style={styles.footerNote}>گزینه‌های زمان‌سنج و صف پخش با سرور همگام نمی‌شوند.</Text>
  </ScrollView>;
}

function persianNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰:۰۰';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = `${total % 60}`.padStart(2, '0');
  return persianNumber(`${mins}:${secs}`);
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  playerPage: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 13, paddingBottom: 30, alignItems: 'stretch' },
  playerArtwork: { height: 300, borderRadius: 30, backgroundColor: theme.colors.tealDeep, alignItems: 'center', justifyContent: 'center', marginVertical: 18 },
  playerWave: { color: theme.colors.tealTint, fontFamily: theme.fontBold, fontSize: 45 },
  playerOverline: { color: theme.colors.coralDeep, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22, textAlign: 'center' },
  playerTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 24, lineHeight: 38, textAlign: 'center', marginTop: 8 },
  playerMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  playerCard: { padding: 17, borderColor: theme.colors.teal, borderTopWidth: 3 },
  timeline: { width: '100%', height: 5, backgroundColor: theme.colors.tealTint, borderRadius: 3, overflow: 'hidden' },
  timelineFill: { height: '100%', backgroundColor: theme.colors.coralDeep, borderRadius: 3 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  playerControls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 27, marginTop: 17 },
  playButton: { width: 68, height: 68, borderRadius: 24, backgroundColor: theme.colors.coralDeep, alignItems: 'center', justifyContent: 'center' },
  playGlyph: { color: theme.colors.white, fontFamily: theme.fontBold, fontSize: 27 },
  skip: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.tealTint, borderRadius: 16 },
  skipText: { color: theme.colors.tealDeep, fontFamily: theme.fontBold },
  playerExtras: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginTop: 19 },
  pill: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.colors.tealTint },
  pillText: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22 },
  footerNote: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 11, textAlign: 'center', lineHeight: 20, marginTop: 16 },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 23 },
});
