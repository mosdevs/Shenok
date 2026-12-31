import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type ImageSourcePropType, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { setAudioModeAsync } from 'expo-audio';
import { api, messageFor } from '../api/client';
import { ActionButton, InlineMessage, ScreenHeader, PageArt } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { usePlayback } from './usePlayback';
import { theme } from '../theme';

export type RoutePlayer = {
  kind: 'player';
  playSessionId: string;
  voiceId: string;
  title: string;
  audioUrl: string;
  duration: number | null;
  resumeAt: number;
  pageId?: string;
  notice?: string;
  storePath?: string;
  demoAudioSource?: number;
  artwork?: ImageSourcePropType;
  pageTitle?: string;
};

type PlayerScreenProps = {
  route: RoutePlayer;
  minimized?: boolean;
  onProgress?: (id: string, positionSeconds: number, isCompleted: boolean) => void;
  onRetry?: (positionSeconds: number) => void;
  onStarted?: (route: RoutePlayer) => void;
  onExpand?: () => void;
  onClose?: () => void;
  onQueue?: () => void;
  onBack: () => void;
  onStore: () => void;
  onDownload: () => void;
};

export function PlayerScreen({ route, onBack, onStore, onDownload, onQueue, onStarted, onProgress, onRetry, minimized, onExpand, onClose }: PlayerScreenProps) {
  const isDemo = route.demoAudioSource !== undefined;
  const { player, status } = usePlayback(route.demoAudioSource ?? route.audioUrl);
  const announced = useRef(false);
  const [trackWidth, setTrackWidth] = useState(0);
  useEffect(() => {
    if (status.playing && !announced.current) { announced.current = true; onStarted?.(route); }
  }, [status.playing, onStarted, route]);
  const resumeAt = Number.isFinite(route.resumeAt) ? Math.max(0, route.resumeAt) : 0;
  const currentTime = useRef(resumeAt);
  const lastProgress = useRef(resumeAt);
  const completedOnce = useRef(false);
  const initialized = useRef(false);
  const wasPlaying = useRef(false);
  const progressQueue = useRef(Promise.resolve());
  const lastReport = useRef('');
  const generation = useRef(api.sessionGeneration());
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
    if (isDemo || !initialized.current || generation.current !== api.sessionGeneration()) return Promise.resolve();
    const positionSecondsSafe = Math.max(0, Math.floor(positionSeconds));
    const key = `${positionSecondsSafe}:${completed}:${isSeek}`;
    if (lastReport.current === key) return progressQueue.current;
    lastReport.current = key;
    onProgress?.(route.voiceId, positionSecondsSafe, completed);
    lastProgress.current = positionSecondsSafe;
    // Preserve report order so an earlier update cannot overwrite a later seek.
    progressQueue.current = progressQueue.current
      .then(() => {
        if (generation.current !== api.sessionGeneration()) return;
        return api.reportProgress(route.voiceId, { playSessionId: route.playSessionId, positionSeconds: positionSecondsSafe, completed, isSeek });
      })
      .catch(() => { if (lastReport.current === key) lastReport.current = ''; });
    return progressQueue.current;
  }, [isDemo, route.voiceId, route.playSessionId, onProgress]);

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
    void saveProgress();
    onBack();
  }, [onBack, saveProgress]);
  const setRate = useCallback((next: number) => {
    try { player.setPlaybackRate(next); setSpeed(next); setPlaybackError(''); }
    catch (e) { setPlaybackError(messageFor(e)); }
  }, [player]);

  const percent = duration > 0 ? Math.max(0, Math.min(100, position * 100 / duration)) : 0;
  const progress = <View accessibilityRole="progressbar" accessibilityLabel="پیشرفت پخش"
    aria-valuemin={0} aria-valuemax={duration || 1} aria-valuenow={Math.min(duration || 1, position)}
    accessibilityValue={{ min: 0, max: duration || 1, now: Math.min(duration || 1, position), text: formatTime(position) + ' از ' + formatTime(duration) }} style={styles.timeline}>
    <View style={[styles.fill, { width: (percent + '%') as `${number}%` }]} />
    {!minimized && <View style={[styles.thumb, { left: (percent + '%') as `${number}%` }]} />}
  </View>;
  const loadFailed = !!status.error || (!!playbackError && !initialized.current);
  const retry = () => onRetry?.(Math.floor(position));
  const toggle = loadFailed && onRetry
    ? <Pressable onPress={retry} accessibilityRole="button" accessibilityLabel="تلاش دوباره برای پخش" style={minimized ? styles.miniAction : styles.playButton}>
        <AppIcon name="refresh" size={minimized ? 23 : 32} />
      </Pressable>
    : <Pressable onPress={togglePlayback} accessibilityRole="button" accessibilityLabel={status.playing ? 'مکث' : 'پخش'}
    disabled={initializing} accessibilityState={{ disabled: initializing, busy: initializing }} style={minimized ? styles.miniAction : styles.playButton}>
    <AppIcon name={status.playing ? 'pause' : 'play'} size={minimized ? 23 : 32} />
  </Pressable>;
  const subtitle = route.pageTitle || (isDemo ? 'نمونهٔ شنوک' : 'شنوک');
  const error = playbackError || (loadFailed ? 'دریافت صدا ممکن نشد. برای تلاش دوباره، دکمهٔ بازپخش را بزنید.' : status.needsGesture ? 'برای شروع، دکمهٔ پخش را لمس کنید.' : '');
  const art = (size: number) => <PageArt title={subtitle} size={size} source={isDemo ? route.artwork : undefined}
    cover={route.artwork && typeof route.artwork === 'object' && 'uri' in route.artwork ? route.artwork.uri : undefined} radius={minimized ? 22 : 32} />;
  if (minimized) return <View style={styles.strip}>
    <View style={styles.miniRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={'باز کردن پخش‌کننده ' + route.title} onPress={onExpand} style={styles.miniCopy}>
        {art(44)}<View style={styles.copy}><Text numberOfLines={1} style={styles.miniTitle}>{route.title}</Text>
          <Text numberOfLines={1} style={styles.small}>{error || (initializing ? 'آماده‌سازی…' : subtitle)}</Text></View>
      </Pressable>
      {toggle}
      <Pressable accessibilityRole="button" accessibilityLabel="بستن پخش‌کننده" onPress={onClose} style={styles.miniAction}><AppIcon name="close" size={21} color={theme.colors.muted} /></Pressable>
    </View>
    {progress}
  </View>;
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.playerPage} showsVerticalScrollIndicator={false}>
    <ScreenHeader title="در حال پخش" onBack={leavePlayer} />
    <View style={styles.art}>{art(196)}</View>
    <Text style={styles.title}>{route.title}</Text>
    <Text style={styles.meta}>{subtitle}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="رفتن به نقطه‌ای از صدا" disabled={initializing || !duration}
      onLayout={event => setTrackWidth(event.nativeEvent.layout.width)}
      onPress={event => { if (trackWidth) void seek(duration * event.nativeEvent.locationX / trackWidth - position); }}
      style={styles.seek}>{progress}</Pressable>
    <View style={styles.timeRow}><Text style={styles.small}>{formatTime(position)}</Text><Text style={styles.small}>{formatTime(duration)}</Text></View>
    <View style={styles.controls}>
      <Pressable onPress={() => seek(-15)} accessibilityRole="button" accessibilityLabel="۱۵ ثانیه عقب" disabled={initializing} style={styles.skip}><Text style={styles.skipLabel}>−۱۵</Text></Pressable>
      {toggle}
      <Pressable onPress={() => seek(15)} accessibilityRole="button" accessibilityLabel="۱۵ ثانیه جلو" disabled={initializing} style={styles.skip}><Text style={styles.skipLabel}>+۱۵</Text></Pressable>
    </View>
    <View style={styles.extras}>
      <Pressable onPress={() => setRate(nextSpeed)} accessibilityRole="button" accessibilityLabel={'سرعت پخش ' + speedLabel + ' برابر'} disabled={initializing} style={styles.pill}><Text accessibilityLiveRegion="polite" style={styles.pillText}>{speedLabel}×</Text></Pressable>
      {isDemo ? <Text style={styles.small}>نمونهٔ محلی شنوک</Text> : <>
        <Pressable accessibilityRole="button" accessibilityLabel="افزودن به فهرست" style={styles.pill} onPress={onQueue}><AppIcon name="plus" /><Text style={styles.pillText}>فهرست</Text></Pressable>
        <Pressable onPress={onDownload} accessibilityRole="button" accessibilityLabel="ثبت درخواست دریافت فایل" style={styles.pill}><AppIcon name="download" /><Text style={styles.pillText}>درخواست دریافت</Text></Pressable>
      </>}
    </View>
    {error ? <InlineMessage message={error} error /> : initializing || status.isBuffering ? <InlineMessage message="در حال آماده‌سازی صدا…" /> : null}
    {route.notice ? <InlineMessage message={route.notice} /> : null}
    {route.storePath && route.pageId ? <ActionButton label="مشاهده وضعیت فروشگاه" variant="secondary" onPress={onStore} /> : null}
  </ScrollView>;
}
function persianNumber(value: string) {
  return value.replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}
