import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard } from '../api/types';
import {
  Badge,
  EmptyNotice,
  Field,
  InlineMessage,
  SectionTitle,
} from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { theme } from '../theme';
import { searchTestPages } from '../demo/catalog';
import { DemoSearchResults } from '../demo/DemoPages';

type SortOption = { value: string; label: string };

const SORT_OPTIONS: SortOption[] = [
  { value: 'newest', label: 'جدیدترین‌ها' },
  { value: 'popular', label: 'محبوب‌ترین‌ها' },
  { value: 'most-listened', label: 'بیش‌ترین بازدید' },
];

export function SearchScreen({
  onOpenPage,
  onOpenDemoPage,
  initialQuery = '',
}: {
  onOpenPage: (id: string) => void;
  onOpenDemoPage?: (id: string) => void;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState('newest');
  const [publicationYear, setPublicationYear] = useState<string>('');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const samples = onOpenDemoPage ? searchTestPages(query) : [];

  useEffect(() => {
    let active = true;
    const year = publicationYear.trim().replace(/[۰-۹٠-٩]/g, (digit) => {
      const code = digit.charCodeAt(0);
      return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
    });
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2100)) {
      setPages([]);
      setLoading(false);
      setError('سال انتشار میلادی را بین ۱۹۰۰ تا ۲۱۰۰ وارد کنید.');
      return;
    }
    setLoading(true);
    setError('');
    setPages([]);
    const timer = setTimeout(() => {
      api
        .listPages(
          query.trim() || undefined,
          sort,
          year ? Number(year) : undefined,
        )
        .then((result) => { if (active) setPages(result); })
        .catch((e) => { if (active) setError(messageFor(e)); })
        .finally(() => { if (active) setLoading(false); });
    }, query ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, sort, publicationYear]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <SectionTitle title={query ? `نتایج «${query}»` : 'همه صفحه‌ها'} />
      <Field label="جست‌وجو" value={query} onChangeText={setQuery} placeholder="نام پادکست یا توضیحات را بنویسید" returnKeyType="search" />

      <View style={styles.filterRow}>
        <View style={styles.filterField}><Field label="مرتب‌سازی" value={SORT_OPTIONS.find((option) => option.value === sort)?.label ?? ''} onChangeText={() => {}} placeholder="انتخاب کنید" editable={false} /></View>
        <View style={styles.filterField}><Field label="سال انتشار (میلادی)" value={publicationYear} onChangeText={setPublicationYear} placeholder="مثلاً ۲۰۲۶" keyboardType="numeric" /></View>
      </View>

      <View style={styles.chipRow}>
        {SORT_OPTIONS.map((option) => (
          <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label} accessibilityState={{ selected: sort === option.value }} onPress={() => setSort(option.value)} style={styles.sortButton}>
            <Badge
              color={sort === option.value ? theme.colors.tealDeep : theme.colors.tealTint}
              textColor={sort === option.value ? theme.colors.onTeal : theme.colors.tealDeep}
              style={styles.chip}
            >
              {option.label}
            </Badge>
          </Pressable>
        ))}
      </View>

      {onOpenDemoPage && samples.length > 0 ? <DemoSearchResults pages={samples} onOpenPage={onOpenDemoPage} /> : null}
      <SectionTitle title="صفحه‌های منتشرشده" />
      <InlineMessage message="این بخش در نام و توضیحات صفحه‌های منتشرشده در سرور جست‌وجو می‌کند." />
      {loading ? <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} /> : null}
      {error ? <InlineMessage message={error} error /> : null}
      {!loading && !pages.length && !error ? <EmptyNotice title="نتیجه‌ای پیدا نشد" detail="نام دیگری را جست‌وجو کنید." /> : null}
      {pages.map((page) => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  filterRow: {
    flexDirection: 'row-reverse',
    gap: 10,
    marginTop: 16,
    marginBottom: 12,
  },
  filterField: { flex: 1, minWidth: 0 },
  sortButton: { minHeight: 44, justifyContent: 'center' },
  chipRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    minWidth: 70,
    alignItems: 'center',
  },
});
