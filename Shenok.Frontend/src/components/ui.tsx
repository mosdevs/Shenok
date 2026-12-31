import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Animated,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type DimensionValue,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

// Shared AstryxDesign primitives keep Persian typography and interaction states
// consistent without changing the screens' data or action contracts.

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}><AppIcon name="waveform" size={26} color={theme.colors.onPrimary} /></View>
      <Text style={[styles.brandText, compact && styles.brandTextCompact]}>شنوک</Text>
    </View>
  );
}

export function PageArt({ cover, title, size = 78, radius, source }: {
  cover?: string | null; title?: string; size?: number; radius?: number; source?: import('react-native').ImageSourcePropType;
}) {
  const [failed, setFailed] = useState<string>();
  const style = { width: size, height: size, borderRadius: radius ?? Math.round(size * 0.23) };
  const seed = Array.from(title || 'شنوک').reduce((n, char) => n + char.charCodeAt(0), 0);
  const pairs = [['#4974A2', '#102C41'], ['#9A5868', '#422533'], ['#467D79', '#153431'], ['#946744', '#382132']] as const;
  const image = source ?? (cover && failed !== cover ? { uri: cover } : null);
  if (image) return <Image source={image} onError={() => setFailed(cover ?? '')} style={[styles.art, style]} />;
  return <LinearGradient colors={pairs[seed % pairs.length]} style={[styles.art, style]}>
    <AppIcon name="waveform" size={Math.round(size * 0.54)} />
  </LinearGradient>;
}

export function RoundAction({ icon, label, onPress, selected, disabled }: {
  icon: AppIconName; label: string; onPress: () => void; selected?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityLabel={label} accessibilityRole="button" disabled={disabled}
    accessibilityState={{ selected, disabled }} onPress={onPress}
    style={({ pressed }) => [styles.round, (pressed || disabled) && styles.pressed]}>
    <LinearGradient colors={['#30353A', '#1C1F22']} style={styles.roundFace}>
      <View style={icon === 'arrow-left' && { transform: [{ scaleX: -1 }] }}>
        <AppIcon name={icon} size={21} color={selected ? theme.colors.link : theme.colors.white} filled={selected && icon === 'heart'} />
      </View>
    </LinearGradient>
  </Pressable>;
}

export function Avatar({ initials, size = 40, color = theme.colors.secondary, textSize }: {
  initials: string; size?: number; color?: string; textSize?: number;
}) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[styles.avatarText, { fontSize: textSize }]}>{initials}</Text>
    </View>
  );
}

export function ActionButton({ label, onPress, variant = 'primary', disabled = false, loading = false, style }: {
  label: string; onPress: () => void; variant?: ButtonVariant; disabled?: boolean; loading?: boolean; style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      aria-busy={loading}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={variant === 'secondary' || variant === 'quiet' ? theme.colors.heading : theme.colors.onPrimary} style={styles.buttonLoader} />
        : <Text style={[styles.buttonText, (variant === 'secondary' || variant === 'quiet') && styles.buttonTextDark]}>{label}</Text>}
    </Pressable>
  );
}

export function IconButton({ label, onPress }: { label: string; onPress: () => void }) {
  if (label.startsWith('بازگشت')) return <RoundAction icon="arrow-left" label="بازگشت" onPress={onPress} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Text style={styles.iconText}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, autoCapitalize,
  multiline, style, rightToLeft = true, error = false, onFocus, onBlur, accessibilityLabel, search, ...props }: TextInputProps & {
  label: string; value: string; onChangeText: (value: string) => void; rightToLeft?: boolean; error?: boolean; search?: boolean;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.fieldWrap, error && styles.fieldWrapError]}>
      {search ? <View pointerEvents="none" style={styles.searchIcon}><AppIcon name="search" /></View> : <Text style={[styles.fieldLabel, error && styles.fieldLabelError]}>{label}</Text>}
      <TextInput
        {...props}
        accessibilityLabel={accessibilityLabel ?? label}
        aria-invalid={error || props['aria-invalid']}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'none'}
        multiline={multiline}
        textAlign={rightToLeft ? 'right' : 'left'}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[styles.input, focused && styles.inputFocused, error && styles.inputError, props.editable === false && styles.inputReadonly, multiline && styles.multiline, search && styles.search, style]}
      />
      {search && value ? <Pressable accessibilityRole="button" accessibilityLabel="پاک کردن جستجو" onPress={() => onChangeText('')} style={styles.clear}><AppIcon name="close" size={18} /></Pressable> : null}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? <Pressable accessibilityRole="button" accessibilityLabel={`${action}؛ ${title}`} style={styles.textAction} onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable> : null}
    </View>
  );
}

export function EmptyNotice({ title, detail, glyph }: { title: string; detail: string; glyph?: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyGlyph}>{glyph ? <Text style={{ color: theme.colors.link }}>{glyph}</Text> : <AppIcon name="waveform" color={theme.colors.link} size={32} />}</View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDetail}>{detail}</Text>
    </View>
  );
}

