import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { api, ApiError } from '../api/client';
import type { CatalogCategory, DiscoveryPageCard, HomeFeedSection, PageCard } from '../api/types';
import { AppIcon } from '../components/AppIcon';
import { CategoryTile, EditorialBanner, FeatureCard, HomeSectionHeading, PodcastCard, PreviewListRow, RankedRow, RoundButton, TopicCard, homeShadow } from '../components/home/HomeCards';
import { editorialItems, homeCategories, persianNumber, type EditorialItem, type HomeCategory } from '../content/editorial';
import { DEMO_CONTENT_ENABLED, demoPages, type DemoEpisode, type DemoPage } from '../demo/catalog';
import { theme } from '../theme';
import { DemoPageScreen } from '../demo/DemoPages';
import { Skeleton, SkeletonCircle, SkeletonLine } from '../components/ui';

const waveform = [10, 21, 14, 28, 18, 31, 13, 35, 25, 17, 29, 39, 28, 19, 33, 24, 40, 30, 17, 25, 36, 20, 31, 15, 26, 19, 12];

export function HomeScreen({ onOpenPage, onOpenDemoPage, onPlayDemo, onSearch, onLibrary, onOpenEditorial, onOpenCategory, onOpenFeed, onOpenCollection, onOpenNotifications, onOpenFilters }: {
  onOpenPage: (id: string) => void; onOpenDemoPage: (id: string) => void;
  onPlayDemo: (page: DemoPage, episode: DemoEpisode) => void;
  onSearch: (query?: string) => void; onLibrary: () => void;
  onOpenEditorial: (item: EditorialItem) => void;
  onOpenCategory: (category: HomeCategory, live?: boolean) => void;
  onOpenFeed: (sectionKey: HomeFeedSection['key'], title: string) => void;
  onOpenCollection: () => void; onOpenNotifications: () => void; onOpenFilters: () => void;
}) {
  const [pages, setPages] = useState<PageCard[]>([]);
  const [feed, setFeed] = useState<HomeFeedSection[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [legacyCatalog, setLegacyCatalog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [previewStarted, setPreviewStarted] = useState(false);
  const [audioError, setAudioError] = useState('');
  const generation = useRef(0);
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const prefetched = useRef<Set<string>>(new Set());
  const sample = demoPages[0];
  const episode = sample.episodes[0];
  const player = useAudioPlayer(DEMO_CONTENT_ENABLED ? episode.audioSource : null);
  const status = useAudioPlayerStatus(player);

  const load = useCallback(() => {
    const request = ++generation.current;
    setLoading(true); setError('');
    // Only an older deployment without discovery routes falls back to /pages.
    // A failed feed must remain visible as an error rather than fabricated data.
    api.getHomeFeed().then((response) => {
      if (request !== generation.current) return;
      setFeed(response.sections); setLegacyCatalog(false);
      setPages((response.sections.find((section) => section.key === 'latest')?.items || []).map(toPageCard));
    }).catch(async (error: unknown) => {
      if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 501)) throw error;
      const items = await api.listPages();
      if (request === generation.current) { setPages(items); setFeed([]); setLegacyCatalog(true); }
    })
      .catch(() => { if (request === generation.current) setError('دریافت صفحه‌های منتشرشده ممکن نشد. دوباره تلاش کنید.'); })
      .finally(() => { if (request === generation.current) setLoading(false); });
    // Taxonomy is optional: its failure does not block a successful home feed.
    api.listCategories().then((items) => { if (request === generation.current) setCategories(items); })
      .catch(() => { if (request === generation.current) setCategories([]); });
  }, []);
  useEffect(() => { load(); return () => { generation.current++; }; }, [load]);
  // expo-audio disposes this local preview when Home unmounts; it never reports
  // synthetic audio as a real play session to the server.
  async function togglePreview() {
    try {
      setAudioError('');
      if (status.playing) { player.pause(); return; }
      await setAudioModeAsync({ playsInSilentMode: true });
      if (status.didJustFinish || status.currentTime >= (status.duration || episode.duration) - 0.2) await player.seekTo(0);
      player.play(); setPreviewStarted(true);
    } catch { setAudioError('پخش نمونه انجام نشد؛ دوباره امتحان کنید.'); }
  }
  function openFullPlayer() { player.pause(); onPlayDemo(sample, episode); }
  const currentTime = status.currentTime || 0;
  const duration = status.duration || episode.duration;
  const progress = Math.max(0, Math.min(1, currentTime / duration));
  const sectionItems = (key: HomeFeedSection['key']) => feed.find((section) => section.key === key)?.items || [];
  const rankedPages = legacyCatalog ? [...pages].sort((a, b) => b.subscriberCount - a.subscriberCount).slice(0, 3) : sectionItems('popular').slice(0, 3).map(toPageCard);
  const recommendations = sectionItems('recommendations');
  const editorsPicks = sectionItems('editorsPicks');
  const trending = sectionItems('trending');
  const featured = editorsPicks[0] || sectionItems('latest')[0];
  const categoryTiles = categories.length ? categories.map(toCategoryTile) : homeCategories;
  const openCategory = (category: HomeCategory) => onOpenCategory(category, categories.some((item) => item.id === category.id));
  const showEditorial = (item: EditorialItem) => onOpenEditorial(item);
  const openCollection = () => onOpenCollection();
  const openFeed = (sectionKey: HomeFeedSection['key'], title: string) => onOpenFeed(sectionKey, title);

  // Prefetch remote artwork for the currently visible feed so cards paint
  // without a flash when the user scrolls to them.
  useEffect(() => {
    if (loading || error) return;
    const uris: string[] = [];
    if (featured?.coverImageUrl) uris.push(featured.coverImageUrl);
    for (const section of feed) {
      for (const item of section.items) {
        if (item.coverImageUrl) uris.push(item.coverImageUrl);
      }
    }
    for (const page of pages) {
      if (page.cover) uris.push(page.cover);
    }
    uris.forEach((uri) => {
      if (!prefetched.current.has(uri)) {
        prefetched.current.add(uri);
        void Image.prefetch(uri).catch(() => { prefetched.current.delete(uri); });
      }
    });
  }, [featured, feed, pages, loading, error]);

  return <View style={s.screen}>
    <View style={s.header}>
      <View style={s.headerBrand}><Text accessibilityRole="header" style={s.headerTitle}>کاوش</Text><Text style={s.brandNote}>شنوک؛ شنیدن، جور دیگر</Text></View>
      <View style={s.headerActions}>
        <RoundButton icon="search" label="رفتن به جستجو" onPress={() => searchRef.current?.focus()} style={s.headerButton} />
        <RoundButton icon="bell" label="اعلان‌ها" onPress={onOpenNotifications} style={s.headerButton} />
      </View>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.colors.coral} colors={[theme.colors.coral]} />}>
      <View style={s.searchBar}>
        <Pressable onPress={() => onSearch(query.trim())} accessibilityRole="button" accessibilityLabel="جستجوی پادکست" style={s.searchSubmit}><AppIcon name="search" color={theme.colors.coralDeep} size={23} /></Pressable>
        <TextInput ref={searchRef} value={query} onChangeText={setQuery} onSubmitEditing={() => onSearch(query.trim())} returnKeyType="search" placeholder="جستجوی نام پادکست…" placeholderTextColor={theme.colors.muted} accessibilityLabel="نام پادکست" style={s.searchInput} maxLength={200} autoCorrect={false} />
        {query ? <RoundButton icon="close" label="پاک کردن جستجو" onPress={() => setQuery('')} style={s.clearSearch} /> : null}
        <RoundButton icon="sliders" label="کاوش موضوع‌ها" onPress={onOpenFilters} style={s.filterButton} />
      </View>
      <HomeRail compact>
        <Text style={s.suggestionLabel}>پیشنهادات:</Text>
        {[['هنر و تصویر', 0], ['شاهنامه و اساطیر', 2], ['منظره‌های صوتی', 3]].map(([label, index], i) => <Pressable key={label} onPress={() => showEditorial(editorialItems[Number(index)])} accessibilityRole="button" style={({ pressed }) => [s.suggestionChip, pressed && s.pressed]}>{i === 0 ? <AppIcon name="sparkles" color={theme.colors.coral} size={13} /> : null}<Text style={s.suggestionText}>{label}</Text></Pressable>)}
      </HomeRail>

      <View style={s.feature}>{featured ? <FeatureCard item={{ title: featured.title, subtitle: `${featured.categoryName || 'صفحه منتشرشده'} · ${persianNumber(featured.subscriberCount)} دنبال‌کننده`, image: featured.coverImageUrl ? { uri: featured.coverImageUrl } : undefined }} preview={false} onPress={() => onOpenPage(featured.pageId)} /> : <FeatureCard item={editorialItems[0]} onPress={() => showEditorial(editorialItems[0])} />}</View>
      <View style={s.categoryGrid}>{categoryTiles.slice(0, 6).map((category) => <CategoryTile key={category.id} category={category} onPress={() => openCategory(category)} />)}</View>

      <View style={s.section}>
        <HomeSectionHeading title="ممکن است دوست داشته باشید" subtitle={recommendations.length ? 'پیشنهادهایی از صفحه‌های پرطرفدار شنوک' : 'از میان جهان‌های شنیدنی، مسیر خودتان را پیدا کنید'} onAction={recommendations.length ? () => openFeed('recommendations', 'پیشنهادهای شنوک') : openCollection} />
        {recommendations.length ? <HomeRail>{recommendations.map((page) => <TopicCard key={page.pageId} title={page.title} detail={page.categoryName || `${persianNumber(page.subscriberCount)} دنبال‌کننده`} icon="headphones" color={theme.colors.teal} image={page.coverImageUrl ? { uri: page.coverImageUrl } : undefined} onPress={() => onOpenPage(page.pageId)} />)}</HomeRail> : <HomeRail>
          <TopicCard title="اسرار رنگ و فرم" detail="دنیای تصویرگری" icon="palette" color="#E98A13" onPress={() => openCategory(homeCategories[0])} />
          <TopicCard title="هارمونی سکوت" detail="آرامش در شنیدن" icon="leaf" color="#008C70" onPress={() => openCategory(homeCategories[1])} />
          <TopicCard title="آواهای کهن" detail="روایت‌های ماندگار" icon="mic" color="#E1A900" onPress={() => openCategory(homeCategories[3])} />
          <TopicCard title="معماری خیال" detail="نور، سایه، زندگی" icon="museum" color="#293A44" onPress={() => openCategory(homeCategories[4])} />
        </HomeRail>}
      </View>

      {DEMO_CONTENT_ENABLED ? <View style={s.spotlight}>
        <View style={s.spotlightTop}><Text style={s.spotlightEyebrow}>یک مکث شنیدنی · صدای نمونه</Text><Text style={s.time}>{timeLabel(currentTime)} / {timeLabel(duration)}</Text></View>
        <Text style={s.spotlightTitle}>{sample.title}: {episode.title}</Text>
        <Text style={s.spotlightSubtitle}>منظره صوتیِ بی‌کلام · ساخته‌شده برای تجربه شنوک</Text>
        <View style={s.waveform} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{waveform.map((height, index) => <View key={index} style={[s.waveBar, { height, backgroundColor: index / waveform.length <= progress && previewStarted ? theme.colors.coral : '#DADDD8' }]} />)}</View>
        <View style={s.previewActions}>
          <RoundButton icon={status.playing ? 'pause' : 'play'} label={status.playing ? 'مکث پیش‌شنو' : 'پخش پیش‌شنو'} onPress={togglePreview} accent style={s.previewPlay} />
          <Pressable onPress={openFullPlayer} accessibilityRole="button" style={({ pressed }) => [s.listenButton, pressed && s.pressed]}><AppIcon name="headphones" size={17} color="#FFFFFF" /><Text style={s.listenLabel}>باز کردن پخش‌کننده</Text></Pressable>
          <RoundButton icon="info" label="درباره صدای نمونه" onPress={() => onOpenDemoPage(sample.id)} style={s.previewInfo} />
        </View>
        {audioError || status.error ? <Text accessibilityRole="alert" style={s.audioError}>{audioError || 'خطا در بارگذاری صدای نمونه'}</Text> : null}
      </View> : null}

      <View style={s.section}>
        <HomeSectionHeading title="جدیدترین‌ها" icon="sun" subtitle="تازه‌ترین صفحه‌های منتشرشده در شنوک" action={legacyCatalog ? 'جستجوی همه' : 'مشاهده همه'} onAction={legacyCatalog ? () => onSearch() : () => openFeed('latest', 'جدیدترین‌ها')} />
        {loading && !pages.length ? <View style={s.loadingRow}><SkeletonCircle size={24} /><Text style={s.loadingLabel}>در حال دریافت شنیدنی‌ها…</Text></View> : null}
        {error ? <View style={s.networkNotice}><View style={s.noticeCopy}><AppIcon name="info" size={17} color={theme.colors.coralDeep} /><Text accessibilityRole="alert" style={s.noticeText}>{error}</Text></View><Pressable onPress={load} accessibilityRole="button" accessibilityLabel="تلاش دوباره برای دریافت صفحه‌ها" style={s.retryButton}><AppIcon name="refresh" size={16} color={theme.colors.coralDeep} /><Text style={s.retryLabel}>تلاش دوباره</Text></Pressable></View> : null}
        {!loading && !error && !pages.length ? <View style={s.emptyState}><AppIcon name="headphones" size={29} color={theme.colors.teal} /><Text style={s.emptyTitle}>شنیدنی‌های تازه در راه‌اند</Text><Text style={s.emptyDetail}>صفحه‌های منتشرشده اینجا نمایش داده می‌شوند.</Text></View> : null}
        {pages.length ? <HomeRail>{pages.slice(0, 8).map((page) => <PodcastCard key={page.id} title={page.title} subtitle="صفحه منتشرشده در شنوک" image={page.cover ? { uri: page.cover } : undefined} badge="منتشرشده" footer={`${persianNumber(page.subscriberCount)} دنبال‌کننده`} onPress={() => onOpenPage(page.id)} />)}</HomeRail> : null}
      </View>

      <View style={s.section}>
        <HomeSectionHeading title="ویترین شنیدنی‌ها" subtitle="پیش‌نمایش موضوع‌ها و جلدهای منتخب" action="کاوش بیشتر" onAction={openCollection} />
        <HomeRail>{editorialItems.slice(1, 5).map((item) => <PodcastCard key={item.id} title={item.title} subtitle={item.subtitle} image={item.image} badge="پیش‌نمایش" footer={homeCategories.find((category) => category.id === item.category)!.title} onPress={() => showEditorial(item)} />)}</HomeRail>
      </View>

      <View style={s.section}>
        <HomeSectionHeading title={editorsPicks.length ? 'انتخاب سردبیر' : 'روایت‌هایی برای کشف دوباره'} subtitle={editorsPicks.length ? 'گزیده‌ای از صفحه‌های منتشرشده شنوک' : 'از خط و تصویر تا سکوت و موسیقی'} onAction={editorsPicks.length ? () => openFeed('editorsPicks', 'انتخاب سردبیر') : openCollection} />
        <HomeRail>{editorsPicks.length ? editorsPicks.map((page) => <PodcastCard key={page.pageId} title={page.title} subtitle={page.categoryName || 'انتخاب سردبیر شنوک'} image={page.coverImageUrl ? { uri: page.coverImageUrl } : undefined} footer={`${persianNumber(page.subscriberCount)} دنبال‌کننده`} onPress={() => onOpenPage(page.pageId)} />) : editorialItems.slice(5).map((item) => <EditorialBanner key={item.id} item={item} onPress={() => showEditorial(item)} />)}</HomeRail>
      </View>

      {trending.length ? <View style={s.section}><HomeSectionHeading title="شنیدنی‌های این هفته" icon="flame" subtitle="بر اساس playback‌های ثبت‌شده در هفت روز اخیر" onAction={() => openFeed('trending', 'شنیدنی‌های این هفته')} /><HomeRail>{trending.map((page) => <PodcastCard key={page.pageId} title={page.title} subtitle={page.categoryName || 'از شنیدنی‌های این هفته'} image={page.coverImageUrl ? { uri: page.coverImageUrl } : undefined} footer={`${persianNumber(page.subscriberCount)} دنبال‌کننده`} onPress={() => onOpenPage(page.pageId)} />)}</HomeRail></View> : null}

      <View style={s.section}>
        <HomeSectionHeading title={rankedPages.length ? (legacyCatalog ? 'پرطرفدارهای این بخش' : 'محبوب‌ترین‌ها') : 'برای کنجکاوی‌های شما'} icon="flame" subtitle={rankedPages.length ? (legacyCatalog ? 'بر اساس دنبال‌کنندگان صفحه‌های دریافت‌شده' : 'بر اساس تعداد دنبال‌کنندگان صفحه‌ها') : 'سه مسیر دیگر برای تماشا در ویترین شنوک'} action={legacyCatalog && rankedPages.length ? 'جستجوی همه' : 'مشاهده همه'} onAction={rankedPages.length ? (legacyCatalog ? () => onSearch() : () => openFeed('popular', 'محبوب‌ترین‌ها')) : openCollection} />
        {rankedPages.length ? rankedPages.map((page, index) => <RankedRow key={page.id} rank={index + 1} title={page.title} subtitle="از صفحه‌های منتشرشده شنوک" image={page.cover ? { uri: page.cover } : undefined} detail={`${persianNumber(page.subscriberCount)} دنبال‌کننده`} onPress={() => onOpenPage(page.id)} />) : [editorialItems[3], editorialItems[6], editorialItems[4]].map((item, index) => <RankedRow key={item.id} rank={index + 1} title={item.title} subtitle={item.subtitle} image={item.image} detail={homeCategories.find((category) => category.id === item.category)!.title} preview onPress={() => showEditorial(item)} />)}
      </View>

      {DEMO_CONTENT_ENABLED ? <View style={s.section}>
        <HomeSectionHeading title="برای امتحان کردن شنوک" icon="headphones" subtitle="سه صفحه نمونه با شش قطعه کوتاه و آفلاین" />
        <HomeRail>{demoPages.map((page) => <PodcastCard key={page.id} title={page.title} subtitle={page.subtitle} image={page.cover} badge="صدای نمونه" footer={`${persianNumber(page.episodes.length)} قطعه · ${page.category}`} onPress={() => onOpenDemoPage(page.id)} width={250} />)}</HomeRail>
      </View> : null}
      <View style={s.endMark}><AppIcon name="waveform" size={20} color="#C9B8AB" /><Text style={s.endText}>هر صدا، دری به جهانی تازه</Text></View>
    </ScrollView>

    {previewStarted && DEMO_CONTENT_ENABLED ? <View style={s.miniPlayer}>
      <Pressable accessibilityRole="button" accessibilityLabel="باز کردن پخش‌کننده صدای نمونه" onPress={openFullPlayer} style={s.miniCopy}><Image source={sample.cover} style={s.miniArt} /><View style={s.miniText}><Text numberOfLines={1} style={s.miniTitle}>{sample.title} · {episode.title}</Text><Text style={s.miniMeta}>{status.playing ? 'در حال پخش نمونه' : 'صدای نمونه'} · {timeLabel(currentTime)} / {timeLabel(duration)}</Text></View></Pressable>
      <RoundButton icon={status.playing ? 'pause' : 'play'} label={status.playing ? 'مکث پخش‌کننده کوچک' : 'پخش پخش‌کننده کوچک'} onPress={togglePreview} accent />
    </View> : null}
  </View>;
}

