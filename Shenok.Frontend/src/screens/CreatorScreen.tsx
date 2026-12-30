import React, { useCallback, useState } from 'react';
import { Alert, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api, messageFor } from '../api/client';
import type { PageVoice } from '../api/types';
import { ActionButton, Card, Field, InlineMessage, SectionTitle, ScreenHeader } from '../components/ui';
import { theme } from '../theme';

type CreatorScreenProps = {
  onBack: () => void;
};

export function CreatorScreen({ onBack }: CreatorScreenProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pageId, setPageId] = useState('');
  const [voiceTitle, setVoiceTitle] = useState('');
  const [file, setFile] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [waveformId, setWaveformId] = useState('');
  const [voices, setVoices] = useState<PageVoice[]>([]);
  const [existingVoiceId, setExistingVoiceId] = useState('');
  const [existingVoiceTitle, setExistingVoiceTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const create = useCallback(async () => {
    setBusy(true); setMessage('');
    try {
      const response = await api.createPage({ title: title.trim(), description });
      const data = response as { pageId?: string; id?: string; name?: string };
      const id = data.pageId || data.id || data.name?.split('/').pop();
      if (!id) throw new Error('شناسه صفحه از پاسخ سرور دریافت نشد.');
      setPageId(id); setMessage('پیش‌نویس ساخته شد. فایل صوتی را اضافه کنید.');
      api.getPage(id).then((page) => setVoices(page.voices)).catch(() => undefined);
    } catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [title, description]);

  const pickVoice = useCallback(async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
      if (!picked.canceled && picked.assets[0]) {
        const asset = picked.assets[0];
        if (asset.size !== undefined && asset.size > 100 * 1024 * 1024) {
          setFile(null); setMessage('حجم فایل صوتی باید حداکثر ۱۰۰ مگابایت باشد.'); return;
        }
        setFile({ uri: asset.uri, name: asset.name || 'audio.mp3', type: asset.mimeType || 'audio/mpeg' });
      }
    } catch (e) { setMessage(messageFor(e)); }
  }, []);

  const upload = useCallback(async () => {
    if (!pageId || !file) return;
    setBusy(true); setMessage('');
    try {
      await api.uploadVoice(pageId, voiceTitle.trim() || file.name, file);
      setMessage('بارگذاری ثبت شد؛ فایل هنوز در حال بسته‌بندی است. وضعیت آماده‌سازی در API فعلی قابل بازیابی نیست.');
    } catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId, file, voiceTitle]);

  const doPublish = useCallback(async () => {
    setBusy(true);
    try { await api.publishPage(pageId); setMessage('درخواست انتشار انجام شد.'); }
    catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId]);

  const updateMetadata = useCallback(async () => {
    if (!pageId) return;
    setBusy(true);
    try { await api.updatePage(pageId, { title: title.trim(), description }); setMessage('مشخصات صفحه به‌روز شد.'); }
    catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId, title, description]);

  const addExistingVoice = useCallback(async () => {
    if (!pageId || !existingVoiceId.trim()) return;
    setBusy(true);
    try {
      await api.addVoiceToPage(pageId, existingVoiceId.trim());
      setVoices((await api.getPage(pageId)).voices);
      setExistingVoiceId(''); setMessage('قسمت به صفحه اضافه شد.');
    } catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId, existingVoiceId]);

  const renameExistingVoice = useCallback(async () => {
    if (!existingVoiceId.trim() || !existingVoiceTitle.trim()) return;
    setBusy(true);
    try {
      await api.updateVoiceTitle(existingVoiceId.trim(), existingVoiceTitle.trim());
      if (pageId) setVoices((await api.getPage(pageId)).voices);
      setMessage('عنوان قسمت به‌روز شد.');
    } catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [existingVoiceId, existingVoiceTitle, pageId]);

  const saveOrder = useCallback(async () => {
    if (!pageId) return;
    setBusy(true);
    try { await api.reorderPageVoices(pageId, voices.map((voice) => voice.id)); setMessage('ترتیب قسمت‌ها ذخیره شد.'); }
    catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId, voices]);

  const moveVoice = useCallback((index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= voices.length) return;
    setVoices((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, [voices]);

  const archive = useCallback(async () => {
    if (!pageId) return;
    setBusy(true);
    try { await api.archivePage(pageId); setMessage('صفحه بایگانی شد.'); }
    catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId]);

  const registerWaveform = useCallback(async () => {
    setBusy(true);
    try {
      const result = await api.registerWaveform({ targetType: 'Page', targetId: pageId });
      const data = result as { waveformId?: string; id?: string; name?: string };
      const id = data.waveformId || data.id || data.name?.split('/').pop();
      setWaveformId(id || '');
      setMessage(id ? `موج صوتی ثبت شد: ${id}` : 'موج صوتی ثبت شد؛ پاسخ سرور را برای کد چاپ بررسی کنید.');
    } catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [pageId]);

  const revokeWaveform = useCallback(async () => {
    setBusy(true);
    try { await api.revokeWaveform(waveformId); setMessage('موج صوتی باطل شد.'); setWaveformId(''); }
    catch (e) { setMessage(messageFor(e)); }
    finally { setBusy(false); }
  }, [waveformId]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="استودیو سازنده" onBack={onBack} />
    <InlineMessage message="API فهرست پیش‌نویس‌ها و وضعیت بسته‌بندی را ندارد؛ این صفحه فقط صفحه‌ای را که همین‌جا می‌سازید نگه می‌دارد." />
    <Card>
      <SectionTitle title="ساخت صفحه" />
      <Field label="عنوان" value={title} onChangeText={setTitle} />
      <Field label="توضیحات" value={description} onChangeText={setDescription} multiline />
      <ActionButton label={busy ? 'در حال ذخیره…' : 'ایجاد پیش‌نویس'} onPress={create} disabled={busy || !title.trim()} />
      {pageId ? <Text style={styles.idText}>شناسه صفحه: {pageId}</Text> : null}
    </Card>
    {pageId ? <Card style={{ marginTop: 14 }}>
      <SectionTitle title="مدیریت صفحه" />
      <ActionButton label="ذخیره مشخصات صفحه" variant="secondary" onPress={updateMetadata} disabled={busy} />
      <SectionTitle title={`ترتیب قسمت‌ها · ${voices.length}`} />
      {voices.map((voice, index) => <View key={voice.id} style={styles.creatorVoiceRow}>
        <View style={styles.rowText}><Text style={styles.rowTitle}>{voice.title}</Text><Text style={styles.rowMeta}>{voice.id.slice(0, 8)} · {formatTime(voice.duration || 0)}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`جابجایی ${voice.title} به پایین`} style={styles.reorderButton} onPress={() => moveVoice(index, 1)}><Text style={styles.link}>↓</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`جابجایی ${voice.title} به بالا`} style={styles.reorderButton} onPress={() => moveVoice(index, -1)}><Text style={styles.link}>↑</Text></Pressable>
      </View>)}
      {voices.length ? <ActionButton label="ذخیره ترتیب قسمت‌ها" variant="secondary" onPress={saveOrder} disabled={busy} style={{ marginBottom: 12 }} /> : null}
      <Field label="شناسه قسمت موجود" value={existingVoiceId} onChangeText={setExistingVoiceId} placeholder="GUID" rightToLeft={false} />
      <ActionButton label="افزودن قسمت موجود به صفحه" variant="secondary" onPress={addExistingVoice} disabled={busy || !existingVoiceId.trim()} />
      <Field label="عنوان جدید برای قسمت" value={existingVoiceTitle} onChangeText={setExistingVoiceTitle} placeholder="عنوان قسمت" />
      <ActionButton label="به‌روزرسانی عنوان قسمت" variant="secondary" onPress={renameExistingVoice} disabled={busy || !existingVoiceId.trim() || !existingVoiceTitle.trim()} />
      <SectionTitle title="بارگذاری قسمت" />
      <Field label="عنوان قسمت" value={voiceTitle} onChangeText={setVoiceTitle} />
      <ActionButton label={file ? file.name : 'انتخاب فایل صوتی'} variant="secondary" onPress={pickVoice} />
      <ActionButton label="بارگذاری فایل" onPress={upload} disabled={busy || !file} style={{ marginTop: 10 }} />
      <ActionButton label="ثبت موج صوتی برای صفحه" variant="secondary" onPress={registerWaveform} disabled={busy} style={{ marginTop: 10 }} />
      {waveformId ? <ActionButton label="باطل‌کردن موج صوتی" variant="secondary" onPress={revokeWaveform} disabled={busy} style={{ marginTop: 8 }} /> : null}
      <ActionButton label="انتشار صفحه" onPress={doPublish} disabled={busy} style={{ marginTop: 10 }} />
      <ActionButton label="بایگانی صفحه" variant="secondary" onPress={archive} disabled={busy} style={{ marginTop: 9 }} />
    </Card> : null}
    {message ? <InlineMessage message={message} error={message.includes('خطا') || message.includes('دریافت نشد')} /> : null}
  </ScrollView>;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰:۰۰';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = `${total % 60}`.padStart(2, '0');
  return `${mins}:${secs}`;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  creatorVoiceRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  rowText: { flex: 1, minWidth: 0 },
  reorderButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.tealTint, borderRadius: theme.radius.sm },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontFamily: theme.fontBold, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', lineHeight: 18 },
  link: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 17, textAlign: 'center' },
  idText: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 11, textAlign: 'right', marginTop: 10 },
});
