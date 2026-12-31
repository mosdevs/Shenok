import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, IconButton, SectionTitle } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { theme } from '../theme';
import { persianNumber } from '../content/format';
import { type DemoEpisode, type DemoPage } from './catalog';

export function DemoSearchResults({ pages, onOpenPage }: { pages: readonly DemoPage[]; onOpenPage: (id: string) => void }) {
  return <View>
    <SectionTitle title="نمونه‌های شنوک" />
    <Text style={styles.shelfDescription}>این نمونه‌ها روی دستگاه پخش می‌شوند و در آمار شنیدن حساب شما ثبت نمی‌شوند.</Text>
    {pages.map((page) => <Pressable key={page.id} accessibilityRole="button" accessibilityLabel={`باز کردن ${page.title}`} onPress={() => onOpenPage(page.id)} style={({ pressed }) => [styles.searchResult, pressed && styles.pressed]}>
      <Image source={page.cover} style={styles.searchCover} />
      <View style={styles.episodeCopy}><Text style={styles.title}>{page.title}</Text><Text style={styles.meta}>نمونهٔ محلی · {persianNumber(page.episodes.length)} قسمت</Text><Text style={styles.subtitle}>{page.subtitle}</Text></View>
    </Pressable>)}
  </View>;
}

export function DemoPageScreen({ page, onBack, onPlay }: { page: DemoPage; onBack: () => void; onPlay: (episode: DemoEpisode) => void }) {
  const total = page.episodes.reduce((sum, episode) => sum + episode.duration, 0);
  return <ScrollView contentContainerStyle={styles.detailContent}>
    <View style={styles.header}><IconButton label="بازگشت ›" onPress={onBack} /><Text style={styles.headerLabel}>صفحهٔ نمونه</Text></View>
    <Card style={styles.hero}>
      <Image source={page.cover} style={styles.detailCover} accessibilityLabel={`تصویر جلد ${page.title}`} />
      <View style={styles.badge}><Text style={styles.badgeText}>{page.category}</Text></View>
      <Text style={styles.detailTitle}>{page.title}</Text>
      <Text style={styles.detailSubtitle}>{page.subtitle}</Text>
      <Text style={styles.creator}>{page.creator} · {persianNumber(page.episodes.length)} قطعه · {durationLabel(total)}</Text>
      <ActionButton label="پخش قسمت اول" onPress={() => onPlay(page.episodes[0])} style={styles.playAll} />
    </Card>
    <SectionTitle title="دربارهٔ این صفحه" />
    <Text style={styles.description}>{page.description}</Text>
    <SectionTitle title="قسمت‌ها" />
    {page.episodes.map((episode, index) => <Pressable key={episode.id} onPress={() => onPlay(episode)} accessibilityRole="button" accessibilityLabel={`پخش ${episode.title}`} style={({ pressed }) => [styles.episode, pressed && styles.pressed]}>
      <View style={styles.episodeNumber}><Text style={styles.number}>{persianNumber(index + 1)}</Text></View>
      <View style={styles.episodeCopy}>
        <Text style={styles.title}>{episode.title}</Text>
        <Text style={styles.episodeDescription}>{episode.description}</Text>
        <Text style={styles.meta}>{durationLabel(episode.duration)} · {episode.spoken ? 'گفتار فارسی' : 'بی‌کلام'}</Text>
      </View>
      <AppIcon name="play" color={theme.colors.link} />
    </Pressable>)}
    <Text style={styles.disclosure}>پخش این نمونه در آمار شنیدن شما ثبت نمی‌شود.</Text>
  </ScrollView>;
}

function durationLabel(seconds: number): string {
  const total = Math.floor(seconds);
  return persianNumber(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
}

const styles = StyleSheet.create({
  searchResult: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 12, marginBottom: 10, borderRadius: 18, backgroundColor: theme.colors.surface },
  searchCover: { width: 58, height: 58, borderRadius: 18 },
  shelfDescription: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', fontSize: 12, lineHeight: 20, marginTop: -3, marginBottom: 12 },
  badge: { backgroundColor: theme.colors.surfaceSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, alignSelf: 'center' },
  badgeText: { fontFamily: theme.fontBold, color: theme.colors.secondary, fontSize: 10, fontWeight: '700' },
  title: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right', lineHeight: 23 },
  subtitle: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, textAlign: 'right', lineHeight: 20, minHeight: 40 },
  meta: { fontFamily: theme.fontRegular, color: theme.colors.secondary, fontSize: 11, textAlign: 'right', marginTop: 4, lineHeight: 18 },
  pressed: { opacity: 0.8 },
  detailContent: { padding: 20, paddingTop: 13, paddingBottom: 32 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  headerLabel: { fontFamily: theme.fontBold, color: theme.colors.muted, fontSize: 13, fontWeight: '700' },
  hero: { padding: 16, alignItems: 'center' },
  detailCover: { width: 180, height: 180, alignSelf: 'center', resizeMode: 'cover', borderRadius: 32, marginBottom: 14 },
  detailTitle: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 24, fontWeight: '800', textAlign: 'center', lineHeight: 34, marginTop: 10 },
  detailSubtitle: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 24, marginTop: 4 },
  creator: { fontFamily: theme.fontRegular, color: theme.colors.secondary, fontSize: 11, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  playAll: { marginTop: 15, alignSelf: 'stretch' },
  description: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', fontSize: 14, lineHeight: 26 },
  episode: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, padding: 14, backgroundColor: theme.colors.surface, borderRadius: 18, marginBottom: 10 },
  episodeNumber: { backgroundColor: theme.colors.surfaceSoft, width: 32, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: theme.fontBold, color: theme.colors.secondary, fontSize: 13, fontWeight: '700' },
  episodeCopy: { flex: 1 },
  episodeDescription: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, textAlign: 'right', lineHeight: 21, marginTop: 4 },
  disclosure: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', fontSize: 11, lineHeight: 21, marginTop: 16 },
});