export function Card({ children, style, elevation = 'md' }: { children: React.ReactNode; style?: ViewStyle; elevation?: 'none' | 'sm' | 'md' | 'lg' }) {
  return <View style={[styles.card, styles[`elevation_${elevation}`], style]}>{children}</View>;
}

// One stat in the profile stats row: a large value with a label and optional subtitle.
export function StatTile({ label, value, subtitle }: { label: string; value: React.ReactNode; subtitle?: string }) {
  return (
    <Card style={styles.statTile} elevation="sm">
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {subtitle ? <Text style={styles.statSubtitle}>{subtitle}</Text> : null}
    </Card>
  );
}

export function InlineMessage({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <View accessibilityLiveRegion={error ? 'assertive' : 'polite'} style={[styles.inline, error && styles.inlineError]}>
      <Text style={[styles.inlineText, error && styles.inlineErrorText]}>{message}</Text>
    </View>
  );
}

// Shared page header used by every screen: back action or brand mark, title,
// optional subtitle, and optional trailing action.
export function ScreenHeader({ title, subtitle, onBack, action, onAction }: {
  title: string; subtitle?: string; onBack?: () => void; action?: string; onAction?: () => void;
}) {
  return (
    <View style={styles.screenHeader}>
      <View style={styles.screenHeaderSide}>
        {onBack ? <IconButton label="بازگشت" onPress={onBack} />
          : action ? <Pressable accessibilityRole="button" style={styles.textAction} onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable>
          : <BrandMark compact />}
      </View>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={styles.screenTitle}>{title}</Text>
        {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
      </View>
      {onBack && action ? <Pressable accessibilityRole="button" style={styles.textAction} onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable> : null}
    </View>
  );
}

// Animated values belong to Animated.View; a regular View treats them as
// ordinary style data and may freeze their internal tracking state.
export function Skeleton({ width, height, radius = theme.radius.sm, style }: {
  width: DimensionValue; height: DimensionValue; radius?: number; style?: ViewStyle;
}) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const shimmer = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true, isInteraction: false }),
      Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true, isInteraction: false }),
    ]));
    shimmer.start();
    return () => shimmer.stop();
  }, [opacity]);
  return <Animated.View style={[styles.skeleton, { width, height, borderRadius: radius, opacity }, style]} />;
}

export function SkeletonLine({ width = '60%', height = 11, style }: { width?: DimensionValue; height?: DimensionValue; style?: ViewStyle }) {
  return <Skeleton width={width} height={height} radius={6} style={style} />;
}

export function SkeletonCircle({ size = 48, style }: { size?: number; style?: ViewStyle }) {
  return <Skeleton width={size} height={size} radius={size / 2} style={style} />;
}

// Small pill-shaped label for chips, badges and status chips.
export function Badge({ children, color = theme.colors.accentTint, textColor = theme.colors.link, style }: {
  children: React.ReactNode; color?: string; textColor?: string; style?: ViewStyle;
}) {
  return (
    <View style={[styles.badge, { backgroundColor: color }, style]}>
      <Text style={[styles.badgeText, { color: textColor }]}>{children}</Text>
    </View>
  );
}

export function Divider({ color = theme.colors.line }: { color?: string }) {
  return <View style={[styles.divider, { backgroundColor: color }]} />;
}

// Loading / error / empty / content state machine for list screens.
export type AsyncStateProps = {
  loading?: boolean;
  error?: string;
  empty?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDetail?: string;
  errorTitle?: string;
  children?: React.ReactNode;
  retryLabel?: string;
};
export function AsyncState({ loading, error, empty, onRetry, emptyTitle = 'ندارد', emptyDetail,
  errorTitle = 'خطا', children, retryLabel = 'تلاش دوباره' }: AsyncStateProps) {
  if (error) {
    return (
      <View style={styles.stateBox}>
        <Text accessibilityRole="alert" style={styles.stateError}>{errorTitle}</Text>
        <Text style={styles.stateDetail}>{error}</Text>
        {onRetry ? <ActionButton label={retryLabel} variant="secondary" onPress={onRetry} style={styles.stateRetry} /> : null}
      </View>
    );
  }
  if (loading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={theme.colors.accent} />
        <Text style={styles.stateDetail}>در حال دریافت…</Text>
      </View>
    );
  }
  if (empty) {
    return (
      <EmptyNotice title={emptyTitle} detail={emptyDetail || 'محتوا در دسترس نیست.'} />
    );
  }
  return <View>{children}</View>;
}

// Base pressable row with AstryxDesign pressed feedback.
export function ListItem({ children, onPress, disabled, style, accessibilityLabel }: {
  children: React.ReactNode; onPress?: () => void; disabled?: boolean; style?: ViewStyle; accessibilityLabel?: string;
}) {
  if (!onPress) return <View style={[styles.listItem, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }} disabled={!!disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.listItem, disabled && styles.listItemDisabled, pressed && !disabled && styles.listItemPressed, style]}>
      {children}
    </Pressable>
  );
}

// Shared page scroll shell: safe-area aware, centered max width, page padding.
export function PageScroll({ children, style, contentStyle, refreshControl }: {
  children: React.ReactNode; style?: ViewStyle; contentStyle?: ViewStyle; refreshControl?: React.ReactElement;
}) {
  return (
    <ScrollView style={[styles.page, style]} contentContainerStyle={[styles.pagePad, contentStyle]}
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  );
}

