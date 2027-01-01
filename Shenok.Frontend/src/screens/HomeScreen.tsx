import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard, UserProfile } from '../api/types';
import { AppIcon } from '../components/AppIcon';
import { ActionButton, InlineMessage, PageArt, RoundAction, Skeleton } from '../components/ui';
import { CoverCard, Rail } from '../components/home/Shelves';
import { BrowseTopics } from '../components/home/BrowseTopics';
import { FeaturedCarousel } from '../components/home/FeaturedCarousel';
import { CatalogShelf } from '../components/home/CatalogShelf';
import { persianNumber } from '../content/format';
import { DEMO_CONTENT_ENABLED, demoPages } from '../demo/catalog';
import { theme } from '../theme';

export type RecentPage = { id: string; title: string; cover?: ImageSourcePropType; local: boolean };
export type Sort = 'newest' | 'popular' | 'most-listened';
type Props = {
  onOpenPage: (id: string) => void; onOpenDemoPage: (id: string) => void;
  onSearch: (query?: string, sort?: Sort) => void; onScan: () => void;
  onLibrary: () => void; recent: RecentPage[];
  profile?: UserProfile | null; onProfile?: () => void;
  onSettings?: () => void; onNotifications?: () => void; onRecent?: () => void;
};
const c = theme.colors;

