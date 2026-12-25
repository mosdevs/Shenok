import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { UserProfile } from '../api/types';
import { ActionButton, Avatar, Card, EmptyNotice, Field, InlineMessage, ScreenHeader, SectionTitle } from '../components/ui';
import { theme } from '../theme';

type ProfileScreenProps = {
  profile: UserProfile | null;
  onUpdated: (profile: UserProfile) => void;
  onSettings: () => void;
  onCreator: () => void;
};

export function ProfileScreen({ profile, onUpdated, onSettings, onCreator }: ProfileScreenProps) {
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(profile?.username || '');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [loading, setLoading] = useState(false);
  const canCreate = profile?.roles?.some((role) => role === 'ContentCreator' || role === 'Admin') || false;

  useEffect(() => {
    api.me().then((user) => { onUpdated(user); setUsername(user.username); setDisplayName(user.displayName); setBio(user.bio || ''); }).catch(() => undefined);
  }, []);

  const saveProfile = useCallback(async () => {
    setLoading(true);
    try {
      const updated = await api.updateMe({ username: username.trim(), displayName: displayName.trim(), bio });
      onUpdated(updated); setEditing(false);
    } catch (e) { Alert.alert('ذخیره نشد', messageFor(e)); }
    finally { setLoading(false); }
  }, [username, displayName, bio, onUpdated]);

  const initials = (profile?.displayName || 'ش').slice(0, 1);
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="پروفایل کاربری" action="تنظیمات" onAction={onSettings} />
    <Card style={styles.profileCard}>
      <Avatar initials={initials} size={84} color={theme.colors.teal} textSize={34} />
      <Text style={styles.profileName}>{profile?.displayName || 'شنونده شنوک'}</Text>
      <Text style={styles.profileHandle}>@{profile?.username || '—'}</Text>
      <Text style={styles.profileBio}>{profile?.bio || 'به دنیای روایت‌های شنیدنی خوش آمدید.'}</Text>
      <ActionButton label={editing ? 'بستن ویرایش' : 'ویرایش پروفایل'} variant="secondary" onPress={() => setEditing(!editing)} style={{ marginTop: 12 }} />
    </Card>
    {editing ? <Card style={{ marginTop: 14 }}>
      <Field label="نام کاربری" value={username} onChangeText={setUsername} />
      <Field label="نام نمایشی" value={displayName} onChangeText={setDisplayName} />
      <Field label="درباره من" value={bio} onChangeText={setBio} multiline />
      <ActionButton label={loading ? 'در حال ذخیره…' : 'ذخیره تغییرات'} onPress={saveProfile} disabled={loading} />
    </Card> : null}
    <SectionTitle title="ادامه شنیدن" />
    <EmptyNotice title="تاریخچه شنیدن در دسترس نیست" detail="صفحهٔ API پیشرفت هر قسمت را نشان می‌دهد، اما فهرست سراسری ادامه شنیدن هنوز ارائه نشده است." />
    {canCreate ? <Card style={{ marginTop: 12 }}><Text style={styles.rowTitle}>ابزار سازنده</Text><Text style={styles.rowMeta}>ایجاد صفحه و بارگذاری صوت</Text><ActionButton label="ورود به استودیو سازنده" variant="secondary" onPress={onCreator} style={{ marginTop: 12 }} /></Card> : null}
    <InlineMessage message="آمار ساعت شنیدن، نشان‌ها و هدف هفتگی در طرح Stitch هستند اما API مربوط به آن‌ها وجود ندارد." />
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  profileCard: { alignItems: 'center', paddingVertical: 24 },
  profileName: { color: theme.colors.ink, fontSize: 22, fontWeight: '800', marginTop: 13 },
  profileHandle: { color: theme.colors.teal, fontSize: 13, marginTop: 4 },
  profileBio: { color: theme.colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 21, marginTop: 9 },
  rowTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontSize: 13, textAlign: 'right', lineHeight: 21 },
});
