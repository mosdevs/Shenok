import React, { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const [loggingOut, setLoggingOut] = useState(false);
  const pending = useRef(false);

  const changePassword = useCallback(async () => {
    if (pending.current) return;
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setFeedback('رمز جدید باید حداقل ۸ کاراکتر و شامل حرف بزرگ، حرف کوچک و عدد باشد.'); return;
    }
    pending.current = true;
    setBusy(true); setFeedback('');
    try {
      await api.changePassword({ currentPassword: currentPassword || null, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('رمز عبور تغییر کرد.');
    } catch (e) { setFeedback(messageFor(e)); }
    finally { pending.current = false; setBusy(false); }
  }, [currentPassword, newPassword]);

  const logout = useCallback(async () => {
    if (pending.current) return;
    pending.current = true; setLoggingOut(true);
    try { await api.logout(); } catch { /* clear local session even if the network is unavailable */ }
    finally { pending.current = false; setLoggingOut(false); }
  }, []);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="تنظیمات" onBack={onBack} />
    <SectionTitle title="زبان و نمایش" />
    <View style={styles.settingRow}><Text style={styles.settingLabel}>زبان برنامه</Text><Text style={styles.settingValue}>فارسی</Text></View>
    <View style={styles.settingRow}><Text style={styles.settingLabel}>ظاهر برنامه</Text><Text style={styles.settingValue}>تیره</Text></View>
    <SectionTitle title="تغییر رمز عبور" />
    <Card>
      <Field label="رمز فعلی" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry editable={!busy && !loggingOut} />
      <Field label="رمز جدید" value={newPassword} onChangeText={setNewPassword} secureTextEntry editable={!busy && !loggingOut} />
      <Text style={styles.passwordHint}>حداقل ۸ کاراکتر، یک حرف بزرگ، یک حرف کوچک و یک عدد</Text>
      {feedback ? <InlineMessage message={feedback} error={feedback !== 'رمز عبور تغییر کرد.'} /> : null}
      <ActionButton label={busy ? 'در حال ذخیره…' : 'ذخیره رمز جدید'} onPress={changePassword} disabled={busy || !newPassword} />
    </Card>
    <ActionButton label="خروج از حساب کاربری" variant="secondary" onPress={logout} loading={loggingOut} disabled={busy} style={{ marginTop: 24 }} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  settingRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', minHeight: 58, borderBottomWidth: 1, borderColor: theme.colors.line },
  settingLabel: { color: theme.colors.ink, fontFamily: theme.fontRegular, fontSize: 14, lineHeight: 24 },
  settingValue: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 24 },
  passwordHint: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 23, textAlign: 'right', marginBottom: 16 },
});
