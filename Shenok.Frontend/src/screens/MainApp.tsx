import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { api, makeClientId, messageFor } from '../api/client';
import type { PageDetail, PageVoice, PlaylistSummary, UserProfile } from '../api/types';
import { DemoPageScreen } from '../demo/DemoPages';
import { findDemoPage, type DemoEpisode, type DemoPage } from '../demo/catalog';
import { HomeScreen, type Sort, type RecentPage } from './HomeScreen';
import { SearchScreen } from './SearchScreen';
import { PageDetailScreen } from './PageDetailScreen';
import { LibraryScreen } from './LibraryScreen';
import { ProfileScreen } from './ProfileScreen';
import { PlayerScreen, type RoutePlayer } from './PlayerScreen';
import { ScanScreen } from './ScanScreen';
import { SettingsScreen } from './SettingsScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { RecentScreen } from './RecentScreen';
import { PlaylistScreen } from './PlaylistScreen';
import { StoreScreen } from './StoreScreen';
import { CreatorScreen } from './CreatorScreen';
import { BottomDock, type DockTab } from '../components/BottomDock';
import { ActionButton, InlineMessage } from '../components/ui';
import { theme } from '../theme';
import { persianNumber } from '../content/format';


type Route =
  | { kind: 'tab' }
  | { kind: 'page'; pageId: string }
  | { kind: 'demo-page'; pageId: string }
  | { kind: 'settings' }
  | { kind: 'notifications' }
  | { kind: 'recent' }
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'store'; pageId: string }
  | { kind: 'creator' };

