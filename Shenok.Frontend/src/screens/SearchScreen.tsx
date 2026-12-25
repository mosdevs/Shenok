import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard } from '../api/types';
import { EmptyNotice, Field, InlineMessage, PageArt, SectionTitle } from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { theme } from '../theme';

export function SearchScreen({ onOpenPage, initialQuery = '' }: { onOpenPage: (id: string) => void; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [pages, setPages] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const runSearch = useCallback((value: string) => {
    setLoading(true); setError('');
    const timer = setTimeout(() => {
      api.listPages(value.trim() || undefined).then(setPages).catch((e) => setError(messageFor(e))).finally(() => setLoading(false));
    }, value ? 300 : 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const cancel = runSearch(query);
    return () => cancel();
  }, [query, runSearch]);
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <SectionTitle title={query ? `نتایج «${query}»` : 'همه صفحه‌ها'} />
    <Field label="جست‌وجو" value={query} onChangeText={setQuery} placeholder="نام پادکست را بنویسید" returnKeyType="search" />
    <InlineMessage message="این جست‌وجو صفحه‌های منتشرشده را بر اساس نام پیدا می‌کند؛ برای مرور موضوع‌ها از صفحه کاوش استفاده کنید." />
    {loading ? <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} /> : null}
    {error ? <InlineMessage message={error} error /> : null}
    {!loading && !pages.length && !error ? <EmptyNotice title="نتیجه‌ای پیدا نشد" detail="نام دیگری را جست‌وجو کنید." /> : null}
    {pages.map((page) => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
});
