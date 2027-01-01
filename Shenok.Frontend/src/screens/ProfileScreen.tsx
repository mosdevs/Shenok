import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { api, messageFor } from '../api/client';
import type { UserBadge, UserListeningStats, UserProfile, WeeklyListeningGoal } from '../api/types';
import { ActionButton, AsyncState, Avatar, Badge, Card, EmptyNotice, Field, InlineMessage, ListItem, ScreenHeader, SectionTitle, StatTile } from '../components/ui';
import { persianNumber, validWebUrl } from '../content/format';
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
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(profile?.username || '');
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [stats, setStats] = useState<UserListeningStats | null>(null);
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [goal, setGoal] = useState<WeeklyListeningGoal | null>(null);
  const loadGeneration = useRef(0);
  const savePending = useRef(false);
  const canCreate = profile?.roles?.some((role) => role === 'ContentCreator' || role === 'Admin') || false;

  useEffect(() => {
    setUsername(profile?.username || '');
    setDisplayName(profile?.displayName || '');
    setAvatarUrl(profile?.avatarUrl || '');
    setBio(profile?.bio || '');
  }, [profile]);

  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    setLoading(true); setError('');
    try {
      const [listening, userBadges, weekly] = await Promise.all([
        api.listeningStats(), api.badges(), api.weeklyGoal(),
      ]);
      if (generation === loadGeneration.current) { setStats(listening); setBadges(userBadges); setGoal(weekly); }
    } catch (e) { if (generation === loadGeneration.current) setError(messageFor(e)); }
    finally { if (generation === loadGeneration.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { loadGeneration.current++; }; }, [load]);

  const saveProfile = useCallback(async () => {
    if (savePending.current) return;
    setSaveError('');
    if (!/^[a-z0-9_]{3,30}$/i.test(username.trim())) { setSaveError('نام کاربری باید ۳ تا ۳۰ حرف انگلیسی، عدد یا زیرخط باشد.'); return; }
    if (!displayName.trim()) { setSaveError('نام نمایشی را وارد کنید.'); return; }
    if (avatarUrl.trim() && !validWebUrl(avatarUrl.trim())) { setSaveError('نشانی کامل تصویر را وارد کنید.'); return; }
    savePending.current = true; setSaving(true);
    try {
      const updated = await api.updateMe({ username: username.trim(), displayName: displayName.trim(), avatarUrl: avatarUrl.trim() || null, bio: bio.trim() });
      onUpdated(updated); setEditing(false);
    } catch (e) { setSaveError(messageFor(e)); }
    finally { savePending.current = false; setSaving(false); }
  }, [username, displayName, bio, onUpdated, avatarUrl]);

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
      <LinearGradient pointerEvents="none" colors={['#3D5748', '#202D26', '#121212']} style={styles.profileGradient} />
      {profile?.avatarUrl && failedAvatar !== profile.avatarUrl ? <Image source={{ uri: profile.avatarUrl }} style={styles.photo} onError={() => setFailedAvatar(profile.avatarUrl ?? '')} /> : <Avatar initials={initials} size={72} color={theme.colors.accent} textSize={30} />}
      <Text style={styles.profileName}>{profile?.displayName || 'شنونده شنوک'}</Text>
      <Text style={styles.profileHandle}>@{profile?.username || '—'}</Text>
      <Text style={styles.profileBio}>{profile?.bio || 'به دنیای روایت‌های شنیدنی خوش آمدید.'}</Text>
      <ActionButton label={editing ? 'بستن ویرایش' : 'ویرایش پروفایل'} variant="secondary" onPress={() => { setSaveError(''); setEditing(!editing); }} style={{ marginTop: 12 }} />
    </Card>
    {editing ? <Card style={{ marginTop: 14 }}>
      <Field label="نام کاربری" value={username} onChangeText={setUsername} maxLength={30} rightToLeft={false} />
      <Field label="نام نمایشی" value={displayName} onChangeText={setDisplayName} maxLength={50} />
      <Field label="نشانی تصویر پروفایل" value={avatarUrl} onChangeText={setAvatarUrl} rightToLeft={false} keyboardType="url" maxLength={2048} />
      <Field label="درباره من" value={bio} onChangeText={setBio} maxLength={500} multiline />
      {saveError ? <InlineMessage message={saveError} error /> : null}
      <ActionButton label={saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'} onPress={saveProfile} disabled={saving} />
    </Card> : null}
    <AsyncState loading={loading} error={error} empty={false} onRetry={() => void load()}>
      <SectionTitle title="آمار شنیدن" />
      {stats ? <>
        <View style={styles.statRow}>
          <StatTile label="دفعات پخش" value={persianNumber(stats.totalPlays)} />
          <StatTile label="زمان شنیدن" value={formatTime(stats.totalListeningSeconds)} />
          <StatTile label="کامل شنیده" value={persianNumber(stats.completedVoices)} />
        </View>
        {stats.lastPlayedAt ? <Text style={styles.lastPlayed}>آخرین شنیدن: {profileDate(stats.lastPlayedAt)}</Text> : null}
      </> : null}
      <SectionTitle title="نشان‌ها" />
      {badges.length ? badges.map((badge) => {
        const copy = badgeCopy(badge);
        const percentage = badge.target > 0 ? Math.min(100, Math.max(0, Math.round((badge.progress / badge.target) * 100))) : 0;
        return <ListItem key={badge.badgeId} style={styles.badgeRow} accessibilityLabel={copy.name}>
          <Badge color={badge.isEarned ? theme.colors.secondary : theme.colors.accentTint}
            textColor={badge.isEarned ? theme.colors.onTeal : theme.colors.link}>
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
        {goal.isMet ? <Badge color={theme.colors.secondary} textColor={theme.colors.onTeal} style={styles.goalBadge}>هدف این هفته تکمیل شد</Badge>
          : <Text style={styles.goalRemaining}>باقی‌مانده: {persianNumber(Math.max(0, goal.targetSeconds - goal.listenedSeconds))} ثانیه تا پایان هفته</Text>}
      </Card> : null}
      {canCreate ? <Card style={{ marginTop: 12 }}><Text style={styles.rowTitle}>ابزار سازنده</Text><Text style={styles.rowMeta}>ایجاد صفحه و بارگذاری صوت</Text><ActionButton label="ورود به استودیو سازنده" variant="secondary" onPress={onCreator} style={{ marginTop: 12 }} /></Card> : null}
    </AsyncState>
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  photo: { width: 72, height: 72, borderRadius: 36 },
  profileCard: { alignItems: 'center', paddingVertical: 28, backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, overflow: 'hidden' },
  profileGradient: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  profileName: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, textAlign: 'center', marginTop: 13 },
  profileHandle: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, writingDirection: 'ltr', marginTop: 4 },
  profileBio: { color: theme.colors.ink, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 23, marginTop: 9 },
  rowTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 23 },
  statRow: { flexDirection: 'row-reverse', gap: 10, marginTop: 0 },
  lastPlayed: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', marginTop: 10 },
  badgeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginBottom: 0, paddingVertical: 16, paddingHorizontal: 0, borderRadius: 0, backgroundColor: 'transparent', borderBottomWidth: 1, borderColor: theme.colors.line },
  badgeTexts: { flex: 1, minWidth: 0 },
  badgeName: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 14, lineHeight: 25, textAlign: 'right' },
  badgeDescription: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, textAlign: 'right', lineHeight: 22, marginTop: 3 },
  badgeProgress: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 12, lineHeight: 22, textAlign: 'right', marginTop: 4 },
  goalCard: { marginTop: 14, backgroundColor: theme.colors.surface },
  goalTitle: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  goalProgress: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 16, lineHeight: 28, textAlign: 'right', marginTop: 6 },
  goalBadge: { alignSelf: 'flex-start', marginTop: 8 },
  goalRemaining: { color: theme.colors.heading, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', marginTop: 6, lineHeight: 23 },
});
