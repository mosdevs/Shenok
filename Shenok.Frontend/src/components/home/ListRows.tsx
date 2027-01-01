import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../AppIcon';
import { PodcastIcon } from '../PodcastIcon';
import type { PageCard, PageVoice } from '../../api/types';
import { PageArt, ListItem } from '../ui';
import { persianNumber } from '../../content/format';
import { theme } from '../../theme';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return persianNumber('۰:۰۰');
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = persianNumber(`${total % 60}`.padStart(2, '0'));
  return `${persianNumber(String(mins))}:${secs}`;
}

export const PageCardRow = React.memo(function PageCardRow({ page, onOpenPage }: { page: PageCard; onOpenPage: (id: string) => void }) {
  const onPress = React.useCallback(() => onOpenPage(page.id), [page.id, onOpenPage]);
  return (
    <ListItem onPress={onPress} style={styles.pageRow} accessibilityLabel={`باز کردن ${page.title}`}>
      <PageArt cover={page.cover} title={page.title} size={56} radius={4} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={2}>{page.title}</Text>
        <Text style={styles.rowMeta}>{page.unavailable ? 'برای مشاهده، دسترسی صفحه را بررسی کنید' : `${persianNumber(page.subscriberCount)} دنبال‌کننده`}</Text>
      </View>
      <Text style={styles.rowArrow}>‹</Text>
    </ListItem>
  );
});

export const VoiceRow = React.memo(function VoiceRow({ voice, cover, onPlay, onQueue, onDownload, liked, onLike, likeDisabled }: {
  voice: PageVoice; cover?: string | null; onPlay: () => void; onQueue: () => void; onDownload: () => void;
  liked?: boolean; onLike?: () => void; likeDisabled?: boolean;
}) {
  const progress = voice.isCompleted ? 'تمام‌شده' : voice.positionSeconds ? 'ادامه از ' + formatTime(voice.positionSeconds) : '';
  const meta = [voice.duration === null ? 'مدت نامشخص' : formatTime(voice.duration), progress].filter(Boolean).join(' · ');
  return <View style={styles.voiceListItem}>
    <Pressable accessibilityRole="button" accessibilityLabel={'پخش ' + voice.title} onPress={onPlay} style={styles.pressable}>
      <PageArt title={voice.title} cover={cover} size={56} radius={4} />
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={styles.rowTitle}>{voice.title}</Text>
        <Text style={styles.rowMeta}>{meta}</Text>
      </View>
    </Pressable>
    <View style={styles.voiceActions}>
      <Text style={styles.episodeLabel}>اپیزود</Text>
      <View style={styles.spacer} />
      {onLike && <Pressable accessibilityRole="button" accessibilityLabel={(liked ? 'لغو پسند، ' : 'پسندیدن، ') + voice.title}
        accessibilityState={{ selected: !!liked, disabled: !!likeDisabled }} disabled={likeDisabled} onPress={onLike} style={styles.action}>
        <AppIcon name="heart" size={21} color={liked ? theme.colors.accent : theme.colors.muted} filled={liked} />
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={'افزودن به فهرست، ' + voice.title} onPress={onQueue} style={styles.action}><PodcastIcon name="add" size={23} color={theme.colors.muted} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'درخواست دریافت، ' + voice.title} onPress={onDownload} style={styles.action}><PodcastIcon name="download" size={23} color={theme.colors.muted} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'پخش ' + voice.title} onPress={onPlay} hitSlop={6} style={styles.episodePlay}><PodcastIcon name="play" size={23} color={theme.colors.onPrimary} /></Pressable>
    </View>
  </View>;
});

const styles = StyleSheet.create({
  pageRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 3, paddingLeft: 9, marginBottom: 16, borderRadius: 4 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, lineHeight: 26, fontFamily: theme.fontBold, textAlign: 'right', writingDirection: 'rtl' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', writingDirection: 'rtl', marginTop: 5, lineHeight: 22 },
  rowArrow: { color: theme.colors.secondary, fontFamily: theme.fontRegular, fontSize: 26, paddingHorizontal: 8 },
  voiceListItem: { paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  pressable: { flexDirection: 'row-reverse', alignItems: 'center', minHeight: 56, gap: 12 },
  voiceActions: { flexDirection: 'row-reverse', alignItems: 'center', marginTop: 10, gap: 4 },
  spacer: { flex: 1 },
  episodeLabel: { fontFamily: theme.fontRegular, fontSize: 11, lineHeight: 22, color: theme.colors.muted, textAlign: 'right' },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  episodePlay: { width: 36, height: 36, marginLeft: 4, marginRight: 6, borderRadius: 18, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
});
