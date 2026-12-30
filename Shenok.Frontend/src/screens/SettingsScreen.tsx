import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import { ActionButton, Card, Field, InlineMessage, SectionTitle, ScreenHeader } from '../components/ui';
import { theme } from '../theme';

type SettingsScreenProps = {
  onBack: () => void;
  onSignOut: () => void;
};

export function SettingsScreen({ onBack, onSignOut }: SettingsScreenProps) {
  const [notifications, setNotifications] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = useCallback(async () => {
    setBusy(true);
    try {
      await api.changePassword({ currentPassword: currentPassword || null, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('انجام شد', 'رمز عبور تغییر کرد.');
    } catch (e) { Alert.alert('تغییر رمز انجام نشد', messageFor(e)); }
    finally { setBusy(false); }
  }, [currentPassword, newPassword]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* clear local session even if the network is unavailable */ }
    onSignOut();
  }, [onSignOut]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="تنظیمات" onBack={onBack} />
    <Card style={styles.settingRow}>
      <View style={styles.rowText}><Text style={styles.rowTitle}>اعلان‌ها</Text><Text style={styles.rowMeta}>ذخیره‌سازی اعلان‌ها در سرور وجود ندارد</Text></View>
      <Switch value={notifications} onValueChange={setNotifications} accessibilityLabel="فعال‌سازی اعلان‌ها" trackColor={{ false: theme.colors.line, true: theme.colors.teal }} thumbColor={theme.colors.white} />
    </Card>
    <InlineMessage message="ارسال اعلان در این نسخه فعال نیست." />
    <SectionTitle title="تغییر رمز عبور" />
    <Card>
      <Field label="رمز فعلی" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
      <Field label="رمز جدید" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
      <ActionButton label={busy ? 'در حال ذخیره…' : 'ذخیره رمز جدید'} onPress={changePassword} disabled={busy || !newPassword} />
    </Card>
    <ActionButton label="خروج از حساب کاربری" variant="secondary" onPress={logout} style={{ marginTop: 18 }} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  settingRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal, gap: 12 },
  rowText: { flex: 1 },
  rowTitle: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'right' },
  rowMeta: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 23 },
});
