import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageCard, PublicProfile } from '../api/types';
import {
  ActionButton, RoundAction, PageArt,
  EmptyNotice,
  Field,
  InlineMessage,
  SectionTitle,
} from '../components/ui';
import { PageCardRow } from '../components/home/ListRows';
import { BrowseTopics } from '../components/home/BrowseTopics';
import type { Sort } from './HomeScreen';
import { theme } from '../theme';
import { searchTestPages } from '../demo/catalog';
import { DemoSearchResults } from '../demo/DemoPages';

type SortOption = { value: Sort; label: string };

const SORT_OPTIONS: SortOption[] = [
  { value: 'newest', label: 'جدیدترین‌ها' },
  { value: 'popular', label: 'محبوب‌ترین‌ها' },
  { value: 'most-listened', label: 'پرشنونده‌ترین‌ها' },
];

export function SearchScreen({
  onOpenPage,
  onOpenDemoPage,
  initialQuery = '', initialSort = 'newest', onScan,
}: {
  onOpenPage: (id: string) => void;
  onOpenDemoPage?: (id: string) => void;
  initialQuery?: string; initialSort?: Sort; onScan?: () => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState(initialSort);
  const [filters, setFilters] = useState(initialSort !== 'newest');
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [retry, setRetry] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  function changeQuery(value: string) { setQuery(value); setOffset(0); setPages([]); setPerson(null); setError(''); }
  function byTopic(value: string) { changeQuery(value); scroll.current?.scrollTo({ y: 0 }); }
  const [publicationYear, setPublicationYear] = useState<string>('');
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const username = query.trim().startsWith('@') ? query.trim().slice(1) : null;
  const [pages, setPages] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const samples = onOpenDemoPage && query.trim() && !publicationYear ? searchTestPages(query) : [];

  useEffect(() => {
    setQuery(initialQuery); setSort(initialSort); setFilters(initialSort !== 'newest');
    setOffset(0); setPages([]); setPerson(null); setError('');
  }, [initialQuery, initialSort]);

  useEffect(() => {
    let active = true;
    setPerson(null);
    if (username !== null) {
      setPages([]); setMore(false); setError('');
      if (!/^[a-z0-9_]{3,30}$/i.test(username)) { setLoading(false); return; }
      setLoading(true);
      const timer = setTimeout(() => {
        api.publicProfile(username).then(profile => { if (active) setPerson(profile); })
          .catch(e => { if (active && e?.status !== 404) setError(messageFor(e)); })
          .finally(() => { if (active) setLoading(false); });
      }, 300);
      return () => { active = false; clearTimeout(timer); };
    }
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
    if (!offset) setPages([]);
    setMore(false);
    const timer = setTimeout(() => {
      api
        .listPages(
          query.trim() || undefined,
          sort,
          year ? Number(year) : undefined, 20, offset,
        )
        .then((result) => { if (active) {
          setPages(previous => offset ? [...previous, ...result] : result);
          setMore(result.length === 20);
        } })
        .catch((e) => { if (active) setError(messageFor(e)); })
        .finally(() => { if (active) setLoading(false); });
    }, query && !offset ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, sort, publicationYear, offset, retry, username]);

  const browsing = !query.trim() && !publicationYear && !filters && sort === 'newest';
  return <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.pagePad} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View style={styles.header}>
      <Text accessibilityRole="header" style={styles.heading}>جستجو</Text>
      {username === null && <RoundAction icon="sliders" label="فیلتر جستجو" selected={filters} onPress={() => setFilters(!filters)} />}
      {onScan && <RoundAction icon="camera" label="اسکن کارت صوتی" onPress={onScan} />}
    </View>
    <Field label="جست‌وجو" search value={query} onChangeText={changeQuery} placeholder="چه چیزی می‌خواهید بشنوید؟" maxLength={200} returnKeyType="search" />
    {username !== null ? <>
      {person ? <View style={styles.userCard}>
        <PageArt title={person.displayName} cover={person.avatarUrl} size={70} radius={35} />
        <Text style={styles.userTitle}>{person.displayName}</Text>
        <Text style={styles.handle}>@{person.username}</Text>
        {person.bio && <Text style={styles.bio}>{person.bio}</Text>}
      </View> : null}
      {loading ? <ActivityIndicator color={theme.colors.accent} /> : error ? <>
        <InlineMessage message={error} error /><ActionButton label="تلاش دوباره" onPress={() => setRetry(n => n + 1)} />
      </> : !person ? <EmptyNotice title="جستجوی کاربر" detail={/^[a-z0-9_]{3,30}$/i.test(username) ? 'کاربری با این نام پیدا نشد.' : 'بعد از @ نام کاربری را با حروف انگلیسی، عدد یا زیرخط وارد کنید.'} /> : null}
    </> : <>
    {filters ? <>
      <View style={styles.chipRow}>{SORT_OPTIONS.map(option => <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={option.label}
        accessibilityState={{ selected: sort === option.value }} aria-pressed={sort === option.value} onPress={() => { setPages([]); setOffset(0); setSort(option.value); }}
        style={[styles.chip, sort === option.value && styles.active]}>
        <Text style={[styles.chipLabel, sort === option.value && styles.activeLabel]}>{option.label}</Text>
      </Pressable>)}</View>
      <Field label="سال انتشار (میلادی)" value={publicationYear} onChangeText={v => { setOffset(0); setPublicationYear(v); }} placeholder="مثلاً ۲۰۲۶" keyboardType="numeric" maxLength={4} />
    </> : null}
    {publicationYear || sort !== 'newest' ? <ActionButton variant="quiet" label="پاک کردن فیلترها" onPress={() => { setPublicationYear(''); setSort('newest'); setOffset(0); setFilters(false); }} /> : null}
    {browsing ? <><SectionTitle title="جستجو بر اساس موضوع" /><BrowseTopics onSearch={byTopic} /><Text style={styles.help}>برای پیدا کردن یک نفر، نام کاربری او را با @ بنویسید.</Text></> : null}
    {!browsing || pages.length ? <SectionTitle title={query ? 'نتایج «' + query + '»' : 'صفحه‌های منتشرشده'} /> : null}
    {pages.map(page => <PageCardRow key={page.id} page={page} onOpenPage={onOpenPage} />)}
    {loading ? <ActivityIndicator color={theme.colors.accent} style={{ marginTop: 24 }} /> : null}
    {error ? <><InlineMessage message={error} error />{!error.startsWith('سال انتشار') && <ActionButton label="تلاش دوباره" variant="secondary" onPress={() => setRetry(n => n + 1)} />}</> : null}
    {!loading && !error && more ? <ActionButton label="نتایج بیشتر" onPress={() => setOffset(pages.length)} variant="secondary" /> : null}
    {!loading && !error && !pages.length && !browsing && !samples.length ? <EmptyNotice title="نتیجه‌ای پیدا نشد" detail="عبارت دیگری را امتحان کنید یا فیلترها را تغییر دهید." /> : null}
    {onOpenDemoPage && samples.length > 0 ? <DemoSearchResults pages={samples} onOpenPage={onOpenDemoPage} /> : null}
    </>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 26 },
  header: { flexDirection: 'row-reverse', gap: 14, alignItems: 'center', marginBottom: 20 },
  heading: { flex: 1, fontFamily: theme.fontBold, fontSize: 25, lineHeight: 40, color: theme.colors.ink, textAlign: 'right' },
  userCard: { alignItems: 'center', gap: 7, paddingVertical: 28, paddingHorizontal: 16, backgroundColor: theme.colors.surface, borderRadius: 6 },
  userTitle: { textAlign: 'center', fontSize: 18, color: theme.colors.ink, fontFamily: theme.fontBold },
  handle: { textAlign: 'center', writingDirection: 'ltr', fontSize: 14, color: theme.colors.link, fontFamily: theme.fontRegular },
  bio: { textAlign: 'center', fontSize: 14, lineHeight: 24, color: theme.colors.inkSoft, fontFamily: theme.fontRegular },
  help: { textAlign: 'right', fontSize: 12, lineHeight: 22, color: theme.colors.muted, fontFamily: theme.fontRegular, marginTop: 14 },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, backgroundColor: theme.colors.surface, ...theme.elevation.sm },
  chipLabel: { color: theme.colors.ink, fontSize: 12, fontFamily: theme.fontRegular },
  active: { backgroundColor: theme.colors.accent },
  activeLabel: { color: theme.colors.onPrimary, fontFamily: theme.fontBold },
});
