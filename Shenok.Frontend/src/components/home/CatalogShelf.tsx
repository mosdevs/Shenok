import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../../api/client';
import type { PageCard } from '../../api/types';
import { CoverCard, Rail } from './Shelves';
import { Skeleton } from '../ui';
import { theme } from '../../theme';
import { persianNumber } from '../../content/format';
import type { Sort } from '../../screens/HomeScreen';

export function CatalogShelf({ title, sort, width, onOpen, onMore }: { title: string; sort: Sort; width: number; onOpen: (id: string) => void; onMore: (sort: Sort) => void }) {
  const [items, setItems] = useState<PageCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setError(''); setItems([]);
    try { const result = await api.listPages(undefined, sort, undefined, 8); if (request === generation.current) setItems(result); }
    catch (e) { if (request === generation.current) setError(messageFor(e)); }
    finally { if (request === generation.current) setLoading(false); }
  }, [sort]);
  useEffect(() => { void load(); return () => { generation.current++; }; }, [load]);
  if (!loading && !error && !items.length) return null;
  return <View>
    <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel={'نمایش همهٔ ' + title} onPress={() => onMore(sort)} style={s.more}><Text style={s.moreText}>نمایش همه</Text></Pressable></View>
    {error ? <View style={s.failure}><Text accessibilityRole="alert" style={s.error}>{error}</Text><Pressable accessibilityRole="button" onPress={load} style={s.retry}><Text style={s.retryText}>تلاش دوباره</Text></Pressable></View> : <Rail>{loading ? [1,2,3].map(i => <Skeleton key={i} width={width} height={width + 42} radius={4} />) : items.map((page, i) => <CoverCard key={page.id} title={page.title} cover={page.cover} width={width} index={i} detail={persianNumber(page.subscriberCount) + ' دنبال‌کننده'} onPress={() => onOpen(page.id)} />)}</Rail>}
  </View>;
}
const s = StyleSheet.create({
  heading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, justifyContent: 'space-between', marginTop: 22, marginBottom: 9 },
  title: { flex: 1, fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, color: theme.colors.ink, textAlign: 'right' },
  more: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 }, moreText: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 10, lineHeight: 19 },
  failure: { backgroundColor: theme.colors.surface, padding: 14, borderRadius: 6 }, error: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', fontSize: 12, lineHeight: 22 },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 8 }, retryText: { fontFamily: theme.fontBold, color: theme.colors.accent, fontSize: 12 },
});
