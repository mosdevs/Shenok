import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageVoice } from '../api/types';
import { ActionButton, AsyncState, Card, IconButton, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { VoiceRow } from '../components/home/ListRows';
import { theme } from '../theme';

type PageDetailScreenProps = {
  pageId: string;
  onBack: () => void;
  onPlay: (voice: PageVoice) => void;
  onAddToPlaylist: (voiceId: string) => void;
  onRequestDownload: (voiceId: string) => void;
  onProfileUpdate: () => void;
};

export function PageDetailScreen({ pageId, onBack, onPlay, onAddToPlaylist, onRequestDownload, onProfileUpdate }: PageDetailScreenProps) {
  const [detail, setDetail] = useState<{ page: { id: string; title: string; coverUrl: string | null; subscriberCount: number }; isFollowing: boolean; voices: PageVoice[] } | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setBusy(true); setError('');
    Promise.all([api.getPage(pageId), api.listFavorites(undefined, 50, 0)])
      .then(([page, favorites]) => {
        setDetail({ page: page.page, isFollowing: page.isFollowing, voices: page.voices });
        setFavorite(favorites.some((item) => item.id === pageId));
      })
      .catch((e) => setError(messageFor(e)))
      .finally(() => setBusy(false));
  }, [pageId]);
  useEffect(() => { load(); }, [pageId, load]);

  const toggleFollow = useCallback(async () => {
    if (!detail) return;
    try {
      await (detail.isFollowing ? api.unfollowPage(pageId) : api.followPage(pageId));
      load(); onProfileUpdate();
    } catch (e) { setError(messageFor(e)); }
  }, [detail, pageId, onProfileUpdate, load]);

  const toggleFavorite = useCallback(async () => {
    try {
      favorite ? await api.removeFavorite(pageId) : await api.addFavorite(pageId);
      setFavorite(!favorite);
    } catch (e) { setError(messageFor(e)); }
  }, [favorite, pageId]);

  if (!detail) {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="صفحه پادکست" onBack={onBack} />
      <AsyncState loading={busy || !error} error={error} onRetry={load} />
    </ScrollView>;
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="صفحه پادکست" onBack={onBack} />
    {error ? <InlineMessage message={error} error /> : null}
    <Card style={styles.detailHero}>
      <PageArt cover={detail.page.coverUrl} title={detail.page.title} size={150} />
      <Text style={styles.detailTitle}>{detail.page.title}</Text>
      <Text style={styles.detailMeta}>{detail.page.subscriberCount.toLocaleString()} دنبال‌کننده</Text>
      <View style={styles.inlineActions}>
        <ActionButton label={detail.isFollowing ? 'دنبال‌شده ✓' : 'دنبال کردن'} variant={detail.isFollowing ? 'secondary' : 'primary'} onPress={toggleFollow} style={{ flex: 1 }} />
        <IconButton label={favorite ? '♥' : '♡'} onPress={toggleFavorite} />
      </View>
    </Card>
    <SectionTitle title={`قسمت‌ها · ${detail.voices.length}`} />
    <AsyncState loading={false} error={error} empty={detail.voices.length === 0}
      emptyTitle="هنوز قسمتی منتشر نشده"
      emptyDetail="قسمت‌های این صفحه پس از آماده‌شدن نمایش داده می‌شوند.">
      {detail.voices.map((voice) => <VoiceRow key={voice.id} voice={voice} onPlay={() => onPlay(voice)} onQueue={() => onAddToPlaylist(voice.id)} onDownload={() => onRequestDownload(voice.id)} />)}
    </AsyncState>
    <InlineMessage message="نظرها، امتیازها و صفحه راوی هنوز در API ارائه نشده‌اند." />
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  loadingContainer: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  loadingLabel: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center' },
  detailHero: { alignItems: 'center', paddingVertical: 23, backgroundColor: theme.colors.tealDeep, borderColor: theme.colors.tealDeep },
  detailTitle: { color: theme.colors.onTeal, fontSize: 22, fontFamily: theme.fontBold, textAlign: 'center', marginTop: 14, lineHeight: 31 },
  detailMeta: { color: theme.colors.tealTint, fontFamily: theme.fontRegular, fontSize: 13, marginTop: 7 },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
});
