import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Modal, Pressable, ScrollView, Text, View, StyleSheet, type ImageSourcePropType } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PlaylistSummary, UserProfile } from '../api/types';
import { DemoPageScreen } from '../demo/DemoPages';
import { findDemoPage, type DemoEpisode, type DemoPage } from '../demo/catalog';
import { HomeScreen } from './HomeScreen';
import { SearchScreen } from './SearchScreen';
import { PageDetailScreen } from './PageDetailScreen';
import { LibraryScreen } from './LibraryScreen';
import { ProfileScreen } from './ProfileScreen';
import { PlayerScreen } from './PlayerScreen';
import { ScanScreen } from './ScanScreen';
import { SettingsScreen } from './SettingsScreen';
import { PlaylistScreen } from './PlaylistScreen';
import { StoreScreen } from './StoreScreen';
import { CreatorScreen } from './CreatorScreen';
import { EditorialDetailScreen } from './EditorialDetailScreen';
import { CategoryScreen } from './CategoryScreen';
import { FeedSectionScreen } from './FeedSectionScreen';
import { CollectionScreen } from './CollectionScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { FiltersScreen } from './FiltersScreen';
import { BottomDock } from '../components/BottomDock';
import { ActionButton, InlineMessage } from '../components/ui';
import { theme } from '../theme';
import { persianNumber, type EditorialItem, type HomeCategory } from '../content/editorial';
import type { HomeFeedSection } from '../api/types';

type TabKey = 'home' | 'search' | 'library' | 'profile';
type Route =
  | { kind: 'tab' }
  | { kind: 'page'; pageId: string }
  | { kind: 'demo-page'; pageId: string }
  | { kind: 'player'; voiceId: string; title: string; audioUrl: string; duration: number | null; resumeAt: number; pageId?: string; notice?: string; storePath?: string; demoAudioSource?: number; artwork?: ImageSourcePropType; pageTitle?: string }
  | { kind: 'scan' }
  | { kind: 'settings' }
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'store'; pageId: string }
  | { kind: 'creator' }
  | { kind: 'editorial'; item: EditorialItem }
  | { kind: 'category'; category: HomeCategory; live?: boolean }
  | { kind: 'feed'; sectionKey: HomeFeedSection['key']; title: string }
  | { kind: 'collection' }
  | { kind: 'notifications' }
  | { kind: 'filters' };

