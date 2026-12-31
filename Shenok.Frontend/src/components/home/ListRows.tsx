import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon } from '../AppIcon';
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
      <PageArt cover={page.cover} title={page.title} size={56} radius={28} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={2}>{page.title}</Text>
        <Text style={styles.rowMeta}>{page.unavailable ? 'برای مشاهده، دسترسی صفحه را بررسی کنید' : `${persianNumber(page.subscriberCount)} دنبال‌کننده`}</Text>
      </View>
      <Text style={styles.rowArrow}>‹</Text>
    </ListItem>
  );
});

export const VoiceRow = React.memo(function VoiceRow({ voice, cover, onPlay, onQueue, onDownload }: {
  voice: PageVoice; cover?: string | null; onPlay: () => void; onQueue: () => void; onDownload: () => void;
}) {
  const progress = voice.isCompleted ? 'تمام‌شده' : voice.positionSeconds ? `ادامه از ${formatTime(voice.positionSeconds)}` : '';
  const meta = [formatTime(voice.duration || 0), progress].filter(Boolean).join(' · ');
  return (
    <View style={styles.voiceListItem}>
      <Pressable accessibilityRole="button" accessibilityLabel={'پخش ' + voice.title} onPress={onPlay} style={styles.pressable}>
        <PageArt title={voice.title} cover={cover} size={46} />
        <View style={styles.rowText}>
          <Text numberOfLines={2} style={styles.rowTitle}>{voice.title}</Text>
          <Text style={styles.rowMeta}>{meta}</Text>
        </View>
        <AppIcon name="play" size={18} color={theme.colors.link} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'افزودن به فهرست، ' + voice.title} onPress={onQueue} style={styles.action}><AppIcon name="plus" /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'درخواست دریافت، ' + voice.title} onPress={onDownload} style={styles.action}><AppIcon name="download" /></Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  pageRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 3, paddingLeft: 9, marginBottom: 16, borderRadius: 34 },
  rowText: { flex: 1 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, lineHeight: 26, fontFamily: theme.fontBold, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 22 },
  rowArrow: { color: theme.colors.secondary, fontFamily: theme.fontRegular, fontSize: 26, paddingHorizontal: 8 },
  voiceListItem: { flexDirection: 'row-reverse', alignItems: 'center', padding: 8, marginBottom: 12, backgroundColor: theme.colors.surface, borderRadius: 20, ...theme.elevation.sm },
  pressable: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', minHeight: 48, gap: 10 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