function HomeRail({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })} style={s.rail} contentContainerStyle={[s.railContent, compact && s.railCompact]}>{children}</ScrollView>;
}

function timeLabel(seconds: number) { const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0; return persianNumber(`${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`); }

function toPageCard(page: DiscoveryPageCard): PageCard { return { id: page.pageId, title: page.title, cover: page.coverImageUrl, subscriberCount: page.subscriberCount }; }
function toCategoryTile(category: CatalogCategory, index: number): HomeCategory {
  const normalized = category.name.replace(/[\s\u200c]/g, '');
  const visual = homeCategories.find((item) => normalized.includes(item.title.split(' ')[0])) || homeCategories[index % homeCategories.length];
  return { ...visual, id: category.id, title: category.name, detail: `${persianNumber(category.pageCount)} صفحه منتشرشده` };
}

const s = StyleSheet.create({
  screen: { flex: 1, ...(Platform.OS === 'web' ? {} : { direction: 'ltr' as const }), backgroundColor: theme.colors.background },
  header: { minHeight: 76, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, backgroundColor: theme.colors.surface, borderBottomWidth: 3, borderBottomColor: theme.colors.teal }, headerBrand: { alignItems: 'flex-end' }, headerTitle: { fontFamily: theme.fontBold, color: theme.colors.tealDeep, fontSize: 21, lineHeight: 32 }, brandNote: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, lineHeight: 20 }, headerActions: { flexDirection: 'row', gap: 8 }, headerButton: { backgroundColor: theme.colors.tealTint },
  content: { paddingHorizontal: theme.spacing.page, paddingTop: 18, paddingBottom: 24 },
  searchBar: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.colors.line, minHeight: 56, padding: 4 }, searchSubmit: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }, searchInput: { flex: 1, minWidth: 0, fontFamily: theme.fontRegular, textAlign: 'right', writingDirection: 'rtl', fontSize: 14, color: theme.colors.ink, paddingVertical: 10, paddingRight: 0, paddingLeft: 4 }, filterButton: { width: 44, height: 44, backgroundColor: theme.colors.coralTint }, clearSearch: { width: 44, height: 44, backgroundColor: 'transparent' },
  rail: { marginHorizontal: -20 }, railContent: { flexDirection: 'row-reverse', flexGrow: 1, gap: 14, paddingHorizontal: 20, paddingBottom: 8 }, railCompact: { gap: 8, alignItems: 'center', paddingTop: 12, paddingBottom: 2 }, suggestionLabel: { fontFamily: theme.fontRegular, fontSize: 11, color: theme.colors.muted, marginLeft: 2 }, suggestionChip: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, backgroundColor: theme.colors.surface, borderRadius: theme.radius.pill, minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.line }, suggestionText: { fontFamily: theme.fontBold, fontSize: 11, color: theme.colors.inkSoft }, pressed: { opacity: 0.72 },
  feature: { marginTop: 20, marginBottom: 24 }, categoryGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 4 }, section: { marginTop: 32 },
  spotlight: { backgroundColor: theme.colors.coralTint, borderRadius: theme.radius.card, padding: 18, marginTop: 32, borderWidth: 1, borderColor: theme.colors.line }, spotlightTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7, gap: 8 }, spotlightEyebrow: { fontFamily: theme.fontBold, color: theme.colors.coralDeep, fontSize: 11, flexShrink: 1 }, time: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, fontVariant: ['tabular-nums'], writingDirection: 'ltr' }, spotlightTitle: { fontFamily: theme.fontBold, fontSize: 16, lineHeight: 28, color: theme.colors.ink, textAlign: 'right' }, spotlightSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', color: theme.colors.muted, marginTop: 4 },
  waveform: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, height: 58, borderRadius: theme.radius.md, marginVertical: 16, paddingHorizontal: 17 }, waveBar: { width: 4, borderRadius: 3, flexShrink: 1 }, previewActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }, previewPlay: { width: 48, height: 48, borderRadius: 24 }, listenButton: { flex: 1, minHeight: 46, borderRadius: theme.radius.pill, paddingHorizontal: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: theme.colors.teal }, listenLabel: { fontFamily: theme.fontBold, color: theme.colors.white, fontSize: 12, lineHeight: 22, flexShrink: 1, textAlign: 'center' }, previewInfo: { backgroundColor: theme.colors.surface, width: 44, height: 44 }, audioError: { color: theme.colors.error, fontFamily: theme.fontRegular, fontSize: 11, textAlign: 'right', lineHeight: 21, marginTop: 9 },
  loadingRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 22 }, loadingLabel: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11 }, networkNotice: { padding: 14, borderRadius: 18, backgroundColor: theme.colors.errorTint }, noticeCopy: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }, noticeText: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', color: theme.colors.coralDeep, flex: 1 }, retryButton: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-end', paddingHorizontal: 7, marginTop: 4 }, retryLabel: { fontFamily: theme.fontBold, color: theme.colors.coralDeep, fontSize: 11 },
  emptyState: { backgroundColor: theme.colors.tealTint, alignItems: 'center', borderRadius: 22, padding: 24, gap: 8 }, emptyTitle: { fontFamily: theme.fontBold, color: theme.colors.teal, fontSize: 14 }, emptyDetail: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 21 },
  endMark: { paddingVertical: 24, alignItems: 'center', gap: 7 }, endText: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, lineHeight: 20 },
  miniPlayer: { marginHorizontal: 20, marginTop: 6, marginBottom: 8, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.colors.line, padding: 8, flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: theme.colors.tealDeep, ...homeShadow }, miniCopy: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 10, minWidth: 0, minHeight: 44 }, miniArt: { width: 44, height: 44, borderRadius: theme.radius.md }, miniText: { flex: 1 }, miniTitle: { fontFamily: theme.fontBold, color: theme.colors.onTeal, fontSize: 12, lineHeight: 22, textAlign: 'right' }, miniMeta: { fontFamily: theme.fontRegular, fontSize: 11, lineHeight: 20, fontVariant: ['tabular-nums'], color: theme.colors.tealTint, textAlign: 'right' },
});
