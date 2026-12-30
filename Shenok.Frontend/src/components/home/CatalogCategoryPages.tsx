import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, ApiError } from '../../api/client';
import type { DiscoveryPageCard, HomeFeedSection } from '../../api/types';
import { persianNumber } from '../../content/editorial';
import { theme } from '../../theme';
import { AppIcon } from '../AppIcon';
import { Skeleton, SkeletonCircle, SkeletonLine } from '../ui';

type CatalogCategoryPagesProps = {
  categoryId: string;
  onOpenPage: (id: string) => void;
};

const PAGE_SIZE = 12;

/** A category change starts a fresh window without showing the previous topic. */
export function CatalogCategoryPages(props: CatalogCategoryPagesProps) {
  return <CatalogPageWindow key={props.categoryId} sourceKey={props.categoryId} sourceType="category" onOpenPage={props.onOpenPage} />;
}

/** Retains the selected server ranking and its independent pagination window. */
export function CatalogFeedPages({ sectionKey, onOpenPage }: { sectionKey: HomeFeedSection['key']; onOpenPage: (id: string) => void }) {
  return <CatalogPageWindow key={sectionKey} sourceKey={sectionKey} sourceType="feed" onOpenPage={onOpenPage} />;
}

function CatalogPageWindow({ sourceKey, sourceType, onOpenPage }: { sourceKey: string; sourceType: 'category' | 'feed'; onOpenPage: (id: string) => void }) {
  const [pages, setPages] = useState<DiscoveryPageCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [legacyCatalog, setLegacyCatalog] = useState(false);
  const useLegacyCatalog = useRef(false);
  const nextOffset = useRef(0);
  const requestSequence = useRef(0);
  const mounted = useRef(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    const request = ++requestSequence.current;
    const offset = nextOffset.current;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      let result: DiscoveryPageCard[];
      if (sourceType === 'category') {
        result = await api.listCategoryPages(sourceKey, PAGE_SIZE, offset);
      } else {
        const loadFeed = async (): Promise<DiscoveryPageCard[]> => {
          if (!useLegacyCatalog.current) {
            try {
              const feed = await api.getHomeFeed(PAGE_SIZE, offset);
              const section = feed.sections.find((item) => item.key === sourceKey);
              if (!section) throw new Error('این بخش در فهرست سرور وجود ندارد.');
              return section.items;
            } catch (e) {
              if (!(e instanceof ApiError) || (e.status !== 404 && e.status !== 501)) throw e;
              useLegacyCatalog.current = true;
            }
          }
          const pages = await api.listPages(undefined, undefined, undefined, PAGE_SIZE, offset);
          if (mounted.current && request === requestSequence.current) setLegacyCatalog(true);
          return pages.map((page) => ({
            pageId: page.id, title: page.title, coverImageUrl: page.cover, subscriberCount: page.subscriberCount, categoryId: null, categoryName: null,
          }));
        };
        result = await loadFeed();
      }
      if (!mounted.current || request !== requestSequence.current) return;
      nextOffset.current = offset + result.length;
      setHasMore(result.length === PAGE_SIZE);
      setPages((current) => Array.from(new Map(
        [...current, ...result].map((page) => [page.pageId, page]),
      ).values()));
    } catch {
      if (mounted.current && request === requestSequence.current) {
        setError('دریافت صفحه‌های این بخش ممکن نشد. دوباره تلاش کنید.');
      }
    } finally {
      if (mounted.current && request === requestSequence.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [sourceKey, sourceType]);

  useEffect(() => {
    mounted.current = true;
    busy.current = false;
    void load();
    return () => {
      mounted.current = false;
      requestSequence.current++;
    };
  }, [load]);

  const pageRows = useMemo(() => pages.map((page) => <CatalogPageRow key={page.pageId} page={page} onOpenPage={onOpenPage} />), [pages, onOpenPage]);

  return <View style={styles.container}>
    {legacyCatalog ? <Text style={styles.statusText}>این سرور فهرست تازه‌ترین صفحه‌ها را ارائه می‌کند؛ رتبه‌بندی این بخش در دسترس نیست.</Text> : null}
    {pageRows}

    {loading ? (
      <View style={styles.skeletonList}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.skeletonRow}>
            <SkeletonCircle size={64} />
            <View style={styles.skeletonCopy}>
              <SkeletonLine width='55%' />
              <SkeletonLine width='35%' style={{ marginTop: 8 }} />
            </View>
          </View>
        ))}
      </View>
    ) : null}

    {!loading && error ? (
      <View style={styles.errorNotice}>
        <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="تلاش دوباره برای دریافت صفحه‌های این بخش" onPress={() => void load()} style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}>
          <AppIcon name="refresh" size={17} color={theme.colors.coralDeep} />
          <Text style={styles.retryText}>تلاش دوباره</Text>
        </Pressable>
      </View>
    ) : null}

    {!loading && !error && pages.length === 0 ? (
      <View style={styles.emptyState}>
        <AppIcon name="headphones" size={30} color={theme.colors.teal} />
        <Text style={styles.emptyTitle}>هنوز صفحه‌ای در این بخش منتشر نشده</Text>
        <Text style={styles.statusText}>شنیدنی‌های این بخش پس از انتشار اینجا دیده می‌شوند.</Text>
      </View>
    ) : null}

    {!loading && !error && hasMore ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="نمایش صفحه‌های بیشتر این بخش"
        onPress={() => void load()}
        style={({ pressed }) => [styles.loadMore, pressed && styles.pressed]}
      >
        <Text style={styles.loadMoreText}>نمایش بیشتر</Text>
        <AppIcon name="plus" size={18} color={theme.colors.teal} />
      </Pressable>
    ) : null}
  </View>;
}

