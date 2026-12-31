import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { api, messageFor } from '../api/client';
import { ActionButton, Card, Field, InlineMessage, SectionTitle, ScreenHeader } from '../components/ui';
import { theme } from '../theme';

type SettingsScreenProps = {
  onBack: () => void;
};

export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const [feedback, setFeedback] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = useCallback(async () => {
    setBusy(true); setFeedback('');
    try {
      await api.changePassword({ currentPassword: currentPassword || null, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('رمز عبور تغییر کرد.');
    } catch (e) { setFeedback(messageFor(e)); }
    finally { setBusy(false); }
  }, [currentPassword, newPassword]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* clear local session even if the network is unavailable */ }
  }, []);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="تنظیمات" onBack={onBack} />
    <SectionTitle title="تغییر رمز عبور" />
    <Card>
      <Field label="رمز فعلی" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
      <Field label="رمز جدید" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
      {feedback ? <InlineMessage message={feedback} error={feedback !== 'رمز عبور تغییر کرد.'} /> : null}
      <ActionButton label={busy ? 'در حال ذخیره…' : 'ذخیره رمز جدید'} onPress={changePassword} disabled={busy || !newPassword} />
    </Card>
    <ActionButton label="خروج از حساب کاربری" variant="secondary" onPress={logout} style={{ marginTop: 18 }} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: 'transparent' },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
});
