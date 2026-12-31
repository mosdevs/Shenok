import { CoverCard, Rail } from '../components/home/Shelves';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard } from '../api/types';
import { AppIcon } from '../components/AppIcon';
import { ActionButton, InlineMessage, PageArt, RoundAction, SectionTitle, Skeleton } from '../components/ui';
import { persianNumber } from '../content/format';
import { DEMO_CONTENT_ENABLED, demoPages } from '../demo/catalog';
import { theme } from '../theme';
import { BrowseTopics } from '../components/home/BrowseTopics';

export type RecentPage = { id: string; title: string; cover?: ImageSourcePropType; local: boolean };
export type Sort = 'newest' | 'popular' | 'most-listened';
type Props = {
  onOpenPage: (id: string) => void; onOpenDemoPage: (id: string) => void;
  onSearch: (query?: string, sort?: Sort) => void; onScan: () => void;
  onLibrary: () => void; recent: RecentPage[];
};
const c = theme.colors;

export function HomeScreen({ onOpenPage, onOpenDemoPage, onSearch, onScan, onLibrary, recent }: Props) {
  const [pages, setPages] = useState<PageCard[]>([]);
  const [popular, setPopular] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setError('');
    try {
      const latest = await api.listPages(undefined, 'newest', undefined, 10);
      if (request !== generation.current) return;
      setPages(latest); setPopular([]);
      if (latest.length > 1) {
        const ranked = await api.listPages(undefined, 'most-listened', undefined, 10);
        if (request === generation.current) setPopular(ranked);
      }
    } catch (e) { if (request === generation.current) setError(messageFor(e)); }
    finally { if (request === generation.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { generation.current++; }; }, [load]);
  const hour = new Date().getHours();
  const greeting = hour < 5 || hour >= 19 ? 'شب بخیر' : hour < 12 ? 'صبح بخیر' : 'عصر بخیر';
  const width = Math.min(useWindowDimensions().width, theme.layout.maxContentWidth);
  const large = Math.round(Math.min(185, width * 0.365));
  const small = Math.round(Math.min(142, width * 0.31));
  const samples = DEMO_CONTENT_ENABLED ? demoPages.slice(0, 3) : [];
  const firstVisit = !loading && !pages.length && !samples.length && !recent.length && !error;
  const compactPages: RecentPage[] = recent.length ? recent : pages.length ? pages.map(page => ({
    id: page.id, title: page.title, local: false, cover: page.cover ? { uri: page.cover } : undefined,
  })) : samples.map(p => ({ ...p, local: true }));
  const displayPages = recent.length ? pages : popular;
  const displayTitle = recent.length ? 'تازه‌های شنوک' : 'پرشنونده‌ترین‌ها';
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
    refreshControl={<RefreshControl refreshing={loading && !!pages.length} onRefresh={load} colors={[c.accent]} tintColor={c.accent} />}>
    <View style={s.header}>
      <View style={s.brand}><AppIcon name="waveform" color={c.link} size={25} /><Text style={s.greeting} accessibilityRole="header">{greeting}</Text></View>
      <RoundAction icon="search" label="جستجو در شنوک" onPress={() => onSearch()} />
      <RoundAction icon="grid" label="رفتن به کتابخانه من" onPress={onLibrary} />
    </View>
    {error ? <><InlineMessage message={error} error /><ActionButton label="تلاش دوباره" variant="secondary" onPress={load} /></> : null}
    {loading && !pages.length && !recent.length ? <Rail>{[1, 2, 3].map(i => <Skeleton key={i} width={small} height={small + 20} radius={24} />)}</Rail> : null}
    {compactPages.length && (!loading || pages.length || recent.length) ? <>
      <SectionTitle title={recent.length ? 'اخیراً شنیدید' : pages.length ? 'تازه‌های شنوک' : 'صداهای نمونه'}
        action={!recent.length && pages.length ? 'همه' : undefined} onAction={() => onSearch()} />
      <Rail>{compactPages.map(page => <Pressable key={page.id} accessibilityRole="button" accessibilityLabel={'باز کردن ' + page.title}
        style={({ pressed }) => [s.compact, { width: small }, pressed && s.pressed]}
        onPress={() => (page.local ? onOpenDemoPage : onOpenPage)(page.id)}>
        <PageArt size={small - 34} radius={24} cover={remoteUri(page.cover)} source={page.local ? page.cover : undefined} title={page.title} />
        <Text numberOfLines={1} style={s.caption}>{page.title}</Text>
      </Pressable>)}</Rail>
    </> : null}
    {displayPages.length ? <>
      <SectionTitle title={displayTitle} action="همه" onAction={() => onSearch('', recent.length ? 'newest' : 'most-listened')} />
      <Rail>{displayPages.map((p, i) => <CoverCard key={p.id} width={large} title={p.title} cover={p.cover} index={i}
        detail={persianNumber(p.subscriberCount) + ' دنبال‌کننده'} onPress={() => onOpenPage(p.id)} />)}</Rail>
    </> : null}
    {samples.length && (pages.length || recent.length) ? <>
      <SectionTitle title="صداهای نمونه" />
      <Rail>{samples.map((p, i) => <CoverCard key={p.id} width={large} title={p.title} source={p.cover} index={i}
        detail={p.subtitle} onPress={() => onOpenDemoPage(p.id)} />)}</Rail>
    </> : null}
    {firstVisit && <Pressable accessibilityRole="button" accessibilityLabel="اسکن موج صوتی" onPress={onScan} style={({ pressed }) => [s.welcome, pressed && s.pressed]}>
      <View style={s.welcomeLens}><AppIcon name="scan" size={52} color={c.link} /></View>
      <Text style={s.welcomeTitle}>با یک کارت صوتی شروع کنید</Text>
      <Text style={s.welcomeBody}>موج روی کارت را با دوربین اسکن کنید یا عکس آن را از گالری انتخاب کنید.</Text>
      <View style={s.cta}><Text style={s.ctaText}>اسکن کارت</Text><AppIcon name="chevron-left" size={20} color={c.onPrimary} /></View>
    </Pressable>}
    <SectionTitle title="موضوع‌های شنیدنی" />
    <BrowseTopics onSearch={onSearch} limit={5} cardWidth={large} />
    {!firstVisit && <Pressable accessibilityRole="button" accessibilityLabel="اسکن موج صوتی" onPress={onScan} style={({ pressed }) => [s.scan, pressed && s.pressed]}>
      <AppIcon name="scan" color={c.link} size={31} />
      <View style={s.scanCopy}><Text style={s.scanTitle}>کارت صوتی دارید؟</Text><Text style={s.detail}>موج روی کارت را با شنوک اسکن کنید.</Text></View>
      <AppIcon name="chevron-left" color={c.muted} />
    </Pressable>}
  </ScrollView>;
}

