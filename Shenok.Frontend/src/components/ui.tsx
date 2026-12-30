import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type DimensionValue,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { theme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

// Shared AstryxDesign primitives keep Persian typography and interaction states
// consistent without changing the screens' data or action contracts.

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandIcon}><Text style={styles.brandWave}>≈</Text></View>
      <Text style={[styles.brandText, compact && styles.brandTextCompact]}>شنوک</Text>
    </View>
  );
}

export function PageArt({ cover, title, size = 78 }: { cover?: string | null; title?: string; size?: number }) {
  const style = { width: size, height: size, borderRadius: size > 100 ? 24 : 18 };
  if (cover) {
    return <ImageBackground source={{ uri: cover }} imageStyle={{ borderRadius: style.borderRadius }} style={[styles.art, style]}>
      <View style={styles.artOverlay}><Text style={styles.artGlyph}>♫</Text></View>
    </ImageBackground>;
  }
  const seed = (title || 'شنوک').length % 3;
  const color = [theme.colors.teal, theme.colors.coralDeep, theme.colors.tealDeep][seed];
  return <View style={[styles.art, style, { backgroundColor: color }]}><Text style={styles.artGlyph}>≈</Text><Text numberOfLines={2} style={styles.artLabel}>{title || 'شنوک'}</Text></View>;
}

export function Avatar({ initials, size = 40, color = theme.colors.teal, textSize }: {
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
      {loading ? <ActivityIndicator size="small" color={variant === 'secondary' || variant === 'quiet' ? theme.colors.tealDeep : theme.colors.onPrimary} style={styles.buttonLoader} />
        : <Text style={[styles.buttonText, (variant === 'secondary' || variant === 'quiet') && styles.buttonTextDark]}>{label}</Text>}
    </Pressable>
  );
}

export function IconButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Text style={styles.iconText}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, autoCapitalize,
  multiline, style, rightToLeft = true, error = false, onFocus, onBlur, accessibilityLabel, ...props }: TextInputProps & {
  label: string; value: string; onChangeText: (value: string) => void; rightToLeft?: boolean; error?: boolean;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.fieldWrap, error && styles.fieldWrapError]}>
      <Text style={[styles.fieldLabel, error && styles.fieldLabelError]}>{label}</Text>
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
        style={[styles.input, focused && styles.inputFocused, error && styles.inputError, props.editable === false && styles.inputReadonly, multiline && styles.multiline, style]}
      />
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

