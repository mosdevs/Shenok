import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PageVoice, PageDetail } from '../api/types';
import { ActionButton, AsyncState, RoundAction, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { VoiceRow } from '../components/home/ListRows';
import { theme } from '../theme';

type PageDetailScreenProps = {
  pageId: string;
  onBack: () => void;
  onPlay: (voice: PageVoice, page: PageDetail['page']) => void;
  onAddToPlaylist: (voiceId: string) => void;
  onRequestDownload: (voiceId: string) => void;
  onProfileUpdate: () => void;
  onScan?: () => void;
  onPageLoaded?: (page: PageDetail) => void;
  progress?: Record<string, Pick<PageVoice, 'positionSeconds' | 'isCompleted'>>;
};

export function PageDetailScreen({ pageId, onBack, onPlay, onAddToPlaylist, onRequestDownload, onProfileUpdate, onScan, onPageLoaded, progress }: PageDetailScreenProps) {
  const [detail, setDetail] = useState<PageDetail | null>(null);
  const [favorite, setFavorite] = useState<boolean | null>(null);
  const [product, setProduct] = useState<{ title: string; available: boolean } | null>(null);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [retry, setRetry] = useState(0);
  const load = useCallback(() => setRetry(n => n + 1), []);
  useEffect(() => {
    let active = true;
    setError(''); setActionError(''); setFavorite(null); setLocked(false); setProduct(null); setDetail(null);
    api.getPage(pageId).then(data => { if (active) { setDetail(data); onPageLoaded?.(data); } })
      .catch(e => { if (active) {
        if (e?.status === 403 && e.problem?.detail === 'The page is locked.') {
          setLocked(true);
          api.getStoreProduct(pageId).then(item => { if (active) setProduct(item); }).catch(() => undefined);
        }
        setError(messageFor(e));
      } });
    api.isFavorite(pageId).then(value => { if (active) setFavorite(value); })
      .catch(e => { if (active) setActionError(messageFor(e)); });
    return () => { active = false; };
  }, [pageId, retry, onPageLoaded]);

  const voices = detail?.voices.map(voice => ({ ...voice, ...progress?.[voice.id] })) ?? [];

  async function toggle(action: 'follow' | 'favorite') {
    if (busy || !detail) return;
    setBusy(true); setActionError('');
    try {
      if (action === 'follow') {
        await (detail.isFollowing ? api.unfollowPage(pageId) : api.followPage(pageId));
        setDetail({ ...detail, isFollowing: !detail.isFollowing, page: { ...detail.page,
          subscriberCount: Math.max(0, detail.page.subscriberCount + (detail.isFollowing ? -1 : 1)) } });
        onProfileUpdate();
      } else if (favorite !== null) {
        await (favorite ? api.removeFavorite(pageId) : api.addFavorite(pageId));
        setFavorite(!favorite);
      }
    } catch (e) { setActionError(messageFor(e)); }
    finally { setBusy(false); }
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="صفحه پادکست" onBack={onBack} />
    {locked && onScan ? <View style={styles.locked}>
      <PageArt size={126} title="کارت صوتی" />
      <Text accessibilityRole="header" style={styles.title}>این صفحه با کارت صوتی باز می‌شود</Text>
      <Text style={styles.explanation}>موج روی کارت را با دوربین اسکن کنید یا عکس کارت را از گالری انتخاب کنید.</Text>
      {product && <Text style={styles.explanation}>{product.title} · {product.available ? 'کارت موجود است' : 'کارت فعلاً موجود نیست'}</Text>}
      <ActionButton label="اسکن کارت صوتی" onPress={onScan} style={{ alignSelf: 'stretch' }} />
    </View> : <AsyncState loading={!detail && !error} error={error} onRetry={load}>
      {detail && <>
        <View style={styles.art}><PageArt cover={detail.page.coverUrl} title={detail.page.title} size={182} radius={32} /></View>
        <View style={styles.row}>
          <View style={styles.text}>
            <Text style={styles.title}>{detail.page.title}</Text>
            <Text style={styles.meta}>{detail.page.subscriberCount.toLocaleString('fa-IR')} دنبال‌کننده</Text>
          </View>
          <RoundAction icon="heart" label={favorite ? 'حذف از پسندیده‌ها' : 'افزودن به پسندیده‌ها'} selected={!!favorite} disabled={busy || favorite === null} onPress={() => toggle('favorite')} />
        </View>
        <View style={styles.row}>
          <ActionButton label={detail.isFollowing ? 'لغو دنبال کردن' : 'دنبال کردن'} variant="secondary" disabled={busy} onPress={() => toggle('follow')} style={styles.text} />
          {voices.length > 0 && <ActionButton label="پخش" onPress={() => onPlay(voices.find(v => !v.isCompleted) ?? voices[0], detail.page)} style={styles.text} />}
        </View>
        {actionError ? <><InlineMessage message={actionError} error /><ActionButton label="تلاش دوباره" variant="quiet" onPress={load} /></> : null}
        <SectionTitle title={'قسمت‌ها · ' + voices.length.toLocaleString('fa-IR')} />
        {voices.map(voice => <VoiceRow key={voice.id} voice={voice} cover={detail.page.coverUrl} onPlay={() => onPlay(voice, detail.page)} onQueue={() => onAddToPlaylist(voice.id)} onDownload={() => onRequestDownload(voice.id)} />)}
        {!voices.length && <InlineMessage message="هنوز قسمتی منتشر نشده است." />}
      </>}
    </AsyncState>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 26 },
  art: { alignSelf: 'center', borderRadius: 32, ...theme.elevation.lg, marginVertical: 18 },
  title: { color: theme.colors.ink, fontSize: 19, fontFamily: theme.fontBold, textAlign: 'right', lineHeight: 31 },
  meta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', marginTop: 3 },
  text: { flex: 1 },
  locked: { marginTop: 24, alignItems: 'center', gap: 16, backgroundColor: theme.colors.surface, borderRadius: 26, padding: 22, ...theme.elevation.md },
  explanation: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 25, textAlign: 'center' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginTop: 16 },
});
