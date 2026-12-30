import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import type { UserBadge, UserListeningStats, UserProfile, WeeklyListeningGoal } from '../api/types';
import { ActionButton, AsyncState, Avatar, Badge, Card, EmptyNotice, Field, InlineMessage, ListItem, ScreenHeader, SectionTitle, StatTile } from '../components/ui';
import { persianNumber } from '../content/editorial';
import { theme } from '../theme';

type ProfileScreenProps = {
  profile: UserProfile | null;
  onUpdated: (profile: UserProfile) => void;
  onSettings: () => void;
  onCreator: () => void;
};

// Badge ids are stable API identifiers; server names are not localized.
function badgeCopy(badge: UserBadge) {
  const target = persianNumber(badge.target);
  const labels: Record<string, { name: string; description: string }> = {
    first_play: { name: 'اولین شنیدن', description: 'اولین صدای خود را پخش کنید.' },
    weekly_listener: { name: 'شنوندهٔ هفته', description: 'این هفته دست‌کم یک بار به صدایی گوش دهید.' },
    dedicated_listener: { name: 'شنوندهٔ پیگیر', description: `در مجموع ${persianNumber(Math.floor(badge.target / 60))} دقیقه گوش دهید.` },
    completionist: { name: 'تا آخر شنیدن', description: `${target} صدا را تا پایان بشنوید.` },
    super_fan: { name: 'هوادار پرشور', description: `${target} صفحه را دنبال کنید.` },
  };
  return labels[badge.badgeId] ?? {
    name: /[\u0600-\u06ff]/.test(badge.name) ? badge.name : 'نشان شنیدن',
    description: /[\u0600-\u06ff]/.test(badge.description) ? badge.description : 'با ادامهٔ شنیدن، پیشرفت این نشان را کامل کنید.',
  };
}

function profileDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'نامشخص';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tehran',
  }).format(date);
}

export function ProfileScreen({ profile, onUpdated, onSettings, onCreator }: ProfileScreenProps) {
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(profile?.username || '');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [stats, setStats] = useState<UserListeningStats | null>(null);
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [goal, setGoal] = useState<WeeklyListeningGoal | null>(null);
  const canCreate = profile?.roles?.some((role) => role === 'ContentCreator' || role === 'Admin') || false;

  useEffect(() => {
    setUsername(profile?.username || '');
    setDisplayName(profile?.displayName || '');
    setBio(profile?.bio || '');
  }, [profile]);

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
    setSaveError('');
    setSaving(true);
    try {
      const updated = await api.updateMe({ username: username.trim(), displayName: displayName.trim(), bio });
      onUpdated(updated); setEditing(false);
    } catch (e) { setSaveError(messageFor(e)); }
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
      <Avatar initials={initials} size={84} color={theme.colors.coralDeep} textSize={34} />
      <Text style={styles.profileName}>{profile?.displayName || 'شنونده شنوک'}</Text>
      <Text style={styles.profileHandle}>@{profile?.username || '—'}</Text>
      <Text style={styles.profileBio}>{profile?.bio || 'به دنیای روایت‌های شنیدنی خوش آمدید.'}</Text>
      <ActionButton label={editing ? 'بستن ویرایش' : 'ویرایش پروفایل'} variant="secondary" onPress={() => { setSaveError(''); setEditing(!editing); }} style={{ marginTop: 12 }} />
    </Card>
    {editing ? <Card style={{ marginTop: 14 }}>
      <Field label="نام کاربری" value={username} onChangeText={setUsername} />
      <Field label="نام نمایشی" value={displayName} onChangeText={setDisplayName} />
      <Field label="درباره من" value={bio} onChangeText={setBio} multiline />
      {saveError ? <InlineMessage message={saveError} error /> : null}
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
        {stats.lastPlayedAt ? <Text style={styles.lastPlayed}>آخرین شنیدن: {profileDate(stats.lastPlayedAt)}</Text> : null}
      </> : null}
      <SectionTitle title="نشان‌ها" />
      {badges.length ? badges.map((badge) => {
        const copy = badgeCopy(badge);
        const percentage = badge.target > 0 ? Math.min(100, Math.max(0, Math.round((badge.progress / badge.target) * 100))) : 0;
        return <ListItem key={badge.badgeId} style={styles.badgeRow} accessibilityLabel={copy.name}>
          <Badge color={badge.isEarned ? theme.colors.teal : theme.colors.coralTint}
            textColor={badge.isEarned ? theme.colors.onTeal : theme.colors.coralDeep}>
            {badge.isEarned ? 'دریافت شده' : `${persianNumber(percentage)}٪`}
          </Badge>
          <View style={styles.badgeTexts}>
            <Text style={styles.badgeName}>{copy.name}</Text>
            <Text style={styles.badgeDescription}>{copy.description}</Text>
            <Text style={styles.badgeProgress}>{persianNumber(badge.progress)} از {persianNumber(badge.target)}</Text>
          </View>
        </ListItem>;
      }) : <EmptyNotice title="نشان‌هایی هنوز ثبت نشده" detail="با شنیدن بیشتر و دنبال کردن صفحات، نشان‌ها را به دست خواهید آورد." />}
      <SectionTitle title="هدف شنیدن هفتگی" />
      {goal ? <Card style={styles.goalCard}>
        <Text style={styles.goalTitle}>هفتهٔ {profileDate(goal.weekStart)}</Text>
        <Text style={styles.goalProgress}>{persianNumber(goal.listenedSeconds)} از {persianNumber(goal.targetSeconds)} ثانیه</Text>
        {goal.isMet ? <Badge color={theme.colors.teal} textColor={theme.colors.onTeal} style={styles.goalBadge}>هدف این هفته تکمیل شد</Badge>
          : <Text style={styles.goalRemaining}>باقی‌مانده: {persianNumber(Math.max(0, goal.targetSeconds - goal.listenedSeconds))} ثانیه تا پایان هفته</Text>}
      </Card> : null}
      {canCreate ? <Card style={{ marginTop: 12 }}><Text style={styles.rowTitle}>ابزار سازنده</Text><Text style={styles.rowMeta}>ایجاد صفحه و بارگذاری صوت</Text><ActionButton label="ورود به استودیو سازنده" variant="secondary" onPress={onCreator} style={{ marginTop: 12 }} /></Card> : null}
    </AsyncState>
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  profileCard: { alignItems: 'center', paddingVertical: 26, backgroundColor: theme.colors.tealDeep, borderColor: theme.colors.tealDeep },
  profileName: { color: theme.colors.onTeal, fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, textAlign: 'center', marginTop: 13 },
  profileHandle: { color: theme.colors.tealTint, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, writingDirection: 'ltr', marginTop: 4 },
  profileBio: { color: theme.colors.onTeal, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 23, marginTop: 9 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 23 },
  statRow: { flexDirection: 'row-reverse', gap: 10, flexWrap: 'wrap', marginTop: 18 },
  lastPlayed: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', marginTop: 10 },
  badgeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: 10, borderRightWidth: 3, borderRightColor: theme.colors.teal },
  badgeTexts: { flex: 1, minWidth: 0 },
  badgeName: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 14, lineHeight: 25, textAlign: 'right' },
  badgeDescription: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', lineHeight: 22, marginTop: 3 },
  badgeProgress: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22, textAlign: 'right', marginTop: 4 },
  goalCard: { marginTop: 14, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
  goalTitle: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  goalProgress: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 16, lineHeight: 28, textAlign: 'right', marginTop: 6 },
  goalBadge: { alignSelf: 'flex-start', marginTop: 8 },
  goalRemaining: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', marginTop: 6, lineHeight: 23 },
});