export function pagePad(extra?: ViewStyle): StyleProp<ViewStyle> {
  return [styles.pagePad, extra];
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: { width: 38, height: 38, borderRadius: theme.radius.sm, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, ...theme.elevation.sm },
  roundFace: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.line },
  brandText: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 23 },
  brandTextCompact: { fontSize: 18 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.colors.onPrimary, fontFamily: theme.fontBold },
  art: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 52, paddingVertical: 12, paddingHorizontal: 18, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  button_primary: { backgroundColor: theme.colors.accent, ...theme.elevation.sm },
  button_secondary: { backgroundColor: theme.colors.surfaceRaised, ...theme.elevation.sm },
  button_quiet: { backgroundColor: theme.colors.surfaceSoft },
  button_destructive: { backgroundColor: theme.colors.error },
  buttonText: { color: theme.colors.onPrimary, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'center' },
  buttonTextDark: { color: theme.colors.heading },
  buttonLoader: { marginLeft: 6 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.78 },
  iconButton: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center' },
  iconText: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 14 },
  search: { paddingRight: 48, paddingLeft: 44, borderRadius: 30 },
  searchIcon: { position: 'absolute', zIndex: 1, right: 15, top: 15 },
  clear: { position: 'absolute', left: 4, top: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fieldWrap: { marginBottom: 18 },
  fieldWrapError: { marginBottom: 18 },
  fieldLabel: { color: theme.colors.inkSoft, fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, marginBottom: 7, textAlign: 'right' },
  fieldLabelError: { color: theme.colors.error },
  input: { minHeight: 52, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: theme.colors.surfaceSoft, boxShadow: 'inset 3px 4px 8px #00000042, inset -2px -2px 6px #626A7426', borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.ink, fontFamily: theme.fontRegular, fontSize: 16, lineHeight: 26 },
  inputFocused: { borderColor: theme.colors.accent },
  inputError: { borderColor: theme.colors.error },
  inputReadonly: { backgroundColor: theme.colors.surfaceSoft, color: theme.colors.muted },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  sectionRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 10 },
  sectionTitle: { fontFamily: theme.fontBold, fontSize: 17, lineHeight: 29, color: theme.colors.heading, textAlign: 'right', flexShrink: 1 },
  textAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  link: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, color: theme.colors.secondary },
  card: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 18 },
  statTile: { flexGrow: 1, minWidth: 0, flexBasis: 0, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 14, borderRadius: theme.radius.card },
  statLabel: { fontFamily: theme.fontRegular, fontSize: 12, color: theme.colors.muted, textAlign: 'right', marginBottom: 6 },
  statValue: { fontFamily: theme.fontBold, fontSize: 18, writingDirection: 'ltr', fontVariant: ['tabular-nums'], color: theme.colors.heading, textAlign: 'right' },
  statSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, color: theme.colors.muted, textAlign: 'right', marginTop: 6, lineHeight: 20 },
  elevation_none: {},
  elevation_sm: theme.elevation.sm,
  elevation_md: theme.elevation.md,
  elevation_lg: theme.elevation.lg,
  inline: { padding: 14, borderRadius: theme.radius.sm, backgroundColor: theme.colors.panel, borderRightWidth: 3, borderRightColor: theme.colors.secondary, marginVertical: 8 },
  inlineError: { backgroundColor: theme.colors.errorTint, borderRightColor: theme.colors.error },
  inlineText: { color: theme.colors.heading, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 24 },
  inlineErrorText: { color: theme.colors.error },
  screenHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 54, marginBottom: 18 },
  screenHeaderSide: { minWidth: 45, alignItems: 'flex-start' },
  screenTitle: { color: theme.colors.heading, fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, textAlign: 'right' },
  screenSubtitle: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, textAlign: 'right', marginTop: 4 },
  skeleton: { backgroundColor: theme.colors.surfaceRaised },
  badge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: theme.radius.pill },
  badgeText: { fontFamily: theme.fontBold, fontSize: 11, lineHeight: 20 },
  divider: { height: 1 },
  stateBox: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  stateError: { color: theme.colors.error, fontFamily: theme.fontBold, fontSize: 14, textAlign: 'center' },
  stateDetail: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 23 },
  stateRetry: { marginTop: 6 },
  listItem: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface, padding: 12, ...theme.elevation.sm },
  listItemDisabled: { opacity: 0.6 },
  listItemPressed: { opacity: 0.72 },
  page: { flex: 1, backgroundColor: 'transparent' },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 22, backgroundColor: theme.colors.panel, borderRadius: theme.radius.card, marginVertical: 10 },
  emptyGlyph: { marginBottom: 10, alignItems: 'center' },
  emptyTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 16, lineHeight: 28, textAlign: 'center' },
  emptyDetail: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 24, marginTop: 6 },
});

// Re-export the keyboard-avoiding scroll root used by auth-style flows.
export { KeyboardAvoidingView, ScrollView, TextInput, View, Text, Pressable, Image, ImageBackground, ActivityIndicator };