function CatalogPageRow({ page, onOpenPage }: { page: DiscoveryPageCard; onOpenPage: (id: string) => void }) {
  return <Pressable
    key={page.pageId}
    accessibilityRole="button"
    accessibilityLabel={`باز کردن ${page.title}`}
    onPress={() => onOpenPage(page.pageId)}
    style={({ pressed }) => [styles.pageRow, pressed && styles.pressed]}
  >
    <CategoryCover uri={page.coverImageUrl} title={page.title} />
    <View style={styles.pageCopy}>
      <Text numberOfLines={2} style={styles.pageTitle}>{page.title}</Text>
      <Text style={styles.pageMeta}>{persianNumber(page.subscriberCount)} دنبال‌کننده</Text>
    </View>
    <View style={styles.rowArrow}><AppIcon name="chevron-left" size={20} color={theme.colors.teal} /></View>
  </Pressable>;
}

function CategoryCover({ uri, title }: { uri: string | null; title: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [uri]);
  return uri && !failed
    ? <Image source={{ uri }} accessibilityLabel={`جلد ${title}`} onError={() => setFailed(true)} style={styles.cover} />
    : <View style={[styles.cover, styles.coverFallback]}><AppIcon name="headphones" color={theme.colors.teal} size={25} /></View>;
}

const styles = StyleSheet.create({
  container: { paddingTop: 4, paddingBottom: 6 },
  skeletonList: { gap: 10, paddingHorizontal: 20 },
  skeletonRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, padding: 11, borderRadius: theme.radius.card, marginBottom: 11 },
  skeletonCopy: { flex: 1, minWidth: 0 },
  pageRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, minHeight: 90, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 11, borderRadius: theme.radius.card, marginBottom: 11 },
  cover: { width: 64, height: 68, borderRadius: theme.radius.sm, resizeMode: 'cover' },
  coverFallback: { backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  pageCopy: { flex: 1, minWidth: 0 },
  pageTitle: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 24, color: theme.colors.ink, textAlign: 'right' },
  pageMeta: { fontFamily: theme.fonts.regular, fontSize: 11, lineHeight: 22, color: theme.colors.muted, textAlign: 'right', marginTop: 3 },
  rowArrow: { width: 25, alignItems: 'center', justifyContent: 'center' },
  statusText: { fontFamily: theme.fonts.regular, fontSize: 11, lineHeight: 23, color: theme.colors.muted, textAlign: 'center' },
  errorNotice: { backgroundColor: theme.colors.errorTint, borderRadius: theme.radius.card, padding: 14, marginTop: 3 },
  errorText: { fontFamily: theme.fonts.regular, fontSize: 12, lineHeight: 25, color: theme.colors.coralDeep, textAlign: 'right' },
  retryButton: { flexDirection: 'row-reverse', alignSelf: 'flex-end', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 4, marginTop: 4 },
  retryText: { fontFamily: theme.fontBold, fontSize: 12, color: theme.colors.coralDeep },
  emptyState: { alignItems: 'center', gap: 10, padding: 24, backgroundColor: theme.colors.tealTint, borderRadius: theme.radius.card },
  emptyTitle: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 25, color: theme.colors.teal, textAlign: 'center' },
  loadMore: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: theme.radius.pill, backgroundColor: theme.colors.tealTint, marginTop: 5 },
  loadMoreText: { fontFamily: theme.fontBold, fontSize: 12, color: theme.colors.teal },
  pressed: { opacity: 0.7 },
});