function formatTime(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.floor(Math.max(0, seconds)) : 0;
  return persianNumber(Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0'));
}
const c = theme.colors;
const styles = StyleSheet.create({
  scroll: { flex: 1 },
  playerPage: { paddingHorizontal: 20, paddingTop: 15, paddingBottom: 28 },
  strip: { backgroundColor: c.surfaceRaised, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 14, paddingTop: 11, gap: 9, boxShadow: '0 -6px 16px #10131855' },
  miniRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  miniCopy: { flexDirection: 'row-reverse', alignItems: 'center', flex: 1, gap: 10, minHeight: 44, minWidth: 44 },
  miniTitle: { color: c.white, textAlign: 'right', fontFamily: theme.fontBold, fontSize: 13, lineHeight: 22 },
  copy: { flex: 1, minWidth: 0 },
  miniAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  art: { alignSelf: 'center', borderRadius: 32, marginVertical: 25, ...theme.elevation.lg },
  title: { color: c.ink, fontFamily: theme.fontBold, fontSize: 20, lineHeight: 32, textAlign: 'right', marginTop: 10 },
  meta: { color: c.muted, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 24, textAlign: 'right', marginTop: 3 },
  small: { color: c.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 21, textAlign: 'right', fontVariant: ['tabular-nums'] },
  seek: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  timeline: { height: 4, borderRadius: 4, backgroundColor: '#191D22', pointerEvents: 'none' },
  fill: { height: 4, backgroundColor: c.accent, borderRadius: 4 },
  thumb: { position: 'absolute', top: -4, marginLeft: -6, height: 12, width: 12, backgroundColor: c.accent, borderRadius: 6, boxShadow: '0 0 8px #26ABF77D' },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -7 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 30, marginTop: 23 },
  playButton: { width: 70, height: 70, borderRadius: 35, backgroundColor: c.surfaceRaised, alignItems: 'center', justifyContent: 'center', ...theme.elevation.lg },
  skip: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center', backgroundColor: c.surfaceSoft, borderRadius: 24, ...theme.elevation.sm },
  skipLabel: { color: c.ink, fontSize: 15, fontFamily: theme.fontBold, writingDirection: 'ltr' },
  extras: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginVertical: 28 },
  pill: { minWidth: 48, minHeight: 44, flexDirection: 'row-reverse', gap: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, backgroundColor: c.surface, borderRadius: 24, ...theme.elevation.sm },
  pillText: { color: c.ink, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22 },
});
