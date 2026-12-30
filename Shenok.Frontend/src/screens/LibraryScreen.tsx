import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const requestId = useRef(0);
  const createPending = useRef(false);
  const segmentScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const activeSection = useRef(section);
  activeSection.current = section;

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true); setError('');
    try {
      if (section === 'following' || section === 'favorites') {
        const result = await (section === 'following' ? api.listFollowing() : api.listFavorites());
        if (currentRequest === requestId.current) setPages(result);
      } else if (section === 'playlists') {
        const result = await api.listPlaylists();
        if (currentRequest === requestId.current) setPlaylists(result);
      } else {
        const result = await api.listDownloads();
        if (currentRequest === requestId.current) setDownloads(result);
      }
    } catch (e) { if (currentRequest === requestId.current) setError(messageFor(e)); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [section]);
  useEffect(() => {
    setCreateError('');
    void load();
    return () => { requestId.current++; };
  }, [load]);

  const createPlaylist = useCallback(async () => {
    if (!name.trim() || createPending.current) return;
    createPending.current = true;
    setCreating(true); setCreateError('');
    try {
      await api.createPlaylist(name.trim());
      setName('');
      if (activeSection.current === 'playlists') await load();
    } catch (e) { setCreateError(messageFor(e)); }
    finally { createPending.current = false; setCreating(false); }
  }, [name, load]);

  const isCatalog = section === 'following' || section === 'favorites';
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.colors.coralDeep} />}>
    <ScreenHeader title="کتابخانه من" subtitle="فهرست‌های شخصی و صفحه‌های ذخیره‌شده" />
    <ScrollView ref={segmentScroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentRow} onContentSizeChange={() => segmentScroll.current?.scrollToEnd({ animated: false })}>
      {([['following', 'دنبال‌شده‌ها'], ['favorites', 'پسندیده‌ها'], ['playlists', 'فهرست‌ها'], ['downloads', 'دانلودها']] as const).map(([key, label]) => <Segment key={key} label={label} active={section === key} onPress={() => setSection(key)} />)}
    </ScrollView>
    <AsyncState loading={loading} error={error} empty={isCatalog && !loading && !error && pages.length === 0}
      onRetry={() => void load()}
      emptyTitle="کتابخانه‌تان هنوز خالی است"
      emptyDetail={section === 'following' ? 'صفحه‌ای را دنبال کنید تا اینجا ببینید.' : 'صفحه‌ای را پسند کنید تا در این بخش ذخیره شود.'}>
      {isCatalog ? pages.map((page) => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />) : null}
    {section === 'playlists' ? <>
      <Card style={styles.createCard} elevation="none">
        <Text accessibilityRole="header" style={styles.createTitle}>فهرست شنیدنی بسازید</Text>
        <Text style={styles.createDetail}>قسمت‌های دلخواهتان را برای هر حال‌وهوا کنار هم بچینید.</Text>
        <Field label="نام فهرست" value={name} onChangeText={setName} placeholder="مثلاً مسیرهای آرام" editable={!creating} maxLength={200} />
        {createError ? <InlineMessage message={createError} error /> : null}
        <ActionButton label="ساخت فهرست" onPress={createPlaylist} disabled={!name.trim()} loading={creating} />
      </Card>
      {playlists.length ? <SectionTitle title="فهرست‌های شما" /> : null}
      {!loading && !playlists.length ? <EmptyNotice title="فهرستی ندارید" detail="با ساخت فهرست می‌توانید قسمت‌ها را کنار هم نگه دارید." /> : null}
      {playlists.map((item, index) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`باز کردن فهرست ${item.name}؛ ${item.voiceCount.toLocaleString('fa-IR')} قسمت`} onPress={() => onOpenPlaylist(item.id)} style={({ pressed }) => [styles.listRow, pressed && styles.listRowPressed]}>
        <View style={[styles.listNumber, index % 2 === 1 && styles.listNumberWarm]}><Text style={[styles.listNumberText, index % 2 === 1 && styles.listNumberTextWarm]}>{(index + 1).toLocaleString('fa-IR')}</Text></View>
        <View style={styles.rowText}><Text numberOfLines={2} style={styles.rowTitle}>{item.name}</Text><Text style={styles.rowMeta}>{item.voiceCount.toLocaleString('fa-IR')} قسمت</Text></View>
        <Text style={styles.rowAction}>باز کردن</Text>
      </Pressable>)}
    </> : null}
    {section === 'downloads' ? <>
      <InlineMessage message="این فهرست فقط وضعیت درخواست را نشان می‌دهد؛ API فایل صوتی آفلاین تحویل نمی‌دهد." />
      {!loading && !downloads.length ? <EmptyNotice title="درخواستی ثبت نشده" detail="درخواست‌های ثبت‌شده برای قسمت‌ها اینجا دیده می‌شوند." /> : null}
      {downloads.map((item) => <View key={item.voiceId} style={styles.listRow}><PageArt title={item.title || 'قسمت'} size={54} /><View style={styles.rowText}><Text style={styles.rowTitle}>{item.title || 'قسمت صوتی'}</Text><Text style={styles.rowMeta}>{item.status === 'Completed' ? 'ثبت‌شده به‌عنوان تکمیل' : 'در انتظار'} · بدون فایل آفلاین</Text></View><Text style={styles.rowMeta}>↓</Text></View>)}
    </> : null}
    </AsyncState>
  </ScrollView>;
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active} onPress={onPress} style={({ pressed }) => [styles.segment, active && styles.segmentActive, pressed && styles.listRowPressed]}><Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  segmentRow: { flexDirection: 'row-reverse', flexGrow: 1, gap: 8, paddingVertical: 5, paddingBottom: 15 },
  segment: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, paddingVertical: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line },
  segmentActive: { backgroundColor: theme.colors.tealDeep, borderColor: theme.colors.tealDeep },
  segmentText: { color: theme.colors.inkSoft, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22 },
  segmentTextActive: { color: theme.colors.onTeal },
  createCard: { marginTop: 8, marginBottom: 8, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal, borderTopWidth: 4 },
  createTitle: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 19, lineHeight: 32, textAlign: 'right' },
  createDetail: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 25, textAlign: 'right', marginTop: 4, marginBottom: 18 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 4, lineHeight: 22 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.colors.line, padding: 14, marginBottom: 10 },
  listRowPressed: { opacity: theme.motion.pressOpacity },
  listNumber: { width: 46, height: 50, borderRadius: theme.radius.sm, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  listNumberWarm: { backgroundColor: theme.colors.coralTint },
  listNumberText: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 20 },
  listNumberTextWarm: { color: theme.colors.coralDeep },
  rowAction: { color: theme.colors.coralDeep, fontFamily: theme.fontBold, fontSize: 11, lineHeight: 22 },
});