export function MainApp() {
  const [tab, setTab] = useState<DockTab>('home');
  const [progress, setProgress] = useState<Record<string, Pick<PageVoice, 'positionSeconds' | 'isCompleted'>>>({});
  const voiceTitles = useRef<Record<string, string>>({});
  const collectTitles = useCallback((page: PageDetail) => {
    for (const voice of page.voices) voiceTitles.current[voice.id] = voice.title;
  }, []);
  const noteProgress = useCallback((id: string, positionSeconds: number, isCompleted: boolean) => {
    setProgress(current => ({ ...current, [id]: { positionSeconds, isCompleted } }));
  }, []);
  const [attempt, setAttempt] = useState(0);
  const [track, setTrack] = useState<RoutePlayer | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [recent, setRecent] = useState<RecentPage[]>([]);
  const [sort, setSort] = useState<Sort>('newest');
  const [notice, setNotice] = useState('');
  const [profileError, setProfileError] = useState('');
  const [librarySection, setLibrarySection] = useState<'following' | 'favorites' | 'playlists' | 'downloads'>('following');
  const playbackRequest = useRef(0);
  const scanOrigin = useRef<DockTab>('home');
  const [route, setRoute] = useState<Route>({ kind: 'tab' });
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [playlistPicker, setPlaylistPicker] = useState<{ voiceId: string; lists: PlaylistSummary[]; hasMore: boolean } | null>(null);
  const [playlistBusy, setPlaylistBusy] = useState(false);
  const [playlistError, setPlaylistError] = useState('');
  const pickerGeneration = useRef(0);

  function reloadProfile() {
    setProfileError('');
    api.me().then(setProfile).catch(e => setProfileError(messageFor(e)));
  }
  useEffect(() => { reloadProfile(); return () => { playbackRequest.current++; }; }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => () => { pickerGeneration.current++; }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (expanded) { setExpanded(false); return true; }
      if (route.kind !== 'tab') { back(); return true; }
      if (tab !== 'home') { tabTo(tab === 'scan' ? scanOrigin.current : 'home'); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [route.kind, tab, expanded]);

  function openPage(pageId: string) { setRoute({ kind: 'page', pageId }); }
  function openDemoPage(pageId: string) { setRoute({ kind: 'demo-page', pageId }); }
  function playDemo(page: DemoPage, episode: DemoEpisode) {
    playbackRequest.current++; setBusy(false); setExpanded(true);
    setTrack({ kind: 'player', playSessionId: makeClientId(), voiceId: episode.id, title: episode.title, audioUrl: `demo:${episode.id}`, duration: episode.duration, resumeAt: 0, pageId: page.id, demoAudioSource: episode.audioSource, artwork: page.cover, pageTitle: page.title });
  }
  async function playVoice(voiceId: string, title: string, pageId?: string, direct?: { audioUrl: string; duration: number | null; resumeAt?: number }, resumeAt = 0, pageTitle?: string, cover?: string | null) {
    if (busy) return;
    const request = ++playbackRequest.current;
    setNotice('');
    setBusy(true);
    try {
      const playback = direct ?? await api.startPlayback(voiceId);
      if (request !== playbackRequest.current) return;
      const notice = 'notice' in playback ? playback.notice : undefined;
      const storePath = 'storePath' in playback ? playback.storePath : undefined;
      voiceTitles.current[voiceId] = title;
      setExpanded(true);
      setTrack({ kind: 'player', playSessionId: makeClientId(), voiceId, title, pageTitle, artwork: cover ? { uri: cover } : undefined, audioUrl: playback.audioUrl, duration: playback.duration, resumeAt: direct?.resumeAt ?? resumeAt, pageId, notice, storePath });
    } catch (error) { if (request === playbackRequest.current) setNotice(messageFor(error)); }
    finally { if (request === playbackRequest.current) setBusy(false); }
  }

  async function retryPlayback(position: number) {
    if (!track || busy) return;
    const request = ++playbackRequest.current;
    setBusy(true); setNotice('');
    try {
      const renewed = track.demoAudioSource === undefined ? await api.startPlayback(track.voiceId) : {};
      if (request !== playbackRequest.current) return;
      setTrack({ ...track, ...renewed, resumeAt: position });
      setAttempt(n => n + 1);
    } catch (error) { if (request === playbackRequest.current) setNotice(messageFor(error)); }
    finally { if (request === playbackRequest.current) setBusy(false); }
  }

  async function addVoiceToPlaylist(voiceId: string) {
    const generation = ++pickerGeneration.current;
    setPlaylistPicker({ voiceId, lists: [], hasMore: false });
    setPlaylistBusy(true); setPlaylistError('');
    try {
      const lists = await api.listPlaylists(undefined, 20, 0);
      if (generation === pickerGeneration.current) setPlaylistPicker({ voiceId, lists, hasMore: lists.length === 20 });
    } catch (error) { if (generation === pickerGeneration.current) setPlaylistError(messageFor(error)); }
    finally { if (generation === pickerGeneration.current) setPlaylistBusy(false); }
  }

  function closePlaylistPicker() {
    pickerGeneration.current++; setPlaylistPicker(null); setPlaylistBusy(false); setPlaylistError('');
  }

  async function morePlaylists() {
    if (!playlistPicker || playlistBusy) return;
    const generation = pickerGeneration.current;
    const picker = playlistPicker;
    setPlaylistBusy(true); setPlaylistError('');
    try {
      const lists = await api.listPlaylists(undefined, 20, picker.lists.length);
      if (generation === pickerGeneration.current) setPlaylistPicker({ ...picker, lists: [...picker.lists, ...lists], hasMore: lists.length === 20 });
    } catch (error) { if (generation === pickerGeneration.current) setPlaylistError(messageFor(error)); }
    finally { if (generation === pickerGeneration.current) setPlaylistBusy(false); }
  }

  async function choosePlaylist(playlistId?: string) {
    if (!playlistPicker || playlistBusy) return;
    const generation = pickerGeneration.current;
    const { voiceId } = playlistPicker;
    setPlaylistBusy(true); setPlaylistError('');
    try {
      if (playlistId) {
        const current = await api.getPlaylist(playlistId);
        if (generation !== pickerGeneration.current) return;
        await api.replacePlaylistVoices(playlistId, [...new Set([...current.voices, voiceId])]);
      } else { await api.createPlaylist('فهرست شنیدنی من', [voiceId]); }
      if (generation === pickerGeneration.current) {
        closePlaylistPicker(); setNotice('قسمت به فهرست اضافه شد.');
      }
    } catch (error) { if (generation === pickerGeneration.current) setPlaylistError(messageFor(error)); }
    finally { if (generation === pickerGeneration.current) setPlaylistBusy(false); }
  }

  async function requestDownload(voiceId: string) {
    try {
      const item = await api.requestDownload(voiceId);
      setNotice(item.status === 'Completed' ? 'درخواست دریافت تکمیل شده است.' : 'درخواست دریافت در کتابخانه ثبت شد.');
    } catch (error) { setNotice(messageFor(error)); }
  }

  function tabTo(next: DockTab) {
    if (next === 'scan' && tab !== 'scan') scanOrigin.current = tab;
    playbackRequest.current++;
    setNotice(''); setBusy(false); setExpanded(false); setTab(next); setRoute({ kind: 'tab' });
  }
  function search(query = '', order: Sort = 'newest') {
    setSearchQuery(query); setSort(order); tabTo('search');
  }
  function remember(item: RoutePlayer) {
    const { pageId, pageTitle, artwork, demoAudioSource } = item;
    if (pageId && pageTitle) setRecent(list => [{ id: pageId, title: pageTitle, local: demoAudioSource !== undefined, cover: artwork }, ...list.filter(p => p.id !== pageId)].slice(0, 10));
  }
  const demoPage = route.kind === 'demo-page' ? findDemoPage(route.pageId) : undefined;
  function back() { playbackRequest.current++; setBusy(false); setRoute({ kind: 'tab' }); setNotice(''); }
  const isScan = tab === 'scan' && route.kind === 'tab';
  return <View style={styles.root}>
    <View style={[styles.content, expanded && styles.hidden]}>
      {route.kind === 'tab' && tab === 'home' && <HomeScreen onOpenPage={openPage} onOpenDemoPage={openDemoPage} recent={recent} profile={profile} onProfile={() => tabTo('profile')} onSettings={() => setRoute({ kind: 'settings' })} onNotifications={() => setRoute({ kind: 'notifications' })} onRecent={() => setRoute({ kind: 'recent' })} onSearch={search} onLibrary={() => tabTo('library')} onScan={() => tabTo('scan')} />}
      {tab === 'search' && <View style={route.kind === 'tab' ? styles.content : styles.hidden}>
        <SearchScreen initialSort={sort} initialQuery={searchQuery} onScan={() => tabTo('scan')} onOpenPage={openPage} onOpenDemoPage={openDemoPage} />
      </View>}
      {route.kind === 'tab' && tab === 'library' && <LibraryScreen initialSection={librarySection} onSection={setLibrarySection} onSearch={() => search()} onOpenPage={openPage} onOpenPlaylist={(playlistId) => setRoute({ kind: 'playlist', playlistId })} onPlay={playVoice} />}
      {route.kind === 'tab' && tab === 'profile' && (profileError ? <><InlineMessage message={profileError} error /><ActionButton label="تلاش دوباره" onPress={reloadProfile} /></> : <ProfileScreen profile={profile} onUpdated={setProfile} onSettings={() => setRoute({ kind: 'settings' })} onCreator={() => setRoute({ kind: 'creator' })} />)}
      {route.kind === 'page' && <PageDetailScreen pageId={route.pageId} progress={progress} onScan={() => tabTo('scan')} onPageLoaded={collectTitles} onBack={back} onPlay={(voice, page) => playVoice(voice.id, voice.title, route.pageId, undefined, voice.isCompleted ? 0 : voice.positionSeconds, page.title, page.coverUrl)} onAddToPlaylist={addVoiceToPlaylist} onRequestDownload={requestDownload} onProfileUpdate={reloadProfile} />}
      {route.kind === 'demo-page' && demoPage && <DemoPageScreen page={demoPage} onBack={back} onPlay={(episode) => playDemo(demoPage, episode)} />}
      {tab === 'scan' && <ScanScreen active={isScan && !expanded} onBack={() => tabTo(scanOrigin.current)} onOpenPage={openPage} onPlay={(result) => playVoice(result.voice.id, result.voice.title, result.page.id, { audioUrl: result.voice.audioUrl, duration: result.voice.duration, resumeAt: result.resumePositionSeconds }, 0, result.page.title)} />}
      {route.kind === 'settings' && <SettingsScreen onBack={back} />}
      {route.kind === 'notifications' && <NotificationsScreen onBack={back} onLibrary={() => tabTo('library')} />}
      {route.kind === 'recent' && <RecentScreen recent={recent} onBack={back} onOpen={page => (page.local ? openDemoPage : openPage)(page.id)} />}
      {route.kind === 'playlist' && <PlaylistScreen playlistId={route.playlistId} titles={voiceTitles.current} onBack={back} onPlay={playVoice} />}
      {route.kind === 'store' && <StoreScreen pageId={route.pageId} onBack={back} />}
      {route.kind === 'creator' && <CreatorScreen onBack={back} />}
    </View>
    {track && <PlayerScreen key={track.playSessionId + ':' + attempt} onRetry={retryPlayback} route={track} minimized={!expanded} onStarted={remember} onProgress={noteProgress}
      onExpand={() => setExpanded(true)} onClose={() => { playbackRequest.current++; setBusy(false); setTrack(null); setExpanded(false); }}
      onBack={() => setExpanded(false)} onStore={() => { if (track.pageId) { setExpanded(false); setRoute({ kind: 'store', pageId: track.pageId }); } }}
      onDownload={() => requestDownload(track.voiceId)} onQueue={() => addVoiceToPlaylist(track.voiceId)} />}
    {notice ? <Pressable accessibilityRole="button" accessibilityLabel="بستن پیام" onPress={() => setNotice('')} style={styles.notice}><Text accessibilityLiveRegion="polite" style={styles.noticeText}>{notice}</Text></Pressable> : null}
    {busy ? <View style={styles.busyBar}><ActivityIndicator color={theme.colors.accent} /><Text style={styles.busyText}>در حال دریافت لینک پخش…</Text></View> : null}
    <BottomDock active={tab} onSelect={tabTo} />
    <Modal visible={playlistPicker !== null} transparent animationType="slide" onRequestClose={closePlaylistPicker}>
      <View style={styles.pickerBackdrop}>
        <View accessibilityViewIsModal style={styles.pickerPanel}>
          <Text accessibilityRole="header" style={styles.pickerTitle}>افزودن به فهرست پخش</Text>
          <ScrollView style={styles.pickerList} contentContainerStyle={styles.pickerListContent}>
            {playlistPicker?.lists.map((list) => <Pressable key={list.id} accessibilityRole="button" accessibilityLabel={`انتخاب فهرست ${list.name}`} disabled={playlistBusy} onPress={() => void choosePlaylist(list.id)} style={styles.pickerRow}>
              <Text style={styles.pickerName}>{list.name}</Text>
              <Text style={styles.busyText}>{persianNumber(list.voiceCount)} قسمت</Text>
            </Pressable>)}
            {!playlistBusy && !playlistError && playlistPicker?.lists.length === 0 ? <Text style={styles.pickerEmpty}>هنوز فهرستی نساخته‌اید.</Text> : null}
          </ScrollView>
          {playlistBusy ? <ActivityIndicator color={theme.colors.accent} /> : null}
          {playlistError ? <><InlineMessage message={playlistError} error /><ActionButton label="تلاش دوباره" variant="secondary" disabled={playlistBusy} onPress={() => { if (playlistPicker) void addVoiceToPlaylist(playlistPicker.voiceId); }} /></> : null}
          {playlistPicker?.hasMore ? <ActionButton label="نمایش فهرست‌های بیشتر" variant="secondary" disabled={playlistBusy} onPress={() => void morePlaylists()} /> : null}
          <ActionButton label="ساخت فهرست جدید و افزودن قسمت" disabled={playlistBusy} onPress={() => void choosePlaylist()} />
          <ActionButton label="انصراف" variant="secondary" onPress={closePlaylistPicker} />
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  content: { flex: 1 },
  hidden: { display: 'none' },
  notice: { padding: 12, marginHorizontal: 16, backgroundColor: theme.colors.accentTint, borderRadius: 18 },
  noticeText: { color: theme.colors.ink, fontFamily: theme.fontRegular, textAlign: 'center', lineHeight: 24 },
  busyBar: { position: 'absolute', top: 55, alignSelf: 'center', flexDirection: 'row-reverse', gap: 8, backgroundColor: theme.colors.surface, padding: 10, borderRadius: 14, elevation: 4 },
  busyText: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22 },
  pickerBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: theme.colors.overlayBackdrop },
  pickerPanel: { maxHeight: '85%', borderRadius: 24, padding: 20, gap: 12, backgroundColor: theme.colors.surface },
  pickerTitle: { fontFamily: theme.fontBold, fontSize: 18, lineHeight: 31, color: theme.colors.heading, textAlign: 'right' },
  pickerList: { flexShrink: 1 },
  pickerListContent: { gap: 8 },
  pickerRow: { minHeight: 56, justifyContent: 'center', gap: 4, padding: 12, backgroundColor: theme.colors.panel, borderRadius: 12, alignItems: 'flex-end' },
  pickerName: { fontFamily: theme.fontBold, color: theme.colors.ink, textAlign: 'right' },
  pickerEmpty: { textAlign: 'right', color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 24, paddingVertical: 12 },
});
