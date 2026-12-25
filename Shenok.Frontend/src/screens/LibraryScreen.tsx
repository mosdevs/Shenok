import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { DownloadItem, PageCard, PlaylistSummary } from '../api/types';
import { ActionButton, AsyncState, Card, EmptyNotice, Field, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { theme } from '../theme';

type LibraryScreenProps = {
  onOpenPage: (id: string) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onPlay: (voiceId: string, title: string) => void;
};

export function LibraryScreen({ onOpenPage, onOpenPlaylist, onPlay }: LibraryScreenProps) {
  const [section, setSection] = useState<'following' | 'favorites' | 'playlists' | 'downloads'>('following');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      if (section === 'following') setPages(await api.listFollowing());
      else if (section === 'favorites') setPages(await api.listFavorites());
      else if (section === 'playlists') setPlaylists(await api.listPlaylists());
      else setDownloads(await api.listDownloads());
    } catch (e) { setError(messageFor(e)); }
    finally { setLoading(false); }
  }, [section]);
  useEffect(() => { load(); }, [section, load]);

  const createPlaylist = useCallback(async () => {
    if (!name.trim()) return;
    try {
      await api.createPlaylist(name.trim());
      setName('');
      await load();
    } catch (e) { setError(messageFor(e)); }
  }, [name, load]);

  const isCatalog = section === 'following' || section === 'favorites';
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.colors.coral} />}>
    <ScreenHeader title="کتابخانه من" subtitle="فهرست‌های شخصی و صفحه‌های ذخیره‌شده" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentRow}>
      {([['following', 'دنبال‌شده‌ها'], ['favorites', 'پسندیده‌ها'], ['playlists', 'فهرست‌ها'], ['downloads', 'دانلودها']] as const).map(([key, label]) => <Segment key={key} label={label} active={section === key} onPress={() => setSection(key)} />)}
    </ScrollView>
    {error ? <InlineMessage message={error} error /> : null}
    <AsyncState loading={loading} error={error} empty={!loading && !error && pages.length === 0}
      onRetry={() => void load()}
      emptyTitle="کتابخانه‌تان هنوز خالی است"
      emptyDetail={section === 'following' ? 'صفحه‌ای را دنبال کنید تا اینجا ببینید.' : 'صفحه‌ای را پسند کنید تا در این بخش ذخیره شود.'}>
      {isCatalog ? pages.map((page) => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />) : null}
    </AsyncState>
    {section === 'playlists' ? <>
      <Card style={styles.createCard}><Text style={styles.rowTitle}>فهرست شنیدنی بسازید</Text><Field label="نام فهرست" value={name} onChangeText={setName} placeholder="مثلاً مسیرهای آرام" /><ActionButton label="ساخت فهرست" onPress={createPlaylist} disabled={!name.trim()} /></Card>
      {!loading && !playlists.length ? <EmptyNotice title="فهرستی ندارید" detail="با ساخت فهرست می‌توانید قسمت‌ها را کنار هم نگه دارید." /> : null}
      {playlists.map((item) => <Pressable key={item.id} onPress={() => onOpenPlaylist(item.id)} style={styles.listRow}><View style={styles.rowText}><Text style={styles.rowTitle}>{item.name}</Text><Text style={styles.rowMeta}>{item.voiceCount} قسمت</Text></View><Text style={styles.rowArrow}>‹</Text></Pressable>)}
    </> : null}
    {section === 'downloads' ? <>
      <InlineMessage message="این فهرست فقط وضعیت درخواست را نشان می‌دهد؛ API فایل صوتی آفلاین تحویل نمی‌دهد." />
      {!loading && !downloads.length ? <EmptyNotice title="درخواستی ثبت نشده" detail="درخواست‌های ثبت‌شده برای قسمت‌ها اینجا دیده می‌شوند." /> : null}
      {downloads.map((item) => <View key={item.voiceId} style={styles.listRow}><PageArt title={item.title || 'قسمت'} size={54} /><View style={styles.rowText}><Text style={styles.rowTitle}>{item.title || 'قسمت صوتی'}</Text><Text style={styles.rowMeta}>{item.status === 'Completed' ? 'ثبت‌شده به‌عنوان تکمیل' : 'در انتظار'} · بدون فایل آفلاین</Text></View><Text style={styles.rowMeta}>↓</Text></View>)}
    </> : null}
  </ScrollView>;
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.segment, active && styles.segmentActive]}><Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  segmentRow: { flexDirection: 'row-reverse', gap: 8, paddingVertical: 5 },
  segment: { paddingHorizontal: 15, paddingVertical: 10, borderRadius: 15, backgroundColor: theme.colors.surfaceSoft },
  segmentActive: { backgroundColor: theme.colors.coral },
  segmentText: { color: theme.colors.ink, fontSize: 12, fontWeight: '700' },
  segmentTextActive: { color: theme.colors.white },
  createCard: { marginTop: 13 },
  rowText: { flex: 1 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderRadius: 18, padding: 12, marginBottom: 9 },
  rowArrow: { color: theme.colors.muted, fontSize: 26, paddingHorizontal: 3 },
});
