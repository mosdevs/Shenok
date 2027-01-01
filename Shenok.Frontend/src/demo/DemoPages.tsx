import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { InlineMessage, SectionTitle } from '../components/ui';
import { LinearGradient } from 'expo-linear-gradient';
import { PodcastIcon } from '../components/PodcastIcon';
import { useEpisodeLikes } from '../engagement/episodeLikes';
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
  const likes = useEpisodeLikes(page.id, page.episodes.map(episode => episode.id));
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
    <LinearGradient pointerEvents="none" colors={['#737373', '#4C4C4C', '#252525', '#121212']} locations={[0, 0.43, 0.76, 1]} style={styles.gradient} />
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="بازگشت" onPress={onBack} style={styles.iconButton}><View style={styles.mirror}><PodcastIcon name="back" size={24} /></View></Pressable>
      <Text style={styles.headerLabel}>نمونهٔ محلی</Text>
    </View>
    <Image source={page.cover} style={styles.detailCover} accessibilityLabel={'تصویر جلد ' + page.title} />
    <Text accessibilityRole="header" style={styles.detailTitle}>{page.title}</Text>
    <Text style={styles.creator}>{page.creator}</Text>
    <Text style={styles.meta}>{page.category} · {persianNumber(page.episodes.length)} قسمت · {durationLabel(total)}</Text>
    <View style={styles.heroActions}>
      <View style={styles.episodeCopy}><Text style={styles.sampleNote}>صداهای نمونهٔ شنوک</Text></View>
      {!!page.episodes.length && <Pressable accessibilityRole="button" accessibilityLabel="پخش قسمت اول" onPress={() => onPlay(page.episodes[0])} style={styles.playAll}><PodcastIcon name="play" size={30} color={theme.colors.onPrimary} /></Pressable>}
    </View>
    <Text style={styles.description}>{page.description}</Text>
    <SectionTitle title={'قسمت‌ها · ' + persianNumber(page.episodes.length)} />
    <Text style={styles.disclosure}>پسند قسمت‌ها روی این دستگاه ذخیره می‌شود.</Text>
    {likes.error ? <InlineMessage message={likes.error} error /> : null}
    {page.episodes.map((episode, index) => <View key={episode.id} style={styles.episode}>
      <Pressable onPress={() => onPlay(episode)} accessibilityRole="button" accessibilityLabel={'پخش ' + episode.title} style={({ pressed }) => [styles.episodeMain, pressed && styles.pressed]}>
        <Image source={page.cover} style={styles.episodeCover} />
        <View style={styles.episodeCopy}>
          <Text style={styles.title}>{episode.title}</Text>
          <Text style={styles.episodeDescription}>{episode.description}</Text>
        </View>
      </Pressable>
      <View style={styles.episodeActions}>
        <Text style={styles.meta}>{persianNumber(index + 1)} · {durationLabel(episode.duration)} · {episode.spoken ? 'گفتار فارسی' : 'بی‌کلام'}</Text>
        <View style={styles.episodeCopy} />
        <Pressable accessibilityRole="button" accessibilityLabel={(likes.isLiked(episode.id) ? 'لغو پسند، ' : 'پسندیدن، ') + episode.title}
          accessibilityState={{ selected: likes.isLiked(episode.id), disabled: !likes.ready }} disabled={!likes.ready} onPress={() => void likes.toggle(episode.id)} style={styles.iconButton}>
          <AppIcon name="heart" size={21} filled={likes.isLiked(episode.id)} color={likes.isLiked(episode.id) ? theme.colors.accent : theme.colors.muted} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={'پخش ' + episode.title} onPress={() => onPlay(episode)} hitSlop={6} style={styles.smallPlay}><PodcastIcon name="play" size={23} color={theme.colors.onPrimary} /></Pressable>
      </View>
    </View>)}
    <Text style={styles.disclosure}>پخش این نمونه در آمار شنیدن شما ثبت نمی‌شود.</Text>
  </ScrollView>;
}

function durationLabel(seconds: number): string {
  const total = Math.floor(seconds);
  return persianNumber(Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0'));
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#121212' },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 390 },
  searchResult: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 12, marginBottom: 8 },
  searchCover: { width: 58, height: 58, borderRadius: 4 },
  shelfDescription: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', fontSize: 12, lineHeight: 20, marginTop: -3, marginBottom: 12 },
  title: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 15, textAlign: 'right', writingDirection: 'rtl', lineHeight: 25 },
  subtitle: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20, minHeight: 40 },
  meta: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, textAlign: 'right', writingDirection: 'rtl', marginTop: 4, lineHeight: 20 },
  pressed: { opacity: 0.8 },
  detailContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  headerLabel: { fontFamily: theme.fontRegular, color: theme.colors.ink, fontSize: 12 },
  mirror: { transform: [{ scaleX: -1 }] },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  detailCover: { width: 194, height: 194, alignSelf: 'center', resizeMode: 'cover', borderRadius: 6, marginTop: -16, marginBottom: 20 },
  detailTitle: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 21, textAlign: 'right', writingDirection: 'rtl', lineHeight: 33 },
  creator: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 13, lineHeight: 24, textAlign: 'right', marginTop: 8 },
  heroActions: { flexDirection: 'row-reverse', alignItems: 'center', marginTop: 18, marginBottom: 24 },
  sampleNote: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, lineHeight: 23, textAlign: 'right' },
  playAll: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent },
  smallPlay: { width: 36, height: 36, borderRadius: 18, marginLeft: 4, marginRight: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent },
  description: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', writingDirection: 'rtl', fontSize: 13, lineHeight: 25, marginBottom: 6 },
  episode: { paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  episodeMain: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  episodeCover: { width: 56, height: 56, borderRadius: 4 },
  episodeActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 10 },
  episodeCopy: { flex: 1, minWidth: 0 },
  episodeDescription: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl', lineHeight: 21, marginTop: 4 },
  disclosure: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'right', writingDirection: 'rtl', fontSize: 11, lineHeight: 21, marginTop: 8 },
});
