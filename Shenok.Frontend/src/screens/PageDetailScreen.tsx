import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { api, messageFor } from '../api/client';
import type { PageVoice, PageDetail } from '../api/types';
import { ActionButton, AsyncState, InlineMessage, PageArt, SectionTitle } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { PodcastIcon } from '../components/PodcastIcon';
import { VoiceRow } from '../components/home/ListRows';
import { useEpisodeLikes } from '../engagement/episodeLikes';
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
  const generation = useRef(0);
  const mutationBusy = useRef(false);
  const load = useCallback(() => setRetry(n => n + 1), []);
  useEffect(() => {
    const request = ++generation.current;
    const current = () => request === generation.current;
    mutationBusy.current = false; setBusy(false);
    setError(''); setActionError(''); setFavorite(null); setLocked(false); setProduct(null); setDetail(null);
    api.getPage(pageId).then(data => { if (current()) { setDetail(data); onPageLoaded?.(data); } })
      .catch(e => { if (current()) {
        if (e?.status === 403 && e.problem?.detail === 'The page is locked.') {
          setLocked(true);
          api.getStoreProduct(pageId).then(item => { if (current()) setProduct(item); }).catch(() => undefined);
        }
        setError(messageFor(e));
      } });
    api.isFavorite(pageId).then(value => { if (current()) setFavorite(value); })
      .catch(e => { if (current()) setActionError(messageFor(e)); });
    return () => { generation.current++; };
  }, [pageId, retry, onPageLoaded]);

  const voices = detail?.voices.map(voice => ({ ...voice, ...progress?.[voice.id] })) ?? [];
  const likes = useEpisodeLikes(pageId, voices.map(voice => voice.id));

  async function toggle(action: 'follow' | 'favorite') {
    if (mutationBusy.current || !detail) return;
    mutationBusy.current = true;
    const request = generation.current;
    setBusy(true); setActionError('');
    try {
      if (action === 'follow') {
        await (detail.isFollowing ? api.unfollowPage(pageId) : api.followPage(pageId));
        if (request !== generation.current) return;
        setDetail({ ...detail, isFollowing: !detail.isFollowing, page: { ...detail.page,
          subscriberCount: Math.max(0, detail.page.subscriberCount + (detail.isFollowing ? -1 : 1)) } });
        onProfileUpdate();
      } else if (favorite !== null) {
        await (favorite ? api.removeFavorite(pageId) : api.addFavorite(pageId));
        if (request === generation.current) setFavorite(!favorite);
      }
    } catch (e) { if (request === generation.current) setActionError(messageFor(e)); }
    finally { if (request === generation.current) { mutationBusy.current = false; setBusy(false); } }
  }
  async function sharePage() {
    if (!detail) return;
    try { await Share.share({ title: detail.page.title, message: detail.page.title + ' | شنوک' }); }
    catch (e) { setActionError(messageFor(e)); }
  }

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} showsVerticalScrollIndicator={false}>
    <LinearGradient pointerEvents="none" colors={['#737373', '#4C4C4C', '#252525', '#121212']} locations={[0, 0.43, 0.76, 1]} style={styles.gradient} />
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="بازگشت" onPress={onBack} style={styles.iconButton}><View style={styles.mirror}><PodcastIcon name="back" size={24} /></View></Pressable>
      <Text style={styles.headerLabel}>پادکست</Text>
    </View>
    {locked && onScan ? <View style={styles.locked}>
      <PageArt size={126} radius={6} title="کارت صوتی" />
      <Text accessibilityRole="header" style={styles.title}>این صفحه با کارت صوتی باز می‌شود</Text>
      <Text style={styles.explanation}>موج روی کارت را با دوربین اسکن کنید یا عکس کارت را از گالری انتخاب کنید.</Text>
      {product && <Text style={styles.explanation}>{product.title} · {product.available ? 'کارت موجود است' : 'کارت فعلاً موجود نیست'}</Text>}
      <ActionButton label="اسکن کارت صوتی" onPress={onScan} style={{ alignSelf: 'stretch' }} />
    </View> : <AsyncState loading={!detail && !error} error={error} onRetry={load}>
      {detail && <>
        <View style={styles.art}><PageArt cover={detail.page.coverUrl} title={detail.page.title} size={194} radius={6} /></View>
        <Text accessibilityRole="header" style={styles.title}>{detail.page.title}</Text>
        <Text style={styles.meta}>{detail.page.subscriberCount.toLocaleString('fa-IR')} دنبال‌کننده · {voices.length.toLocaleString('fa-IR')} قسمت</Text>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel={detail.isFollowing ? 'لغو دنبال کردن' : 'دنبال کردن'}
            accessibilityState={{ selected: detail.isFollowing, disabled: busy }} disabled={busy} onPress={() => toggle('follow')}
            style={[styles.follow, detail.isFollowing && styles.following, busy && styles.disabled]}>
            <Text style={[styles.followLabel, detail.isFollowing && styles.followingLabel]}>{detail.isFollowing ? 'دنبال می‌کنید' : 'دنبال کردن'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={favorite ? 'حذف از پسندیده‌ها' : 'افزودن به پسندیده‌ها'}
            accessibilityState={{ selected: !!favorite, disabled: busy || favorite === null }} disabled={busy || favorite === null} onPress={() => toggle('favorite')} style={styles.iconButton}>
            <AppIcon name="heart" size={23} color={favorite ? theme.colors.accent : theme.colors.muted} filled={!!favorite} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="اشتراک‌گذاری پادکست" onPress={sharePage} style={styles.iconButton}><PodcastIcon name="share" size={23} color={theme.colors.muted} /></Pressable>
          <View style={styles.spacer} />
          {!!voices.length && <Pressable accessibilityRole="button" accessibilityLabel="پخش" onPress={() => onPlay(voices.find(v => !v.isCompleted) ?? voices[0], detail.page)} style={styles.play}><PodcastIcon name="play" size={30} color={theme.colors.onPrimary} /></Pressable>}
        </View>
        {actionError ? <><InlineMessage message={actionError} error /><ActionButton label="تلاش دوباره" variant="quiet" onPress={load} /></> : null}
        <SectionTitle title={'قسمت‌ها · ' + voices.length.toLocaleString('fa-IR')} />
        <Text style={styles.localNote}>پسند قسمت‌ها در حساب شما ذخیره و بین دستگاه‌ها همگام می‌شود.</Text>
        {likes.error ? <><InlineMessage message={likes.error} error /><ActionButton label="دریافت دوبارهٔ پسند قسمت‌ها" variant="quiet" onPress={likes.retry} /></> : null}
        {voices.map(voice => <VoiceRow key={voice.id} voice={voice} cover={detail.page.coverUrl} onPlay={() => onPlay(voice, detail.page)}
          onQueue={() => onAddToPlaylist(voice.id)} onDownload={() => onRequestDownload(voice.id)} liked={likes.isLiked(voice.id)}
          onLike={() => void likes.toggle(voice.id)} likeDisabled={!likes.ready} />)}
        {!voices.length && <InlineMessage message="هنوز قسمتی منتشر نشده است." />}
      </>}
    </AsyncState>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#121212' },
  pagePad: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 390 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  headerLabel: { color: theme.colors.ink, fontFamily: theme.fontRegular, fontSize: 12 },
  mirror: { transform: [{ scaleX: -1 }] },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  art: { alignSelf: 'center', marginTop: -16, marginBottom: 20 },
  title: { color: theme.colors.ink, fontSize: 21, fontFamily: theme.fontBold, textAlign: 'right', writingDirection: 'rtl', lineHeight: 33 },
  meta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', writingDirection: 'rtl', marginTop: 10, lineHeight: 23 },
  actions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 18, marginBottom: 15 },
  spacer: { flex: 1 },
  follow: { minHeight: 36, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', borderWidth: 1, borderColor: '#A7A7A7' },
  following: { borderColor: theme.colors.accent },
  followLabel: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 23 },
  followingLabel: { color: theme.colors.accent },
  disabled: { opacity: 0.55 },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  localNote: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 11, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl', marginBottom: 1 },
  locked: { marginTop: 24, alignItems: 'center', gap: 16, padding: 20 },
  explanation: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 25, textAlign: 'center' },
});
