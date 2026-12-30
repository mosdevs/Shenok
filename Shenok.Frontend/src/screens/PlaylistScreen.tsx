import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PlaylistDetail } from '../api/types';
import { ActionButton, AsyncState, Card, EmptyNotice, Field, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { persianNumber } from '../content/editorial';
import { theme } from '../theme';

type PlaylistScreenProps = {
  playlistId: string;
  onBack: () => void;
  onPlay: (voiceId: string, title: string) => void;
};

export function PlaylistScreen({ playlistId, onBack, onPlay }: PlaylistScreenProps) {
  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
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
    setPlaylist(null); setActionError(''); setNotice(''); setDeleteConfirm(false);
    void load();
    return () => { requestId.current++; };
  }, [load]);

  const rename = useCallback(async () => {
    if (!newName.trim() || newName.trim() === playlist?.name || mutationPending.current) return;
    mutationPending.current = true; setSaving(true); setActionError(''); setNotice('');
    try {
      const item = await api.renamePlaylist(playlistId, newName.trim());
      setPlaylist(item); setNewName(item.name); setNotice('نام فهرست تغییر کرد.');
    } catch (e) { setActionError(messageFor(e)); }
    finally { mutationPending.current = false; setSaving(false); }
  }, [newName, playlistId, playlist?.name]);

  const remove = useCallback(async () => {
    if (mutationPending.current) return;
    mutationPending.current = true; setDeleting(true); setActionError(''); setNotice('');
    try { await api.deletePlaylist(playlistId); setDeleteConfirm(false); onBack(); }
    catch (e) { setDeleteConfirm(false); setActionError(messageFor(e)); }
    finally { mutationPending.current = false; setDeleting(false); }
  }, [playlistId, onBack]);

  return <><ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad} keyboardShouldPersistTaps="handled">
    <ScreenHeader title="فهرست شخصی" onBack={onBack} />
    <AsyncState loading={loading} error={error} onRetry={() => void load()} errorTitle="فهرست دریافت نشد">
    {playlist ? <>
      <View style={styles.playlistHero}>
        <Text style={styles.heroEyebrow}>شنیدنی‌های انتخابی شما</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>{playlist.name}</Text>
        <View style={styles.heroBadge}><Text style={styles.heroCount}>{persianNumber(playlist.voices.length)} قسمت</Text></View>
      </View>
      <Card style={styles.manageCard} elevation="none">
        <Field label="نام فهرست" value={newName} onChangeText={setNewName} editable={!saving && !deleting} maxLength={200} />
        {actionError ? <InlineMessage message={actionError} error /> : null}
        {notice ? <InlineMessage message={notice} /> : null}
        <View style={styles.inlineActions}><ActionButton label="تغییر نام" onPress={rename} loading={saving} disabled={deleting || !newName.trim() || newName.trim() === playlist.name} style={styles.action} /><ActionButton label="حذف فهرست" variant="quiet" onPress={() => setDeleteConfirm(true)} disabled={saving || deleting} style={styles.action} /></View>
      </Card>
      <SectionTitle title={`قسمت‌ها · ${persianNumber(playlist.voices.length)}`} />
      {!playlist.voices.length ? <EmptyNotice title="فهرست خالی است" detail="از صفحه پادکست، قسمت‌ها را با دکمه افزودن به فهرست اضافه کنید." /> : playlist.voices.map((voiceId, index) => {
        const title = `قسمت ${persianNumber(index + 1)}`;
        return <Pressable key={voiceId} accessibilityRole="button" accessibilityLabel={`پخش ${title}`} onPress={() => onPlay(voiceId, title)} style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}><PageArt title={title} size={56} /><View style={styles.rowText}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.rowMeta}>برای پخش لمس کنید</Text></View><Text style={styles.playInline}>پخش</Text></Pressable>;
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
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  playlistHero: { backgroundColor: theme.colors.tealDeep, borderRadius: theme.radius.panel, padding: 22, marginTop: 4, marginBottom: 18 },
  heroEyebrow: { color: theme.colors.tealTint, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 23, textAlign: 'right' },
  heroTitle: { color: theme.colors.onTeal, fontFamily: theme.fontBold, fontSize: 25, lineHeight: 42, textAlign: 'right', marginTop: 6 },
  heroBadge: { alignSelf: 'flex-end', backgroundColor: theme.colors.coralTint, borderRadius: theme.radius.pill, paddingHorizontal: 13, paddingVertical: 5, marginTop: 16 },
  heroCount: { color: theme.colors.coralDeep, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 23 },
  manageCard: { borderColor: theme.colors.line },
  inlineActions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9, alignItems: 'center', width: '100%' },
  action: { flex: 1, minWidth: 100 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.card, padding: 12, marginBottom: 10 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', marginTop: 4, lineHeight: 22 },
  playInline: { color: theme.colors.coralDeep, fontFamily: theme.fontBold, fontSize: 13, lineHeight: 24, paddingHorizontal: 7 },
  pressed: { opacity: theme.motion.pressOpacity },
  dialogBackdrop: { flex: 1, justifyContent: 'center', backgroundColor: theme.colors.overlayBackdrop, padding: 24 },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 12 },
  dialogTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 21, lineHeight: 35, textAlign: 'right' },
  dialogDetail: { color: theme.colors.inkSoft, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 27, textAlign: 'right', marginBottom: 8 },
});