export function HomeScreen({ onOpenPage, onOpenDemoPage, onSearch, onScan, onLibrary, recent, profile, onProfile, onSettings, onNotifications, onRecent }: Props) {
  const [filter, setFilter] = useState<'all' | 'following'>('all');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setError(''); setPages([]);
    try {
      const items = filter === 'following' ? await api.listFollowing(undefined, 20, 0) : await api.listPages(undefined, 'newest', undefined, 20);
      if (request === generation.current) setPages(items);
    } catch (e) { if (request === generation.current) setError(messageFor(e)); }
    finally { if (request === generation.current) setLoading(false); }
  }, [filter]);
  useEffect(() => { void load(); return () => { generation.current++; }; }, [load]);
  const hour = new Date().getHours();
  const greeting = hour < 5 || hour >= 19 ? 'شب بخیر' : hour < 12 ? 'صبح بخیر' : 'عصر بخیر';
  const width = Math.min(useWindowDimensions().width, theme.layout.maxContentWidth);
  const large = Math.round(width * 0.405);
  const compactWidth = Math.max(120, (width - 44) / 2);
  const samples = DEMO_CONTENT_ENABLED && filter === 'all' ? demoPages.slice(0, 3) : [];
  const compactPages: RecentPage[] = filter === 'following' ? pages.slice(0, 2).map(page => ({ id: page.id, title: page.title, local: false, cover: page.cover ? { uri: page.cover } : undefined }))
    : (recent.length ? recent : pages.length ? pages.map(page => ({ id: page.id, title: page.title, local: false, cover: page.cover ? { uri: page.cover } : undefined })) : samples.map(p => ({ ...p, local: true }))).slice(0, 2);
  function chooseFilter(next: 'all' | 'following') {
    if (next === filter) return;
    generation.current++; setPages([]); setError(''); setLoading(true); setFilter(next);
  }
  const firstVisit = !loading && !error && !pages.length && !samples.length && !recent.length && filter === 'all';
  return <ScrollView style={s.screen} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
    refreshControl={<RefreshControl refreshing={loading && !!pages.length} onRefresh={load} colors={[c.accent]} tintColor={c.accent} />}>
    <View style={s.header}>
      <Text style={s.greeting} accessibilityRole="header">{greeting}</Text>
      <View style={s.headerActions}>
        {onNotifications && <RoundAction icon="bell" label="اعلان‌ها" onPress={onNotifications} />}
        {onRecent && <RoundAction icon="refresh" label="شنیده‌های اخیر" onPress={onRecent} />}
        {onSettings && <RoundAction icon="sliders" label="تنظیمات" onPress={onSettings} />}
        {onProfile && <Pressable accessibilityRole="button" accessibilityLabel="پروفایل" onPress={onProfile} style={({ pressed }) => [s.avatarButton, pressed && s.pressed]}>
          {profile?.avatarUrl && profile.avatarUrl !== failedAvatarUrl ? <Image source={{ uri: profile.avatarUrl }} onError={() => setFailedAvatarUrl(profile.avatarUrl)} style={s.avatar} /> : <View style={s.avatarFallback}>{profile?.displayName?.trim() ? <Text style={s.avatarLetter}>{profile.displayName.trim().charAt(0)}</Text> : <AppIcon name="user" color={c.ink} size={21} />}</View>}
        </Pressable>}
      </View>
    </View>
    <FeaturedCarousel onDiscover={() => onSearch()} onLibrary={onLibrary} onScan={onScan} />
    <View style={s.filters} accessibilityRole="tablist">
      {([['all', 'برای شما'], ['following', 'دنبال‌شده‌ها']] as const).map(([value, label]) => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: filter === value }} aria-selected={filter === value} onPress={() => chooseFilter(value)} style={[s.filter, filter === value && s.filterSelected]}>
        <Text style={[s.filterText, filter === value && s.filterTextSelected]}>{label}</Text>
      </Pressable>)}
    </View>
    {error ? <><InlineMessage message={error} error /><ActionButton label="تلاش دوباره" variant="secondary" onPress={load} /></> : null}
    {loading ? <View style={s.compactGrid}>{[1, 2].map(i => <Skeleton key={i} width={compactWidth} height={58} radius={4} />)}</View> : compactPages.length ? <View style={s.compactGrid}>
      {compactPages.map(page => <Pressable key={page.id} accessibilityRole="button" accessibilityLabel={'باز کردن ' + page.title} style={({ pressed }) => [s.compact, { width: compactWidth }, pressed && s.pressed]} onPress={() => (page.local ? onOpenDemoPage : onOpenPage)(page.id)}>
        <PageArt size={58} radius={2} cover={remoteUri(page.cover)} source={page.local ? page.cover : undefined} title={page.title} />
        <Text numberOfLines={2} style={s.compactTitle}>{page.title}</Text>
      </Pressable>)}
    </View> : null}
    {pages.length > 0 && <>
      <ShelfTitle title={filter === 'following' ? 'پادکست‌های دنبال‌شده' : 'تازه‌ترین پادکست‌ها'} />
      <Rail>{pages.map((p, i) => <CoverCard key={p.id} width={large} title={p.title} cover={p.cover} index={i} detail={persianNumber(p.subscriberCount) + ' دنبال‌کننده'} onPress={() => onOpenPage(p.id)} />)}</Rail>
    </>}
    {loading && <><ShelfTitle title={filter === 'following' ? 'پادکست‌های دنبال‌شده' : 'پادکست‌هایی برای شنیدن'} /><Rail>{[1, 2, 3].map(i => <Skeleton key={i} width={large} height={large + 42} radius={4} />)}</Rail></>}
    {!loading && !error && filter === 'following' && !pages.length && <View style={s.empty}><Text style={s.emptyTitle}>پادکست‌های مورد علاقه‌تان را پیدا کنید</Text><Text style={s.emptyDetail}>وقتی پادکستی را دنبال کنید، اینجا نمایش داده می‌شود.</Text><ActionButton label="کشف پادکست‌ها" onPress={() => onSearch()} /></View>}
    {samples.length > 0 && <><ShelfTitle title="کمی مکث، کمی شنیدن" /><Rail>{samples.map((p, i) => <CoverCard key={p.id} width={large} title={p.title} source={p.cover} index={i} detail={p.subtitle} onPress={() => onOpenDemoPage(p.id)} />)}</Rail></>}
    {filter === 'all' && <>
      <CatalogShelf title="محبوب میان شنونده‌ها" sort="popular" width={large} onOpen={onOpenPage} onMore={order => onSearch('', order)} />
      <View style={s.scanBanner}><View style={s.scanCopy}><Text style={s.scanTitle}>هر کارت، یک صدای تازه</Text><Text style={s.scanDetail}>موج کارت را داخل کادر دوربین بگیر؛ شنوک پیدایش می‌کند.</Text></View><Pressable accessibilityRole="button" accessibilityLabel="باز کردن اسکن زنده" onPress={onScan} style={s.scanButton}><AppIcon name="scan" size={25} color={c.onPrimary} /></Pressable></View>
      <CatalogShelf title="بیشتر شنیده‌شده‌ها" sort="most-listened" width={large} onOpen={onOpenPage} onMore={order => onSearch('', order)} />
      <ShelfTitle title="موضوع‌های شنیدنی" /><BrowseTopics onSearch={onSearch} limit={10} />
    </>}
    {firstVisit && <View style={s.empty}><Text style={s.emptyTitle}>با یک کارت صوتی شروع کنید</Text><Text style={s.emptyDetail}>موج روی کارت را اسکن کنید و وارد دنیای صدا شوید.</Text><ActionButton label="اسکن کارت صوتی" onPress={onScan} /></View>}
  </ScrollView>;
}
function ShelfTitle({ title }: { title: string }) { return <Text accessibilityRole="header" style={s.shelfTitle}>{title}</Text>; }
function remoteUri(source?: ImageSourcePropType) { return source && typeof source === 'object' && 'uri' in source ? source.uri : undefined; }
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121212' },
  content: { paddingHorizontal: 16, paddingTop: 22, paddingBottom: 24 },
  header: { flexDirection: 'row-reverse', gap: 6, alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginBottom: 20 },
  greeting: { color: c.ink, fontFamily: theme.fontBold, fontSize: 24, lineHeight: 39, textAlign: 'right', flexShrink: 1 },
  headerActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 0 },
  avatarButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 3 },
  avatar: { width: 34, height: 34, borderRadius: 17 },
  avatarFallback: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#404040', alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontFamily: theme.fontBold, color: c.white, fontSize: 18, lineHeight: 30 },
  filters: { flexDirection: 'row-reverse', gap: 8, marginBottom: 22 },
  filter: { minHeight: 44, paddingHorizontal: 17, justifyContent: 'center', borderRadius: 22, backgroundColor: '#292929' },
  filterSelected: { backgroundColor: c.accent },
  filterText: { color: c.ink, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23 },
  filterTextSelected: { color: c.onPrimary, fontFamily: theme.fontBold },
  compactGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginBottom: 6 },
  compact: { flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 4, backgroundColor: '#292929', overflow: 'hidden', gap: 9, minHeight: 58 },
  compactTitle: { flex: 1, fontFamily: theme.fontBold, color: c.ink, fontSize: 12, lineHeight: 20, textAlign: 'right', paddingLeft: 8 },
  shelfTitle: { fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, color: c.white, textAlign: 'right', marginTop: 20, marginBottom: 10 },
  empty: { alignItems: 'stretch', gap: 12, paddingVertical: 24 },
  emptyTitle: { color: c.ink, fontFamily: theme.fontBold, fontSize: 17, lineHeight: 29, textAlign: 'right' },
  emptyDetail: { color: c.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, textAlign: 'right' },
  scanBanner: { flexDirection: 'row-reverse', alignItems: 'center', gap: 16, borderRadius: 6, backgroundColor: '#1c2d23', padding: 18, marginTop: 28 },
  scanCopy: { flex: 1 }, scanTitle: { fontFamily: theme.fontBold, color: c.ink, textAlign: 'right', fontSize: 16, lineHeight: 28 },
  scanDetail: { fontFamily: theme.fontRegular, color: '#b7c9be', textAlign: 'right', fontSize: 11, lineHeight: 21, marginTop: 4 },
  scanButton: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
});
