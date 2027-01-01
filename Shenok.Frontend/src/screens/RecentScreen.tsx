import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../components/AppIcon';
import { PageArt, ScreenHeader } from '../components/ui';
import { theme } from '../theme';
import type { RecentPage } from './HomeScreen';

export function RecentScreen({ recent, onBack, onOpen }: { recent: RecentPage[]; onBack: () => void; onOpen: (page: RecentPage) => void }) {
  return <ScrollView style={s.screen} contentContainerStyle={s.content}>
    <ScreenHeader title="شنیده‌های اخیر" onBack={onBack} />
    <Text style={s.note}>پادکست‌هایی که در این نوبت شنیده‌اید. این فهرست با بستن برنامه پاک می‌شود.</Text>
    {recent.length ? recent.map(page => <Pressable key={(page.local ? 'local:' : '') + page.id} accessibilityRole="button" accessibilityLabel={'باز کردن ' + page.title} onPress={() => onOpen(page)} style={s.row}>
      <PageArt source={page.cover} title={page.title} size={60} radius={4} />
      <View style={s.copy}><Text numberOfLines={2} style={s.title}>{page.title}</Text><Text style={s.note}>{page.local ? 'نمونهٔ محلی' : 'پادکست'}</Text></View>
      <AppIcon name="chevron-left" color={theme.colors.muted} />
    </Pressable>) : <View style={s.empty}><AppIcon name="headphones" size={42} color={theme.colors.muted} /><Text style={s.title}>هنوز چیزی نشنیده‌اید</Text><Text style={s.note}>با پخش اولین پادکست، شنیده‌های شما اینجا نمایش داده می‌شوند.</Text></View>}
  </ScrollView>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: 20, paddingBottom: 32 },
  row: { flexDirection: 'row-reverse', gap: 12, alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderColor: theme.colors.line },
  copy: { flex: 1 },
  title: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  note: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, lineHeight: 24, textAlign: 'right' },
  empty: { alignItems: 'center', paddingVertical: 44, gap: 14 },
});
