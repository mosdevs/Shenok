import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { PlaylistDetail } from '../api/types';
import { ActionButton, Card, EmptyNotice, Field, InlineMessage, PageArt, ScreenHeader, SectionTitle } from '../components/ui';
import { VoiceRow } from '../components/home/ListRows';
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

  const load = useCallback(() => {
    api.getPlaylist(playlistId).then((item) => { setPlaylist(item); setNewName(item.name); }).catch((e) => setError(messageFor(e)));
  }, [playlistId]);
  useEffect(() => { load(); }, [playlistId, load]);

  const rename = useCallback(async () => {
    if (!newName.trim()) return;
    try { setPlaylist(await api.renamePlaylist(playlistId, newName.trim())); }
    catch (e) { setError(messageFor(e)); }
  }, [newName, playlistId]);

  const remove = useCallback(() => {
    Alert.alert('حذف فهرست', 'این کار برگشت‌پذیر نیست.', [
      { text: 'انصراف', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => api.deletePlaylist(playlistId).then(onBack).catch((e) => setError(messageFor(e))) },
    ]);
  }, [playlistId, onBack]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="فهرست شخصی" onBack={onBack} />
    {error ? <InlineMessage message={error} error /> : null}
    {playlist ? <>
      <Field label="نام فهرست" value={newName} onChangeText={setNewName} />
      <View style={styles.inlineActions}><ActionButton label="تغییر نام" onPress={rename} style={{ flex: 1 }} /><ActionButton label="حذف" variant="secondary" onPress={remove} style={{ flex: 1 }} /></View>
      <SectionTitle title={`قسمت‌ها · ${playlist.voices.length}`} />
      {!playlist.voices.length ? <EmptyNotice title="فهرست خالی است" detail="از صفحه پادکست، قسمت‌ها را با دکمه افزودن به فهرست اضافه کنید." /> : playlist.voices.map((voice) => <Pressable key={voice.id} onPress={() => onPlay(voice.id, voice.title)} style={styles.listRow}><PageArt title={voice.title} size={56} /><View style={styles.rowText}><Text style={styles.rowTitle}>{voice.title}</Text><Text style={styles.rowMeta}>برای پخش لمس کنید</Text></View><Text style={styles.playInline}>▶</Text></Pressable>)}
    </> : <ActivityIndicator color={theme.colors.coral} />}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  inlineActions: { flexDirection: 'row-reverse', gap: 9, alignItems: 'center', width: '100%', marginTop: 15 },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderRadius: 18, padding: 12, marginBottom: 9 },
  rowText: { flex: 1 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 5, lineHeight: 18 },
  playInline: { color: theme.colors.coral, fontSize: 17, fontWeight: '800', paddingHorizontal: 5 },
});
