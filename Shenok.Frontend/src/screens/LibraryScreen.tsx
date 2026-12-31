import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { DownloadItem, PageCard, PlaylistSummary } from '../api/types';
import { ActionButton, AsyncState, Card, EmptyNotice, Field, InlineMessage, PageArt, RoundAction, SectionTitle } from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { theme } from '../theme';

export type LibrarySection = 'following' | 'favorites' | 'playlists' | 'downloads';
type LibraryScreenProps = {
  initialSection?: LibrarySection;
  onSection?: (key: LibrarySection) => void;
  onSearch?: () => void;
  onOpenPage: (id: string) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onPlay: (voiceId: string, title: string) => void;
};

export function LibraryScreen({ onOpenPage, onOpenPlaylist, initialSection, onSection, onSearch, onPlay }: LibraryScreenProps) {
  const [section, setSection] = useState<LibrarySection>(initialSection ?? 'following');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [more, setMore] = useState(false);
  const [paging, setPaging] = useState(false);
  const [pageError, setPageError] = useState('');
  function select(key: LibrarySection) { setSection(key); onSection?.(key); }
  const requestId = useRef(0);
  const createPending = useRef(false);
  const activeSection = useRef(section);
  activeSection.current = section;

  const load = useCallback(async (offset = 0) => {
    const request = ++requestId.current;
    setLoading(!offset); setPaging(!!offset); setError(''); setPageError('');
    function accept<T>(result: T[], update: React.Dispatch<React.SetStateAction<T[]>>) {
      if (request !== requestId.current) return;
      update(previous => offset ? [...previous, ...result] : result);
      setMore(result.length === 20);
    }
    try {
      switch (section) {
        case 'following': accept(await api.listFollowing(undefined, 20, offset), setPages); break;
        case 'favorites': accept(await api.listFavorites(undefined, 20, offset), setPages); break;
        case 'playlists': accept(await api.listPlaylists(undefined, 20, offset), setPlaylists); break;
        case 'downloads': accept(await api.listDownloads(undefined, 20, offset), setDownloads); break;
      }
    } catch (e) {
      if (request === requestId.current) (offset ? setPageError : setError)(messageFor(e));
    } finally {
      if (request === requestId.current) { setLoading(false); setPaging(false); }
    }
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
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={theme.colors.link} />}>
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.heading}>کتابخانه من</Text>
      {onSearch && <RoundAction icon="search" label="جستجوی صفحه" onPress={onSearch} />}
      <RoundAction icon="plus" label="فهرست جدید" onPress={() => select('playlists')} />
    </View>
    <View accessibilityRole="tablist" style={styles.segmentRow}>
      {([['following', 'دنبال‌شده‌ها'], ['favorites', 'پسندیده‌ها'], ['playlists', 'فهرست‌ها'], ['downloads', 'دانلودها']] as const).map(([key, label]) => <Segment key={key} label={label} active={section === key} onPress={() => select(key)} />)}
    </View>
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
      <InlineMessage message="اینجا می‌توانید وضعیت درخواست‌های دریافت صدا را ببینید." />
      {!loading && !downloads.length ? <EmptyNotice title="درخواستی ثبت نشده" detail="درخواست‌های ثبت‌شده برای قسمت‌ها اینجا دیده می‌شوند." /> : null}
      {downloads.map((item) => <View key={item.voiceId} style={styles.listRow}><PageArt title={item.title || 'قسمت'} size={54} /><View style={styles.rowText}><Text style={styles.rowTitle}>{item.title || 'قسمت صوتی'}</Text><Text style={styles.rowMeta}>{item.status === 'Completed' ? 'تکمیل شده' : 'در انتظار'}</Text></View><Pressable style={styles.play} accessibilityRole="button" accessibilityLabel={'پخش آنلاین ' + (item.title || 'قسمت صوتی')} onPress={() => onPlay(item.voiceId, item.title || 'قسمت صوتی')}><Text style={styles.rowAction}>پخش آنلاین</Text></Pressable></View>)}
    </> : null}
      {pageError ? <InlineMessage message={pageError} error /> : null}
      {more && <ActionButton loading={paging} variant="secondary" label={pageError ? 'تلاش دوباره' : 'نمایش بیشتر'} onPress={() => void load(isCatalog ? pages.length : section === 'playlists' ? playlists.length : downloads.length)} />}
    </AsyncState>
    {isCatalog && !loading && !error && !pages.length && onSearch && <ActionButton label="پیدا کردن صفحه" variant="secondary" onPress={onSearch} />}

  </ScrollView>;
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active} onPress={onPress} style={({ pressed }) => [styles.segment, active && styles.segmentActive, pressed && styles.listRowPressed]}><Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, marginTop: 6, marginBottom: 22 },
  heading: { flex: 1, fontFamily: theme.fontBold, fontSize: 20, lineHeight: 34, color: theme.colors.ink, textAlign: 'right' },
  scroll: { flex: 1, backgroundColor: 'transparent' },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  segmentRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, paddingVertical: 5, paddingBottom: 15 },
  segment: { minHeight: 44, minWidth: 48, flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 8, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line },
  segmentActive: { backgroundColor: theme.colors.surfaceSoft, borderColor: theme.colors.line, boxShadow: 'inset 4px 5px 10px #0B0D1166' },
  segmentText: { color: theme.colors.inkSoft, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22 },
  segmentTextActive: { color: theme.colors.link },
  createCard: { marginTop: 8, marginBottom: 8, backgroundColor: theme.colors.surface, ...theme.elevation.sm },
  createTitle: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 19, lineHeight: 32, textAlign: 'right' },
  createDetail: { color: theme.colors.heading, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 25, textAlign: 'right', marginTop: 4, marginBottom: 18 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 4, lineHeight: 22 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderRadius: 36, padding: 6, paddingLeft: 16, marginBottom: 14, ...theme.elevation.sm },
  listRowPressed: { opacity: theme.motion.pressOpacity },
  listNumber: { width: 50, height: 50, borderRadius: 25, backgroundColor: theme.colors.panel, alignItems: 'center', justifyContent: 'center' },
  listNumberWarm: { backgroundColor: theme.colors.accentTint },
  listNumberText: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 20 },
  listNumberTextWarm: { color: theme.colors.link },
  play: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  rowAction: { color: theme.colors.link, fontFamily: theme.fontBold, fontSize: 11, lineHeight: 22 },
});
