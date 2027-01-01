import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import { ActionButton, BrandMark, Card, Field, InlineMessage } from '../components/ui';
import { theme } from '../theme';
import type { AuthTokens, RegisterBody } from '../api/types';

type AuthMode = 'login' | 'register' | 'otp';
type OtpPurpose = 'register' | 'login';
type OtpContact = { email: string | null; phoneNumber: string | null };

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (tokens: AuthTokens) => void | Promise<void> }) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifierType, setIdentifierType] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [code, setCode] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>('login');
  const [otpContact, setOtpContact] = useState<OtpContact>({ email: null, phoneNumber: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const identifier = identifierType === 'email' ? email.trim() : normalizeDigits(phone.trim());

  const emailOnlyPasswordRequired = useMemo(() => Boolean(email.trim()) && !phone.trim(), [email, phone]);

  async function acceptTokens(tokens: AuthTokens) {
    await onAuthenticated(tokens);
  }

  async function submitLogin() {
    if (pending.current) return;
    pending.current = true;
    setError('');
    setBusy(true);
    try {
      const tokens = await api.login({
        email: identifierType === 'email' ? identifier : null,
        phoneNumber: identifierType === 'phone' ? identifier : null,
        password,
      });
      await acceptTokens(tokens);
    } catch (e) { setError(messageFor(e)); } finally { pending.current = false; setBusy(false); }
  }

  async function submitRegister() {
    if (pending.current) return;
    pending.current = true;
    setError('');
    setBusy(true);
    try {
      if (!/^[a-z0-9_]{3,30}$/i.test(username.trim())) throw new Error('نام کاربری را با ۳ تا ۳۰ حرف انگلیسی، عدد یا زیرخط وارد کنید.');
      if (!displayName.trim()) throw new Error('نام نمایشی را وارد کنید.');
      if (!email.trim() && !phone.trim()) throw new Error('ایمیل یا شمارهٔ موبایل را وارد کنید.');
      if (emailOnlyPasswordRequired && !password) throw new Error('برای ثبت‌نام با ایمیل رمز عبور لازم است.');
      const body: RegisterBody = {
        username: username.trim(), displayName: displayName.trim(),
        email: email.trim() || null, phoneNumber: normalizeDigits(phone.trim()) || null,
        password: password || null,
      };
      await api.register(body);
      // Registration sends the code to the phone when both contacts exist.
      setOtpContact(body.phoneNumber
        ? { email: null, phoneNumber: body.phoneNumber }
        : { email: body.email || null, phoneNumber: null });
      setOtpPurpose('register');
      setMode('otp');
      setError('کد تایید برای روش ارتباطی ثبت‌شده ارسال شد.');
    } catch (e) { setError(messageFor(e)); } finally { pending.current = false; setBusy(false); }
  }

  async function requestLoginCode() {
    if (pending.current) return;
    pending.current = true;
    setError('');
    setBusy(true);
    try {
      const contact = {
        email: identifierType === 'email' ? identifier : null,
        phoneNumber: identifierType === 'phone' ? identifier : null,
      };
      await api.requestOtp({
        ...contact,
        purpose: 'login',
      });
      setOtpContact(contact);
      setOtpPurpose('login');
      setMode('otp');
      setError('کد یک‌بارمصرف ارسال شد.');
    } catch (e) { setError(messageFor(e)); } finally { pending.current = false; setBusy(false); }
  }

  async function confirmCode() {
    if (pending.current) return;
    pending.current = true;
    setError('');
    setBusy(true);
    try {
      const tokens = await api.confirmOtp({
        ...otpContact,
        code: normalizeDigits(code.trim()),
        purpose: otpPurpose,
      });
      await acceptTokens(tokens);
    } catch (e) { setError(messageFor(e)); } finally { pending.current = false; setBusy(false); }
  }

  function changeMode(next: AuthMode) {
    if (pending.current) return;
    setError(''); setMode(next); setCode('');
  }

  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}><BrandMark /><Text accessibilityRole="header" style={styles.title}>{mode === 'register' ? 'به دنیای شنوک بپیوندید' : mode === 'otp' ? 'تایید هویت' : 'به شنوک خوش آمدید'}</Text><Text style={styles.subtitle}>کارت صوتی را اسکن کنید یا شنیدنی دلخواهتان را پیدا کنید.</Text></View>
      <Card style={styles.form}>
        {mode === 'register' ? <>
          <Field label="نام کاربری" value={username} onChangeText={setUsername} maxLength={30} rightToLeft={false} placeholder="نام کاربری" autoCapitalize="none" />
          <Field label="نام نمایشی" value={displayName} onChangeText={setDisplayName} maxLength={50} placeholder="نامی که دیگران می‌بینند" />
          <Field label="ایمیل" value={email} onChangeText={setEmail} placeholder="name@example.com" keyboardType="email-address" rightToLeft={false} autoCapitalize="none" />
          <Field label="شماره موبایل" value={phone} onChangeText={setPhone} maxLength={20} placeholder="09…" keyboardType="phone-pad" rightToLeft={false} />
          <Field label={`رمز عبور${emailOnlyPasswordRequired ? ' · الزامی' : ' · اختیاری برای موبایل'}`} value={password} onChangeText={setPassword} placeholder="حداقل ۸ کاراکتر" secureTextEntry />
          <Text style={styles.hint}>رمز باید شامل حرف بزرگ، حرف کوچک و عدد باشد. برای ثبت‌نام حداقل ایمیل یا موبایل را وارد کنید.</Text>
          <ActionButton label={busy ? 'در حال ثبت‌نام…' : 'ایجاد حساب کاربری'} onPress={submitRegister} disabled={busy} />
          <Pressable accessibilityRole="button" accessibilityLabel="حساب دارید؟ ورود" onPress={() => changeMode('login')} style={({ pressed }) => [styles.switchAction, pressed && styles.togglePressed]}><Text style={styles.switchText}>حساب دارید؟ <Text style={styles.link}>ورود</Text></Text></Pressable>
        </> : mode === 'otp' ? <>
          <Text style={styles.formTitle}>کد تایید ۶ رقمی را وارد کنید</Text>
          <Text style={styles.hint}>کد برای {otpContact.phoneNumber || otpContact.email || 'روش ارتباطی ثبت‌شده'} ارسال شده است.</Text>
          <Field label="کد تایید" value={code} onChangeText={setCode} placeholder="------" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" rightToLeft={false} />
          <ActionButton label={busy ? 'در حال بررسی…' : 'تایید و ادامه'} onPress={confirmCode} disabled={busy || code.trim().length !== 6} />
          <Pressable accessibilityRole="button" accessibilityLabel="بازگشت" onPress={() => changeMode(otpPurpose === 'register' ? 'register' : 'login')} style={({ pressed }) => [styles.switchAction, pressed && styles.togglePressed]}><Text style={styles.switchText}>بازگشت</Text></Pressable>
        </> : <>
          <View style={styles.toggleRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="موبایل" aria-pressed={identifierType === 'phone'} accessibilityState={{ selected: identifierType === 'phone' }} onPress={() => { setIdentifierType('phone'); setError(''); }} style={({ pressed }) => [styles.toggleButton, identifierType === 'phone' && styles.toggleButtonActive, pressed && styles.togglePressed]}>
              <Text style={[styles.toggle, identifierType === 'phone' && styles.toggleActive]}>موبایل</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="ایمیل" aria-pressed={identifierType === 'email'} accessibilityState={{ selected: identifierType === 'email' }} onPress={() => { setIdentifierType('email'); setError(''); }} style={({ pressed }) => [styles.toggleButton, identifierType === 'email' && styles.toggleButtonActive, pressed && styles.togglePressed]}>
              <Text style={[styles.toggle, identifierType === 'email' && styles.toggleActive]}>ایمیل</Text>
            </Pressable>
          </View>
          <Field label={identifierType === 'email' ? 'ایمیل' : 'شماره موبایل'} value={identifierType === 'email' ? email : phone} onChangeText={identifierType === 'email' ? setEmail : setPhone} placeholder={identifierType === 'email' ? 'name@example.com' : '09…'} keyboardType={identifierType === 'email' ? 'email-address' : 'phone-pad'} rightToLeft={false} autoCapitalize="none" autoCorrect={false} />
          <Field label="رمز عبور" value={password} onChangeText={setPassword} placeholder="رمز عبور" secureTextEntry />
          <ActionButton label={busy ? 'در حال ورود…' : 'ورود به حساب'} onPress={submitLogin} disabled={busy || !identifier || !password} />
          <View style={styles.divider}><View style={styles.rule} /><Text style={styles.dividerLabel}>یا</Text><View style={styles.rule} /></View>
          <ActionButton label="ورود با کد یک‌بارمصرف" variant="secondary" onPress={requestLoginCode} disabled={busy || !identifier} />
          <Pressable accessibilityRole="button" accessibilityLabel="حساب ندارید؟ ثبت‌نام کنید" onPress={() => changeMode('register')} style={({ pressed }) => [styles.switchAction, pressed && styles.togglePressed]}><Text style={styles.switchText}>حساب ندارید؟ <Text style={styles.link}>ثبت‌نام کنید</Text></Text></Pressable>
        </>}
        {error ? <InlineMessage message={error} error={!error.includes('ارسال') && !error.includes('ثبت‌شده')} /> : null}
      </Card>
      <Text style={styles.legal}>شنوک؛ جایی برای کشف و شنیدن روایت‌ها</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  content: { flexGrow: 1, paddingHorizontal: theme.spacing.page, paddingVertical: 22, justifyContent: 'center' },
  header: { width: '100%', maxWidth: 460, alignSelf: 'center', alignItems: 'center', marginBottom: 22, paddingHorizontal: 8 },
  title: { fontFamily: theme.fontBold, color: theme.colors.heading, fontSize: 25, lineHeight: 40, textAlign: 'center', marginTop: 14 },
  subtitle: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 24 },
  form: { width: '100%', maxWidth: 460, alignSelf: 'center', paddingVertical: 20, paddingHorizontal: 8, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent' },
  formTitle: { fontFamily: theme.fontBold, color: theme.colors.ink, fontSize: 17, lineHeight: 28, textAlign: 'right', marginBottom: 8 },
  hint: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, lineHeight: 22, textAlign: 'right', marginBottom: 16 },
  toggleRow: { flexDirection: 'row-reverse', borderRadius: 26, padding: 4, marginBottom: 20, gap: 8 },
  toggleButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: 'transparent' },
  toggleButtonActive: { backgroundColor: theme.colors.surfaceSoft, borderColor: theme.colors.inkSoft },
  toggle: { fontFamily: theme.fontBold, textAlign: 'center', paddingVertical: 8, color: theme.colors.muted, fontSize: 14, lineHeight: 24 },
  toggleActive: { color: theme.colors.link },
  togglePressed: { opacity: 0.8 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 },
  dividerLabel: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 12, lineHeight: 20 },
  rule: { flex: 1, height: 1, backgroundColor: theme.colors.surfaceRaised },
  switchAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 12, borderRadius: 24 },
  switchText: { fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 24 },
  link: { fontFamily: theme.fontBold, color: theme.colors.link },
  legal: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, lineHeight: 20, textAlign: 'center', marginTop: 20 },
});
