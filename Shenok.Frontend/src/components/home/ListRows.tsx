import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../../api/client';
import type { PageCard, PageVoice } from '../../api/types';
import { PageArt, ActionButton, IconButton, ListItem } from '../ui';
import { persianNumber } from '../../content/editorial';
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
      <PageArt cover={page.cover} title={page.title} size={74} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={2}>{page.title}</Text>
        <Text style={styles.rowMeta}>{page.unavailable ? 'برای مشاهده، دسترسی صفحه را بررسی کنید' : `${persianNumber(page.subscriberCount)} همراه`}</Text>
      </View>
      <Text style={styles.rowArrow}>‹</Text>
    </ListItem>
  );
});

export const VoiceRow = React.memo(function VoiceRow({ voice, onPlay, onQueue, onDownload }: {
  voice: PageVoice; onPlay: () => void; onQueue: () => void; onDownload: () => void;
}) {
  const progress = voice.isCompleted ? 'تمام‌شده' : voice.positionSeconds ? `ادامه از ${formatTime(voice.positionSeconds)}` : '';
  const meta = [formatTime(voice.duration || 0), progress].filter(Boolean).join(' · ');
  return (
    <ListItem style={styles.voiceListItem} accessibilityLabel={voice.title}>
      <PressableRegion onPress={onPlay}>
        <PageArt title={voice.title} size={62} />
        <View style={styles.rowText}>
          <Text numberOfLines={2} style={styles.rowTitle}>{voice.title}</Text>
          <Text style={styles.rowMeta}>{meta}</Text>
        </View>
        <Text style={styles.playInline}>▶</Text>
      </PressableRegion>
      <View style={styles.voiceActions}>
        <PressableRegion onPress={onQueue}><Text style={styles.link}>＋ افزودن به فهرست</Text></PressableRegion>
        <PressableRegion onPress={onDownload}><Text style={styles.rowMeta}>↓ ثبت دانلود</Text></PressableRegion>
      </View>
    </ListItem>
  );
});

function PressableRegion({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.pressable}>{children}</Pressable>;
}

const styles = StyleSheet.create({
  pageRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: theme.colors.line },
  rowText: { flex: 1 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, lineHeight: 26, fontFamily: theme.fontBold, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 22 },
  rowArrow: { color: theme.colors.teal, fontFamily: theme.fontRegular, fontSize: 26, paddingHorizontal: 8 },
  voiceListItem: { padding: 12, marginBottom: 10, borderWidth: 1, borderColor: theme.colors.line },
  pressable: { flexDirection: 'row-reverse', alignItems: 'center', minHeight: 44, gap: 11, flexShrink: 1 },
  voiceActions: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: 9, paddingTop: 9, borderTopWidth: 1, borderTopColor: theme.colors.line },
  playInline: { color: theme.colors.coral, fontSize: 17, fontFamily: theme.fontBold, padding: 10, borderRadius: theme.radius.pill, backgroundColor: theme.colors.coralTint },
  link: { color: theme.colors.teal, fontFamily: theme.fontBold, fontSize: 13, textAlign: 'right', marginTop: 8 },
});
