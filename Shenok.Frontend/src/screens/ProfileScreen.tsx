import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { UserBadge, UserListeningStats, UserProfile, WeeklyListeningGoal } from '../api/types';
import { ActionButton, AsyncState, Avatar, Badge, Card, EmptyNotice, Field, ListItem, ScreenHeader, SectionTitle, StatTile } from '../components/ui';
import { persianNumber } from '../content/editorial';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<UserListeningStats | null>(null);
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [goal, setGoal] = useState<WeeklyListeningGoal | null>(null);
  const canCreate = profile?.roles?.some((role) => role === 'ContentCreator' || role === 'Admin') || false;

  useEffect(() => {
    api.me().then((user) => { onUpdated(user); setUsername(user.username); setDisplayName(user.displayName); setBio(user.bio || ''); }).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [listening, userBadges, weekly] = await Promise.all([
        api.listeningStats(), api.badges(), api.weeklyGoal(),
      ]);
      setStats(listening); setBadges(userBadges); setGoal(weekly);
    } catch (e) { setError(messageFor(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const saveProfile = useCallback(async () => {
    setSaving(true);
    try {
      const updated = await api.updateMe({ username: username.trim(), displayName: displayName.trim(), bio });
      onUpdated(updated); setEditing(false);
    } catch (e) { Alert.alert('ذخیره نشد', messageFor(e)); }
    finally { setSaving(false); }
  }, [username, displayName, bio, onUpdated]);

  const initials = (profile?.displayName || 'ش').slice(0, 1);
  const formatTime = (seconds: number) => {
    const total = Math.max(0, Math.floor(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const value = h
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
    return persianNumber(value);
  };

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
      <ActionButton label={saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'} onPress={saveProfile} disabled={saving} />
    </Card> : null}
    <AsyncState loading={loading} error={error} empty={false} onRetry={() => void load()}>
      <SectionTitle title="آمار شنیدن" />
      {stats ? <>
        <View style={styles.statRow}>
          <StatTile label="پخش‌های ثبت‌شده" value={persianNumber(stats.totalPlays)} />
          <StatTile label="زمان شنیدنی" value={formatTime(stats.totalListeningSeconds)} subtitle="از آغاز حساب کاربری" />
          <StatTile label="تکمیل‌شده‌ها" value={persianNumber(stats.completedVoices)} subtitle="قسمت‌ها و صفحات به پایان رسیده" />
        </View>
        {stats.lastPlayedAt ? <Text style={styles.lastPlayed}>آخرین شنیدن: {persianNumber(stats.lastPlayedAt.slice(0, 10))}</Text> : null}
      </> : null}
      <SectionTitle title="نشان‌ها" />
      {badges.length ? badges.map((badge) => (
        <ListItem key={badge.badgeId} style={styles.badgeRow} accessibilityLabel={badge.name}>
          <Badge color={badge.isEarned ? theme.colors.teal : theme.colors.coralTint}
            textColor={badge.isEarned ? theme.colors.tealDeep : theme.colors.coralDeep}>
            {badge.isEarned ? 'دریافت شده' : `${Math.round((badge.progress / badge.target) * 100)}٪`}
          </Badge>
          <View style={styles.badgeTexts}>
            <Text style={styles.badgeName}>{badge.name}</Text>
            <Text style={styles.badgeDescription}>{badge.description}</Text>
            <Text style={styles.badgeProgress}>{persianNumber(badge.progress)} از {persianNumber(badge.target)}</Text>
          </View>
        </ListItem>
      )) : <EmptyNotice title="نشان‌هایی هنوز ثبت نشده" detail="با شنیدن بیشتر و دنبال کردن صفحات، نشان‌ها را به دست خواهید آورد." />}
      <SectionTitle title="هدف شنیدن هفتگی" />
      {goal ? <Card style={styles.goalCard}>
        <Text style={styles.goalTitle}>هفته {persianNumber(goal.weekStart.slice(0, 10))}</Text>
        <Text style={styles.goalProgress}>{persianNumber(goal.listenedSeconds)} از {persianNumber(goal.targetSeconds)} ثانیه</Text>
        {goal.isMet ? <Badge color={theme.colors.teal} textColor={theme.colors.tealDeep} style={styles.goalBadge}>هدف این هفته تکمیل شد</Badge>
          : <Text style={styles.goalRemaining}>باقی‌مانده: {persianNumber(goal.targetSeconds - goal.listenedSeconds)} ثانیه تا پایان هفته</Text>}
      </Card> : null}
      {canCreate ? <Card style={{ marginTop: 12 }}><Text style={styles.rowTitle}>ابزار سازنده</Text><Text style={styles.rowMeta}>ایجاد صفحه و بارگذاری صوت</Text><ActionButton label="ورود به استودیو سازنده" variant="secondary" onPress={onCreator} style={{ marginTop: 12 }} /></Card> : null}
    </AsyncState>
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
  statRow: { flexDirection: 'row-reverse', gap: 10, flexWrap: 'wrap', marginTop: 18 },
  lastPlayed: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 10 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  badgeTexts: { flex: 1, minWidth: 0 },
  badgeName: { color: theme.colors.ink, fontSize: 14, fontWeight: '800', textAlign: 'right' },
  badgeDescription: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', lineHeight: 20, marginTop: 3 },
  badgeProgress: { color: theme.colors.tealDeep, fontSize: 12, fontWeight: '700', textAlign: 'right', marginTop: 4 },
  goalCard: { marginTop: 14 },
  goalTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  goalProgress: { color: theme.colors.ink, fontSize: 16, fontWeight: '800', textAlign: 'right', marginTop: 6 },
  goalBadge: { alignSelf: 'flex-start', marginTop: 8 },
  goalRemaining: { color: theme.colors.muted, fontSize: 13, textAlign: 'right', marginTop: 6, lineHeight: 20 },
});