export function MainApp({ onSignedOut }: { onSignedOut: () => void }) {
  const [tab, setTab] = useState<TabKey>('home');
  const [route, setRoute] = useState<Route>({ kind: 'tab' });
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [playlistPicker, setPlaylistPicker] = useState<{ voiceId: string; lists: PlaylistSummary[]; hasMore: boolean } | null>(null);
  const [playlistBusy, setPlaylistBusy] = useState(false);
  const [playlistError, setPlaylistError] = useState('');
  const pickerGeneration = useRef(0);

  useEffect(() => { api.me().then(setProfile).catch(() => undefined); }, []);
  useEffect(() => () => { pickerGeneration.current++; }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.kind !== 'tab') { setRoute({ kind: 'tab' }); return true; }
      if (tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [route.kind, tab]);

  function openPage(pageId: string) { setRoute({ kind: 'page', pageId }); }
  function openDemoPage(pageId: string) { setRoute({ kind: 'demo-page', pageId }); }
  function openEditorial(item: EditorialItem) { setRoute({ kind: 'editorial', item }); }
  function openCategory(category: HomeCategory, live?: boolean) { setRoute({ kind: 'category', category, live }); }
  function openFeed(sectionKey: HomeFeedSection['key'], title: string) { setRoute({ kind: 'feed', sectionKey, title }); }
  function openCollection() { setRoute({ kind: 'collection' }); }
  function openNotifications() { setRoute({ kind: 'notifications' }); }
  function openFilters() { setRoute({ kind: 'filters' }); }
  function playDemo(page: DemoPage, episode: DemoEpisode) {
    setRoute({ kind: 'player', voiceId: episode.id, title: episode.title, audioUrl: `demo:${episode.id}`, duration: episode.duration, resumeAt: 0, pageId: page.id, demoAudioSource: episode.audioSource, artwork: page.cover, pageTitle: page.title });
  }
  async function playVoice(voiceId: string, title: string, pageId?: string, direct?: { audioUrl: string; duration: number | null; resumeAt?: number }, resumeAt = 0) {
    setBusy(true);
    try {
      const playback = direct ?? await api.startPlayback(voiceId);
      const notice = 'notice' in playback ? playback.notice : undefined;
      const storePath = 'storePath' in playback ? playback.storePath : undefined;
      setRoute({ kind: 'player', voiceId, title, audioUrl: playback.audioUrl, duration: playback.duration, resumeAt: direct?.resumeAt ?? resumeAt, pageId, notice, storePath });
    } catch (error) { Alert.alert('خطا در شروع پخش', messageFor(error)); }
    finally { setBusy(false); }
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
        await api.replacePlaylistVoices(playlistId, [...new Set([...current.voices, voiceId])]);
      } else { await api.createPlaylist('فهرست شنیدنی من', [voiceId]); }
      if (generation === pickerGeneration.current) {
        closePlaylistPicker(); Alert.alert('انجام شد', 'قسمت به فهرست اضافه شد.');
      }
    } catch (error) { if (generation === pickerGeneration.current) setPlaylistError(messageFor(error)); }
    finally { if (generation === pickerGeneration.current) setPlaylistBusy(false); }
  }

  async function requestDownload(voiceId: string) {
    try {
      const item = await api.requestDownload(voiceId);
      Alert.alert('درخواست ثبت شد', `وضعیت: ${item.status === 'Completed' ? 'تکمیل‌شده' : 'در انتظار'}. فایل آفلاین هنوز در دسترس نیست.`);
    } catch (error) { Alert.alert('خطا', messageFor(error)); }
  }

  function tabTo(next: TabKey) { setTab(next); setRoute({ kind: 'tab' }); }
  const demoPage = route.kind === 'demo-page' ? findDemoPage(route.pageId) : undefined;

  return <View style={styles.root}>
    <View style={styles.content}>
      {route.kind === 'tab' && tab === 'home' && <HomeScreen onOpenPage={openPage} onOpenDemoPage={openDemoPage} onPlayDemo={playDemo} onSearch={(query = '') => { setSearchQuery(query); tabTo('search'); }} onLibrary={() => tabTo('library')} onOpenEditorial={openEditorial} onOpenCategory={openCategory} onOpenFeed={openFeed} onOpenCollection={openCollection} onOpenNotifications={openNotifications} onOpenFilters={openFilters} />}
      {route.kind === 'tab' && tab === 'search' && <SearchScreen key={searchQuery} initialQuery={searchQuery} onOpenPage={openPage} onOpenDemoPage={openDemoPage} />}
      {route.kind === 'tab' && tab === 'library' && <LibraryScreen onOpenPage={openPage} onOpenPlaylist={(playlistId) => setRoute({ kind: 'playlist', playlistId })} onPlay={playVoice} />}
      {route.kind === 'tab' && tab === 'profile' && <ProfileScreen profile={profile} onUpdated={setProfile} onSettings={() => setRoute({ kind: 'settings' })} onCreator={() => setRoute({ kind: 'creator' })} />}
      {route.kind === 'page' && <PageDetailScreen pageId={route.pageId} onBack={() => setRoute({ kind: 'tab' })} onPlay={(voice) => playVoice(voice.id, voice.title, route.pageId, undefined, voice.positionSeconds)} onAddToPlaylist={addVoiceToPlaylist} onRequestDownload={requestDownload} onProfileUpdate={() => api.me().then(setProfile).catch(() => undefined)} />}
      {route.kind === 'demo-page' && demoPage && <DemoPageScreen page={demoPage} onBack={() => setRoute({ kind: 'tab' })} onPlay={(episode) => playDemo(demoPage, episode)} />}
      {route.kind === 'editorial' && <EditorialDetailScreen item={route.item} onBack={() => setRoute({ kind: 'tab' })} onOpenDemoPage={openDemoPage} onSearch={() => tabTo('search')} />}
      {route.kind === 'category' && <CategoryScreen category={route.category} live={route.live} onBack={() => setRoute({ kind: 'tab' })} onOpenPage={openPage} onOpenEditorial={openEditorial} onSearch={() => tabTo('search')} />}
      {route.kind === 'feed' && <FeedSectionScreen sectionKey={route.sectionKey} title={route.title} onBack={() => setRoute({ kind: 'tab' })} onOpenPage={openPage} />}
      {route.kind === 'collection' && <CollectionScreen onBack={() => setRoute({ kind: 'tab' })} onOpenEditorial={openEditorial} onSearch={() => tabTo('search')} />}
      {route.kind === 'notifications' && <NotificationsScreen onBack={() => setRoute({ kind: 'tab' })} onLibrary={() => tabTo('library')} />}
      {route.kind === 'filters' && <FiltersScreen onBack={() => setRoute({ kind: 'tab' })} onOpenCategory={openCategory} />}
      {route.kind === 'player' && <PlayerScreen key={`${route.voiceId}-${route.audioUrl}`} route={route} onBack={() => setRoute(route.pageId ? { kind: route.demoAudioSource !== undefined ? 'demo-page' : 'page', pageId: route.pageId } : { kind: 'tab' })} onStore={() => route.pageId && setRoute({ kind: 'store', pageId: route.pageId })} onDownload={() => requestDownload(route.voiceId)} />}
      {route.kind === 'scan' && <ScanScreen onBack={() => setRoute({ kind: 'tab' })} onOpenPage={openPage} onPlay={(result) => playVoice(result.voice.id, result.voice.title, result.page.id, { audioUrl: result.voice.audioUrl, duration: result.voice.duration, resumeAt: result.resumePositionSeconds })} />}
      {route.kind === 'settings' && <SettingsScreen onBack={() => setRoute({ kind: 'tab' })} onSignOut={onSignedOut} />}
      {route.kind === 'playlist' && <PlaylistScreen playlistId={route.playlistId} onBack={() => setRoute({ kind: 'tab' })} onPlay={playVoice} />}
      {route.kind === 'store' && <StoreScreen pageId={route.pageId} onBack={() => setRoute({ kind: 'tab' })} />}
      {route.kind === 'creator' && <CreatorScreen onBack={() => setRoute({ kind: 'tab' })} />}
    </View>
    {busy ? <View style={styles.busyBar}><ActivityIndicator color={theme.colors.coral} /><Text style={styles.busyText}>در حال دریافت لینک پخش…</Text></View> : null}
    <BottomDock active={route.kind === 'tab' ? tab : undefined} onSelect={(next) => { if (next === 'search') setSearchQuery(''); tabTo(next); }} onScan={() => setRoute({ kind: 'scan' })} />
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
          {playlistBusy ? <ActivityIndicator color={theme.colors.coral} /> : null}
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
  root: { flex: 1, backgroundColor: theme.colors.background },
  content: { flex: 1 },
  busyBar: { position: 'absolute', top: 55, alignSelf: 'center', flexDirection: 'row-reverse', gap: 8, backgroundColor: theme.colors.surface, padding: 10, borderRadius: 14, elevation: 4 },
  busyText: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22 },
  pickerBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: theme.colors.overlayBackdrop },
  pickerPanel: { maxHeight: '85%', borderRadius: 24, padding: 20, gap: 12, backgroundColor: theme.colors.surface },
  pickerTitle: { fontFamily: theme.fontBold, fontSize: 18, lineHeight: 31, color: theme.colors.tealDeep, textAlign: 'right' },
  pickerList: { flexShrink: 1 },
  pickerListContent: { gap: 8 },
  pickerRow: { minHeight: 56, justifyContent: 'center', gap: 4, padding: 12, backgroundColor: theme.colors.tealTint, borderRadius: 12, alignItems: 'flex-end' },
  pickerName: { fontFamily: theme.fontBold, color: theme.colors.ink, textAlign: 'right' },
  pickerEmpty: { textAlign: 'right', color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 24, paddingVertical: 12 },
});
