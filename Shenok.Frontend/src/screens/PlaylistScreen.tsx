import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../components/AppIcon';
import { api, messageFor } from '../api/client';
import type { PlaylistDetail } from '../api/types';
import { ActionButton, AsyncState, Card, EmptyNotice, Field, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { persianNumber } from '../content/format';
import { theme } from '../theme';

type PlaylistScreenProps = {
  playlistId: string;
  titles?: Readonly<Record<string, string>>;
  onBack: () => void;
  onPlay: (voiceId: string, title: string) => void;
};

export function PlaylistScreen({ playlistId, titles = {}, onBack, onPlay }: PlaylistScreenProps) {
  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [updating, setUpdating] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const requestId = useRef(0);
  const mutationPending = useRef(false);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true); setError('');
    try {
      const item = await api.getPlaylist(playlistId);
      if (currentRequest === requestId.current) { setPlaylist(item); setNewName(item.name); }
    } catch (e) { if (currentRequest === requestId.current) setError(messageFor(e)); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [playlistId]);
  useEffect(() => {
    setPlaylist(null); setDraft(null); setActionError(''); setNotice(''); setDeleteConfirm(false);
    void load();
    return () => { requestId.current++; };
  }, [load]);

  const rename = useCallback(async () => {
    if (!newName.trim() || newName.trim() === playlist?.name || mutationPending.current) return;
    mutationPending.current = true; setSaving(true); setActionError(''); setNotice('');
    const request = requestId.current;
    try {
      const item = await api.renamePlaylist(playlistId, newName.trim());
      if (request === requestId.current) { setPlaylist(item); setNewName(item.name); setNotice('نام فهرست تغییر کرد.'); }
    } catch (e) { if (request === requestId.current) setActionError(messageFor(e)); }
    finally { mutationPending.current = false; setSaving(false); }
  }, [newName, playlistId, playlist?.name]);

  const rows = draft ?? playlist?.voices ?? [];
  const changed = !!draft && (draft.length !== playlist?.voices.length || draft.some((id, index) => id !== playlist?.voices[index]));
  function move(index: number, delta: -1 | 1) {
    if (!draft || updating || !draft[index + delta]) return;
    const next = [...draft];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setDraft(next);
  }
  async function saveVoices() {
    if (!playlist || !draft || !changed || mutationPending.current) return;
    mutationPending.current = true; setUpdating(true); setActionError('');
    const request = requestId.current;
    try {
      await api.replacePlaylistVoices(playlistId, draft);
      if (request === requestId.current) { setPlaylist({ ...playlist, voices: draft }); setDraft(null); setNotice('قسمت‌های فهرست به‌روز شدند.'); }
    } catch (e) { if (request === requestId.current) setActionError(messageFor(e)); }
    finally { mutationPending.current = false; setUpdating(false); }
  }

  const remove = useCallback(async () => {
    if (mutationPending.current) return;
    mutationPending.current = true; setDeleting(true); setActionError(''); setNotice('');
    const request = requestId.current;
    try { await api.deletePlaylist(playlistId); if (request === requestId.current) { setDeleteConfirm(false); onBack(); } }
    catch (e) { if (request === requestId.current) { setDeleteConfirm(false); setActionError(messageFor(e)); } }
    finally { mutationPending.current = false; setDeleting(false); }
  }, [playlistId, onBack]);

  return <><ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} keyboardShouldPersistTaps="handled">
    <ScreenHeader title="فهرست شخصی" onBack={onBack} />
    <AsyncState loading={loading} error={error} onRetry={() => void load()} errorTitle="فهرست دریافت نشد">
    {playlist ? <>
      <View style={styles.playlistHero}>
        <LinearGradient pointerEvents="none" colors={['#425B4B', '#24392C', '#121212']} style={styles.heroGradient} />
        <View style={styles.playlistArt}><AppIcon name="library" color={theme.colors.white} size={62} /></View>
        <Text style={styles.heroEyebrow}>شنیدنی‌های انتخابی شما</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>{playlist.name}</Text>
        <View style={styles.heroBadge}><Text style={styles.heroCount}>{persianNumber(playlist.voices.length)} قسمت</Text></View>
      </View>
      <Card style={styles.manageCard} elevation="none">
        <Field label="نام فهرست" value={newName} onChangeText={setNewName} editable={!saving && !deleting && !draft} maxLength={200} />
        {actionError ? <InlineMessage message={actionError} error /> : null}
        {notice ? <InlineMessage message={notice} /> : null}
        <View style={styles.inlineActions}><ActionButton label="تغییر نام" onPress={rename} loading={saving} disabled={!!draft || deleting || !newName.trim() || newName.trim() === playlist.name} style={styles.action} /><ActionButton label="حذف فهرست" variant="quiet" onPress={() => setDeleteConfirm(true)} disabled={!!draft || saving || deleting} style={styles.action} /></View>
      </Card>
      <SectionTitle title={'قسمت‌ها · ' + persianNumber(rows.length)}
        action={playlist.voices.length && !draft && !saving && !deleting ? 'ویرایش قسمت‌ها' : undefined}
        onAction={() => { setDraft([...playlist.voices]); setNotice(''); setActionError(''); }} />
      {draft && <>
        <Text style={styles.rowMeta}>با پیکان‌ها ترتیب را تغییر دهید. حذف قسمت از این فهرست فقط پس از ذخیره انجام می‌شود.</Text>
        <View style={[styles.inlineActions, styles.editBar]}>
          <ActionButton label="ذخیره تغییرات" onPress={saveVoices} loading={updating} disabled={!changed} style={styles.action} />
          <ActionButton label="انصراف" variant="secondary" onPress={() => { setDraft(null); setActionError(''); }} disabled={updating} style={styles.action} />
        </View>
      </>}
      {!rows.length && !draft ? <EmptyNotice title="فهرست خالی است" detail="در صفحهٔ هر صدا، قسمت‌های دلخواه را به فهرست اضافه کنید." /> : rows.map((voiceId, index) => {
        const title = titles[voiceId] || 'قسمت ' + persianNumber(playlist.voices.indexOf(voiceId) + 1);
        if (draft) return <View key={voiceId} style={[styles.listRow, styles.editRow]}>
          <Text numberOfLines={2} style={[styles.rowTitle, styles.rowText]}>{title}</Text>
          {([-1, 1] as const).map(delta => {
            const disabled = updating || !rows[index + delta];
            return <Pressable key={delta} accessibilityRole="button" accessibilityLabel={'انتقال ' + title + (delta > 0 ? ' به پایین' : ' به بالا')}
              onPress={() => move(index, delta)} disabled={disabled} style={[styles.step, disabled && styles.dim]}>
              <Text style={styles.stepText}>{delta === 1 ? '↓' : '↑'}</Text>
            </Pressable>;
          })}
          <Pressable accessibilityRole="button" accessibilityLabel={'حذف ' + title + ' از فهرست'} disabled={updating}
            onPress={() => setDraft(draft.filter((_, i) => i !== index))} style={styles.step}><Text style={styles.removeLabel}>حذف</Text></Pressable>
        </View>;
        return <Pressable key={voiceId} accessibilityRole="button" accessibilityLabel={'پخش ' + title} onPress={() => onPlay(voiceId, title)} style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}>
          <PageArt title={title} size={54} /><View style={styles.rowText}><Text style={styles.rowTitle}>{title}</Text></View><Text style={styles.playInline}>پخش</Text>
        </Pressable>;
      })}
    </> : null}
    </AsyncState>
  </ScrollView>
    <Modal transparent visible={deleteConfirm} animationType="fade" onRequestClose={() => { if (!deleting) setDeleteConfirm(false); }}>
      <View style={styles.dialogBackdrop}>
        <Card style={styles.dialog} elevation="lg">
          <Text accessibilityRole="header" style={styles.dialogTitle}>حذف فهرست؟</Text>
          <Text style={styles.dialogDetail}>فهرست «{playlist?.name}» حذف می‌شود. این کار برگشت‌پذیر نیست.</Text>
          <ActionButton label="حذف فهرست" variant="destructive" onPress={remove} loading={deleting} />
          <ActionButton label="انصراف" variant="quiet" disabled={deleting} onPress={() => setDeleteConfirm(false)} />
        </Card>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  playlistHero: { backgroundColor: 'transparent', borderRadius: 0, paddingVertical: 24, paddingHorizontal: 16, marginTop: 4, marginBottom: 18, overflow: 'hidden' },
  heroGradient: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  playlistArt: { width: 150, height: 150, borderRadius: 6, backgroundColor: '#244D39', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  heroEyebrow: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 23, textAlign: 'right' },
  heroTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 25, lineHeight: 42, textAlign: 'right', marginTop: 6 },
  heroBadge: { alignSelf: 'flex-end', backgroundColor: theme.colors.accentTint, borderRadius: theme.radius.pill, paddingHorizontal: 13, paddingVertical: 5, marginTop: 16 },
  heroCount: { color: theme.colors.link, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 23 },
  manageCard: { borderColor: theme.colors.line },
  inlineActions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9, alignItems: 'center', width: '100%' },
  action: { flex: 1, minWidth: 100 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: 'transparent', borderBottomWidth: 1, borderColor: theme.colors.line, borderRadius: 0, paddingVertical: 14, marginBottom: 0 },
  editBar: { marginVertical: 14 },
  editRow: { padding: 8, gap: 6 },
  step: { minHeight: 44, minWidth: 44, backgroundColor: theme.colors.surfaceSoft, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: theme.colors.link, fontSize: 20, fontFamily: theme.fontBold },
  removeLabel: { color: theme.colors.error, fontSize: 12, fontFamily: theme.fontBold },
  dim: { opacity: 0.35 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 4, lineHeight: 22 },
  playInline: { color: theme.colors.link, fontFamily: theme.fontBold, fontSize: 13, lineHeight: 24, paddingHorizontal: 7 },
  pressed: { opacity: theme.motion.pressOpacity },
  dialogBackdrop: { flex: 1, justifyContent: 'center', backgroundColor: theme.colors.overlayBackdrop, padding: 24 },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 12 },
  dialogTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 21, lineHeight: 35, textAlign: 'right' },
  dialogDetail: { color: theme.colors.inkSoft, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 27, textAlign: 'right', marginBottom: 8 },
});