export function EmptyNotice({ title, detail, glyph = '♫' }: { title: string; detail: string; glyph?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={[styles.emptyGlyph, { color: theme.colors.coral }]}>{glyph}</Text>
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
export function Badge({ children, color = theme.colors.coralTint, textColor = theme.colors.coralDeep, style }: {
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
export type AsyncStateProps<T> = {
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
export function AsyncState<T>({ loading, error, empty, onRetry, emptyTitle = 'ندارد', emptyDetail,
  errorTitle = 'خطا', children, retryLabel = 'تلاش دوباره' }: AsyncStateProps<T>) {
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
        <ActivityIndicator color={theme.colors.coral} />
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
  brandIcon: { width: 38, height: 38, borderRadius: theme.radius.sm, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center' },
  brandWave: { color: theme.colors.white, fontFamily: theme.fontBold, fontSize: 25, marginTop: -4 },
  brandText: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 23 },
  brandTextCompact: { fontSize: 18 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.colors.white, fontFamily: theme.fontBold },
  art: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  artOverlay: { flex: 1, width: '100%', backgroundColor: theme.colors.overlayScrim, alignItems: 'center', justifyContent: 'center' },
  artGlyph: { color: theme.colors.white, fontFamily: theme.fontBold, fontSize: 35 },
  artLabel: { color: theme.colors.white, fontFamily: theme.fontBold, fontSize: 12, textAlign: 'center', paddingHorizontal: 6, position: 'absolute', bottom: 6 },
  button: { minHeight: 52, paddingVertical: 12, paddingHorizontal: 18, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center' },
  button_primary: { backgroundColor: theme.colors.coralDeep },
  button_secondary: { backgroundColor: theme.colors.tealTint, borderWidth: 1, borderColor: theme.colors.teal },
  button_quiet: { backgroundColor: theme.colors.surfaceSoft },
  button_destructive: { backgroundColor: theme.colors.error },
  buttonText: { color: theme.colors.onPrimary, fontFamily: theme.fontBold, fontSize: 15, lineHeight: 26, textAlign: 'center' },
  buttonTextDark: { color: theme.colors.tealDeep },
  buttonLoader: { marginLeft: 6 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.78 },
  iconButton: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center' },
  iconText: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 14 },
  fieldWrap: { marginBottom: 18 },
  fieldWrapError: { marginBottom: 18 },
  fieldLabel: { color: theme.colors.inkSoft, fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, marginBottom: 7, textAlign: 'right' },
  fieldLabelError: { color: theme.colors.error },
  input: { minHeight: 54, borderRadius: theme.radius.sm, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.ink, fontFamily: theme.fontRegular, fontSize: 16, lineHeight: 26 },
  inputFocused: { borderColor: theme.colors.teal, backgroundColor: theme.colors.background },
  inputError: { borderColor: theme.colors.error },
  inputReadonly: { backgroundColor: theme.colors.surfaceSoft, color: theme.colors.muted },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  sectionRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontFamily: theme.fontBold, fontSize: 19, lineHeight: 31, color: theme.colors.tealDeep, textAlign: 'right', flexShrink: 1 },
  textAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  link: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, color: theme.colors.teal },
  card: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, padding: 18 },
  statTile: { alignItems: 'center', padding: 14, borderRadius: theme.radius.card, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.tealTint },
  statLabel: { fontFamily: theme.fontRegular, fontSize: 12, color: theme.colors.muted, textAlign: 'right', marginBottom: 6 },
  statValue: { fontFamily: theme.fontBold, fontSize: 22, fontVariant: ['tabular-nums'], color: theme.colors.tealDeep, textAlign: 'right' },
  statSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, color: theme.colors.muted, textAlign: 'right', marginTop: 6, lineHeight: 20 },
  elevation_none: {},
  elevation_sm: theme.elevation.sm,
  elevation_md: theme.elevation.md,
  elevation_lg: theme.elevation.lg,
  inline: { padding: 14, borderRadius: theme.radius.sm, backgroundColor: theme.colors.tealTint, borderRightWidth: 3, borderRightColor: theme.colors.teal, marginVertical: 8 },
  inlineError: { backgroundColor: theme.colors.errorTint, borderRightColor: theme.colors.error },
  inlineText: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'right', lineHeight: 24 },
  inlineErrorText: { color: theme.colors.error },
  screenHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 14, marginBottom: 18, backgroundColor: theme.colors.tealTint, borderRadius: theme.radius.card, borderBottomWidth: 3, borderBottomColor: theme.colors.teal },
  screenHeaderSide: { minWidth: 45, alignItems: 'flex-start' },
  screenTitle: { color: theme.colors.tealDeep, fontFamily: theme.fontBold, fontSize: 22, lineHeight: 36, textAlign: 'right' },
  screenSubtitle: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, lineHeight: 23, textAlign: 'right', marginTop: 4 },
  skeleton: { backgroundColor: theme.colors.surfaceRaised },
  badge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: theme.radius.pill },
  badgeText: { fontFamily: theme.fontBold, fontSize: 11, lineHeight: 20 },
  divider: { height: 1 },
  stateBox: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  stateError: { color: theme.colors.error, fontFamily: theme.fontBold, fontSize: 14, textAlign: 'center' },
  stateDetail: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 23 },
  stateRetry: { marginTop: 6 },
  listItem: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface },
  listItemDisabled: { opacity: 0.6 },
  listItemPressed: { opacity: 0.72 },
  page: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 22, backgroundColor: theme.colors.tealTint, borderRadius: theme.radius.card, marginVertical: 10 },
  emptyGlyph: { color: theme.colors.coral, fontFamily: theme.fontBold, fontSize: 32, marginBottom: 10 },
  emptyTitle: { color: theme.colors.ink, fontFamily: theme.fontBold, fontSize: 16, lineHeight: 28, textAlign: 'center' },
  emptyDetail: { color: theme.colors.muted, fontFamily: theme.fontRegular, fontSize: 13, textAlign: 'center', lineHeight: 24, marginTop: 6 },
});

// Re-export the keyboard-avoiding scroll root used by auth-style flows.
export { KeyboardAvoidingView, ScrollView, TextInput, View, Text, Pressable, Image, ImageBackground, ActivityIndicator };
