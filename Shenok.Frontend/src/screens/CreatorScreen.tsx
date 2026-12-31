import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api, messageFor } from '../api/client';
import type { PageVoice, RegisteredWaveform } from '../api/types';
import { ActionButton, Card, Field, InlineMessage, SectionTitle, ScreenHeader } from '../components/ui';
import { WaveformCard } from '../components/WaveformCard';
import { persianNumber, validWebUrl } from '../content/format';
import { theme } from '../theme';

const validId = (value: string) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value.trim());
type FileInfo = { uri: string; name: string; type: string };
type DestructiveAction = 'archive' | 'revoke';

export function CreatorScreen({ onBack }: { onBack: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState('');
  const [pageId, setPageId] = useState('');
  const [savedId, setSavedId] = useState('');
  const [existing, setExisting] = useState(false);
  const [voiceTitle, setVoiceTitle] = useState('');
  const [file, setFile] = useState<FileInfo | null>(null);
  const [waveforms, setWaveforms] = useState<RegisteredWaveform[]>([]);
  const [waveformId, setWaveformId] = useState('');
  const [voices, setVoices] = useState<PageVoice[]>([]);
  const [voiceId, setVoiceId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<DestructiveAction>();
  const pending = useRef(false);
  const voiceOnPage = voices.some(v => v.id === voiceId.trim());

  async function perform(action: () => Promise<string>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setMessage(''); setError(''); setConfirm(undefined);
    try { setMessage(await action()); }
    catch (e) { setError(messageFor(e)); }
    finally { setBusy(false); pending.current = false; }
  }
  const write = () => perform(async () => {
    if (cover.trim() && !validWebUrl(cover.trim())) throw new Error('نشانی کامل تصویر جلد را وارد کنید.');
    const metadata = { title: title.trim(), description: description.trim(), coverImageUrl: cover.trim() || null };
    if (pageId) {
      await api.updatePage(pageId, metadata);
      return 'مشخصات صفحه ذخیره شد.';
    }
    const created = await api.createPage(metadata);
    if (!created.pageId) throw new Error('شناسهٔ پیش‌نویس دریافت نشد.');
    setPageId(created.pageId);
    return 'پیش‌نویس ساخته شد. حالا می‌توانید قسمت اول را بارگذاری کنید.';
  });
  const open = () => perform(async () => {
    const data = await api.getPage(savedId.trim());
    setTitle(data.page.title); setCover(data.page.coverUrl ?? ''); setPageId(data.page.id); setVoices(data.voices);
    return 'صفحه باز شد.';
  });
  async function refresh() {
    const data = await api.getPage(pageId);
    setVoices(data.voices);
    return data.voices;
  }
  const pick = () => perform(async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
    if (picked.canceled || !picked.assets[0]) return '';
    const asset = picked.assets[0];
    if (asset.size !== undefined && (asset.size === 0 || asset.size > 100 * 1024 * 1024)) {
      setFile(null); throw new Error('فایل نباید خالی یا بزرگ‌تر از ۱۰۰ مگابایت باشد.');
    }
    const name = asset.name || 'audio.mp3';
    const types: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg', webm: 'audio/webm' };
    const type = types[name.split('.').pop()?.toLowerCase() ?? ''] || asset.mimeType;
    if (!type || !/^audio\/(mpeg|mp3|wav|x-wav|wave|aac|mp4|x-m4a|m4a|ogg|webm|flac|x-flac)$/i.test(type)) {
      setFile(null); throw new Error('این نوع فایل صوتی پشتیبانی نمی‌شود.');
    }
    setFile({ uri: asset.uri, name, type });
    return '';
  });
  const upload = () => perform(async () => {
    if (!file || !pageId) return '';
    const uploaded = await api.uploadVoice(pageId, voiceTitle.trim() || file.name.slice(0, 200), file);
    setFile(null); setVoiceTitle(''); setVoiceId(uploaded.voiceId); setNewTitle(uploaded.title);
    try {
      const rows = await refresh();
      if (!rows.some(row => row.id === uploaded.voiceId)) return 'فایل دریافت شد. پس از آماده شدن، قسمت را با شناسهٔ زیر به صفحه اضافه کنید.';
    } catch { return 'فایل دریافت شد. برای مشاهدهٔ قسمت‌ها فهرست را تازه کنید.'; }
    return 'فایل بارگذاری شد. پس از آماده شدن صدا، زمان آن در فهرست نمایش داده می‌شود.';
  });
  const register = (targetType: 'Page' | 'Voice') => perform(async () => {
    const mapping = await api.registerWaveform({ targetType, targetId: targetType === 'Page' ? pageId : voiceId.trim() });
    setWaveformId(mapping.waveformId); setWaveforms(previous => [mapping, ...previous]);
    return 'کارت صوتی ثبت شد. تصویر کارت و شناسه‌اش را نگه دارید.';
  });
  function move(index: number, delta: number) {
    const next = [...voices];
    if (!next[index + delta]) return;
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setVoices(next);
  }
  const destructive = (kind: DestructiveAction) => perform(async () => {
    if (kind === 'archive') {
      await api.archivePage(pageId);
      return 'صفحه بایگانی شد.';
    }
    await api.revokeWaveform(waveformId.trim());
    setWaveforms(prev => prev.filter(wave => wave.waveformId !== waveformId.trim()));
    setWaveformId('');
    return 'کارت صوتی باطل شد.';
  });
  const feedback = <>{error ? <InlineMessage message={error} error /> : null}{message ? <InlineMessage message={message} /> : null}</>;
  return <View style={s.wrapper}>
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="استودیوی شنوک" onBack={onBack} />
      {!pageId && <ActionButton variant="secondary" disabled={busy} label={existing ? 'ساخت صفحهٔ تازه' : 'باز کردن صفحه با شناسه'} onPress={() => { setExisting(!existing); setError(''); }} />}
      {existing && !pageId ? <Card style={s.card}>
        <Field label="شناسهٔ صفحه" value={savedId} onChangeText={setSavedId} rightToLeft={false} maxLength={36} />
        <ActionButton label="باز کردن صفحه" onPress={open} disabled={busy || !validId(savedId)} />
      </Card> : <Card style={s.card}>
        <Text style={s.title}>{pageId ? title : 'صفحهٔ تازه'}</Text>
        {pageId ? <><Text style={s.hint}>شناسهٔ صفحه را برای باز کردن دوباره ذخیره کنید.</Text><Text selectable style={s.id}>{pageId}</Text></> : null}
        {!existing && <>
          <Field label="عنوان صفحه" value={title} onChangeText={setTitle} maxLength={200} />
          <Field label="توضیحات" value={description} onChangeText={setDescription} multiline maxLength={4000} />
          <Field label="نشانی تصویر جلد" value={cover} onChangeText={setCover} rightToLeft={false} keyboardType="url" maxLength={2048} />
          <ActionButton label={pageId ? 'ذخیرهٔ مشخصات صفحه' : 'ایجاد پیش‌نویس'} onPress={write} disabled={busy || !title.trim()} />
        </>}
      </Card>}
      {pageId ? <>
        <SectionTitle title="بارگذاری صدا" />
        <Card style={s.card}>
          <Field label="عنوان قسمت" value={voiceTitle} onChangeText={setVoiceTitle} maxLength={200} />
          <ActionButton label={file ? file.name : 'انتخاب فایل صوتی'} variant="secondary" onPress={pick} disabled={busy} />
          <ActionButton label="بارگذاری فایل" onPress={upload} disabled={busy || !file} />
        </Card>
        <SectionTitle title={'قسمت‌ها · ' + persianNumber(voices.length)} action={busy ? undefined : 'تازه‌سازی'} onAction={() => perform(async () => { await refresh(); return 'فهرست تازه شد.'; })} />
        {voices.map((voice, index) => <View key={voice.id} style={s.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={'انتخاب ' + voice.title} disabled={busy} style={s.text} onPress={() => { setVoiceId(voice.id); setNewTitle(voice.title); }}>
            <Text style={s.title}>{voice.title}</Text>
            <Text style={s.hint}>{voice.id === voiceId ? 'انتخاب شده' : voice.duration ? persianNumber(Math.ceil(voice.duration)) + ' ثانیه' : 'در حال آماده‌سازی'}</Text>
          </Pressable>
          {[-1, 1].map(delta => <Pressable key={delta} accessibilityRole="button" accessibilityLabel={'انتقال ' + voice.title + (delta > 0 ? ' به پایین' : ' به بالا')}
            style={[s.step, !voices[index + delta] && s.dim]} disabled={busy || !voices[index + delta]} onPress={() => move(index, delta)}>
            <Text style={s.title}>{delta > 0 ? '↓' : '↑'}</Text>
          </Pressable>)}
        </View>)}
        {voices.length > 1 && <ActionButton label="ذخیرهٔ ترتیب قسمت‌ها" variant="secondary" disabled={busy} onPress={() => perform(async () => {
          await api.reorderPageVoices(pageId, voices.map(voice => voice.id)); return 'ترتیب قسمت‌ها ذخیره شد.';
        })} />}
        <Card style={s.card}>
          <Field label="شناسهٔ قسمت" value={voiceId} onChangeText={value => { setVoiceId(value); setNewTitle(''); }} rightToLeft={false} maxLength={36} />
          {!voiceOnPage ? <ActionButton label="افزودن قسمت موجود به صفحه" variant="secondary" disabled={busy || !validId(voiceId)} onPress={() => perform(async () => {
            await api.addVoiceToPage(pageId, voiceId.trim());
            try { await refresh(); } catch { return 'قسمت افزوده شد. فهرست را تازه کنید.'; }
            return 'قسمت به صفحه اضافه شد.';
          })} /> : <>
            <Field label="عنوان جدید قسمت" value={newTitle} onChangeText={setNewTitle} maxLength={200} />
            <ActionButton label="ذخیرهٔ عنوان قسمت" variant="secondary" disabled={busy || !newTitle.trim()} onPress={() => perform(async () => {
              await api.updateVoiceTitle(voiceId.trim(), newTitle.trim());
              setVoices(prev => prev.map(v => v.id === voiceId.trim() ? { ...v, title: newTitle.trim() } : v));
              return 'عنوان قسمت ذخیره شد.';
            })} />
          </>}
        </Card>
        <SectionTitle title="کارت صوتی" />
        <Card style={s.card}>
          <ActionButton label="ثبت موج برای صفحه" variant="secondary" onPress={() => register('Page')} disabled={busy} />
          {voiceOnPage && <ActionButton label="ثبت موج برای قسمت انتخابی" variant="secondary" onPress={() => register('Voice')} disabled={busy} />}
          {waveforms.map(wave => <View key={wave.waveformId} style={s.wave}>
            <Text style={s.title}>{wave.targetType === 'Page' ? title : voices.find(v => v.id === wave.targetId)?.title || 'قسمت صوتی'}</Text>
            <WaveformCard waveform={wave} /><Text selectable style={s.id}>{wave.waveformId}</Text>
          </View>)}
          <Field label="شناسهٔ کارت برای ابطال" value={waveformId} onChangeText={value => { setConfirm(undefined); setWaveformId(value); }} editable={!busy} rightToLeft={false} maxLength={36} />
          <ActionButton label="ابطال کارت" variant="quiet" onPress={() => setConfirm('revoke')} disabled={busy || !validId(waveformId)} />
        </Card>
        <SectionTitle title="وضعیت صفحه" />
        <ActionButton label="انتشار صفحه" disabled={busy || !voices.length} onPress={() => perform(async () => { await api.publishPage(pageId); return 'صفحه منتشر شد.'; })} />
        <ActionButton label="بایگانی صفحه" variant="quiet" disabled={busy} onPress={() => setConfirm('archive')} />
      </> : null}
    </ScrollView>
    {(busy || message || error || confirm) ? <View style={s.feedback}>
      {confirm ? <>
        <Text style={s.hint}>{confirm === 'archive' ? 'پس از بایگانی، اسکن جدید این صفحه را باز نمی‌کند.' : 'بعد از ابطال، این کارت دیگر قابل اسکن نخواهد بود.'}</Text>
        <ActionButton label={confirm === 'archive' ? 'تأیید بایگانی صفحه' : 'تأیید ابطال کارت'} variant="destructive" onPress={() => destructive(confirm)} />
        <ActionButton label="انصراف" variant="quiet" onPress={() => setConfirm(undefined)} />
      </> : busy ? <InlineMessage message="در حال ذخیره یا دریافت اطلاعات…" /> : <Pressable accessibilityRole="button" accessibilityLabel="بستن پیام" onPress={() => { setMessage(''); setError(''); }}>{feedback}</Pressable>}
    </View> : null}
  </View>;
}
const s = StyleSheet.create({
  wrapper: { flex: 1 },
  page: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28, gap: 8 },
  card: { marginTop: 6, gap: 8, padding: 14 },
  text: { flex: 1, minHeight: 44 },
  title: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  hint: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, textAlign: 'right' },
  id: { color: theme.colors.link, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 23, textAlign: 'left', writingDirection: 'ltr' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderRadius: 22, backgroundColor: theme.colors.surface, padding: 12 },
  step: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft, borderRadius: 22 },
  dim: { opacity: 0.4 },
  wave: { gap: 8, marginVertical: 8 },
  feedback: { maxWidth: '100%', backgroundColor: theme.colors.surfaceSoft, padding: 12, borderRadius: 22, marginHorizontal: 16, gap: 6 },
});
