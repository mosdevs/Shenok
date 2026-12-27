import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard } from '../api/types';
import {
  Badge,
  EmptyNotice,
  Field,
  InlineMessage,
  PageArt,
  SectionTitle,
} from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { theme } from '../theme';

type SortOption = { value: string; label: string };

const SORT_OPTIONS: SortOption[] = [
  { value: 'newest', label: 'جدیدترین‌ها' },
  { value: 'popular', label: 'محبوب‌ترین‌ها' },
  { value: 'most-listened', label: 'بیش‌ترین بازدید' },
];

export function SearchScreen({
  onOpenPage,
  initialQuery = '',
}: {
  onOpenPage: (id: string) => void;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState('newest');
  const [publicationYear, setPublicationYear] = useState<string>('');
  const [pages, setPages] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runSearch = useCallback((value: string) => {
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      api
        .listPages(
          value.trim() || undefined,
          sort,
          publicationYear ? Number(publicationYear) : undefined,
        )
        .then(setPages)
        .catch((e) => setError(messageFor(e)))
        .finally(() => setLoading(false));
    }, value ? 300 : 0);
    return () => clearTimeout(timer);
  }, [sort, publicationYear]);

  useEffect(() => {
    const cancel = runSearch(query);
    return () => cancel();
  }, [query, runSearch]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <SectionTitle title={query ? `نتایج «${query}»` : 'همه صفحه‌ها'} />
      <Field label="جست‌وجو" value={query} onChangeText={setQuery} placeholder="نام پادکست یا توضیحات را بنویسید" returnKeyType="search" />

      <View style={styles.filterRow}>
        <Field label="مرتب‌سازی" value={sort} onChangeText={setSort} placeholder="انتخاب کنید" editable={false} />
        <Field label="سال انتشار" value={publicationYear} onChangeText={setPublicationYear} placeholder="مثلاً 1400" keyboardType="numeric" />
      </View>

      <View style={styles.chipRow}>
        {SORT_OPTIONS.map((option) => (
          <Pressable key={option.value} onPress={() => setSort(option.value)}>
            <Badge
              color={sort === option.value ? theme.colors.coral : theme.colors.surfaceSoft}
              textColor={sort === option.value ? theme.colors.white : theme.colors.ink}
              style={styles.chip}
            >
              {option.label}
            </Badge>
          </Pressable>
        ))}
      </View>

      <InlineMessage message="این جست‌وجو در نام و توضیحات صفحات منتشرشده جست‌وجو می‌کند؛ برای مرور موضوع‌ها از صفحه کاوش استفاده کنید." />
      {loading ? <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} /> : null}
      {error ? <InlineMessage message={error} error /> : null}
      {!loading && !pages.length && !error ? <EmptyNotice title="نتیجه‌ای پیدا نشد" detail="نام دیگری را جست‌وجو کنید." /> : null}
      {pages.map((page) => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: 'row',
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