function remoteUri(source?: ImageSourcePropType) {
  return source && typeof source === 'object' && 'uri' in source ? source.uri : undefined;
}
const s = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 26 },
  header: { flexDirection: 'row-reverse', gap: 16, alignItems: 'center', minHeight: 50, marginBottom: 7 },
  brand: { flex: 1, flexDirection: 'row-reverse', gap: 8, alignItems: 'center' },
  greeting: { color: c.ink, fontFamily: theme.fontBold, fontSize: 20, lineHeight: 34, textAlign: 'right' },
  compact: { alignItems: 'center', gap: 8, paddingTop: 14, paddingBottom: 11, paddingHorizontal: 8, borderRadius: 24, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface, ...theme.elevation.md },
  caption: { color: c.inkSoft, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'center', lineHeight: 21, maxWidth: '100%' },
  detail: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 20, textAlign: 'right', color: c.muted },
  welcome: { padding: 22, marginVertical: 18, borderRadius: 28, alignItems: 'center', gap: 10, backgroundColor: c.surface, ...theme.elevation.md },
  welcomeLens: { padding: 16, borderRadius: 28, backgroundColor: c.surfaceSoft, ...theme.elevation.sm },
  welcomeTitle: { fontFamily: theme.fontBold, fontSize: 18, color: c.ink, textAlign: 'center', lineHeight: 32 },
  welcomeBody: { fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 25, color: c.muted, textAlign: 'center', maxWidth: 310 },
  cta: { marginTop: 6, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 24, minHeight: 46, paddingHorizontal: 24, backgroundColor: c.accent },
  ctaText: { fontFamily: theme.fontBold, fontSize: 15, color: c.onPrimary },
  pressed: { opacity: 0.72 },
  scan: { marginTop: 12, borderRadius: 24, backgroundColor: c.panel, padding: 18, flexDirection: 'row-reverse', gap: 14, alignItems: 'center', ...theme.elevation.sm },
  scanCopy: { flex: 1 },
  scanTitle: { fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, color: c.ink, textAlign: 'right' },
});
