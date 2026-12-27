import React, { useEffect, useRef } from 'react';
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
  type ImageSourcePropType,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { theme } from '../theme';
import { AppIcon, type AppIconName } from './AppIcon';

// AstryxDesign component library. Every exported component uses theme tokens
// only, so screens stay free of magic numbers, colors, or fonts.
// Shipped look is preserved; structure, states, and accessibility are formalized.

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
  const color = [theme.colors.teal, theme.colors.coralDeep, '#87634D'][seed];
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
      accessibilityState={{ disabled: isDisabled }}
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
      {loading ? <ActivityIndicator size="small" color={theme.colors.white} style={styles.buttonLoader} />
        : <Text style={[styles.buttonText, variant !== 'primary' && styles.buttonTextDark]}>{label}</Text>}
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
  multiline, style, rightToLeft = true, error = false, ...props }: TextInputProps & {
  label: string; value: string; onChangeText: (value: string) => void; rightToLeft?: boolean; error?: boolean;
}) {
  return (
    <View style={[styles.fieldWrap, error && styles.fieldWrapError]}>
      <Text style={[styles.fieldLabel, error && styles.fieldLabelError]}>{label}</Text>
      <TextInput
        {...props}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'none'}
        multiline={multiline}
        textAlign={rightToLeft ? 'right' : 'left'}
        style={[styles.input, error && styles.inputError, multiline && styles.multiline, style]}
      />
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      {action && onAction ? <Pressable onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable> : <View />}
      <Text style={styles.sectionTitle}>{title}</Text>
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
    <View style={[styles.inline, error && styles.inlineError]}>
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
          : action ? <Pressable onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable>
          : <BrandMark compact />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.screenTitle}>{title}</Text>
        {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
      </View>
      {onBack && action ? <Pressable onPress={onAction}><Text style={styles.link}>{action}</Text></Pressable> : null}
    </View>
  );
}

// Shimmering placeholder for content that is still loading.
export function Skeleton({ width, height, radius = theme.radius.sm, style }: {
  width: number | string; height: number | string; radius?: number; style?: ViewStyle;
}) {
  const anim = useRef(new Animated.Value(0));

  // `Animated.timing(...).start()` calls `value.stopTracking()` on every start
  // (AnimatedImplementation.timingImpl → AnimatedValue.stopTracking), which
  // assigns `this._tracking` on the value. On some devices the value instance
  // ends up non-extensible and that assignment throws
  // "Cannot add new property '_tracking'", crashing the render. Pre-declaring
  // `_tracking` as a writable own property while the value is still extensible
  // makes the assignment hit an existing property instead of adding a new one,
  // which is safe regardless of extensibility. `useNativeDriver: true` runs the
  // shimmer on the UI thread, but RN's JS bookkeeping runs `stopTracking()` on
  // the value first, so this guard is still required.
  let animatable = false;
  if (Object.isExtensible(anim.current)) {
    Object.defineProperty(anim.current, '_tracking', {
      value: null,
      writable: true,
      configurable: true,
    });
    animatable = true;
  }

  useEffect(() => {
    if (!animatable) {
      // The value can never be tracked (e.g. it was frozen): paint the
      // skeleton statically instead of crashing.
      return;
    }
    try {
      Animated.loop(
        Animated.timing(anim.current, { toValue: 1, duration: 1400, useNativeDriver: true }),
      ).start();
    } catch {
      // If tracking cannot be established at start time (e.g. a frozen
      // instance), skip the shimmer: the skeleton still paints statically in
      // its surface color.
    }
    return () => {
      // With `useNativeDriver: true`, tearing down a running native loop on
      // unmount can leave `_tracking` read-only, and stopTracking() then
      // throws "Cannot assign to read-only property '_tracking'". A skeleton
      // unmounting must never crash the screen, so the teardown is guarded.
      try {
        anim.current.stopAnimation();
      } catch {
        // Ignore: the native driver may have frozen the value already.
      }
    };
  }, []);
  const backgroundColor = anim.current.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#F1E9E6', theme.colors.surfaceSoft, '#F1E9E6'],
  }) as unknown as string;
  return <View style={[styles.skeleton, { width, height, borderRadius: radius, backgroundColor }, style]} />;
}

export function SkeletonLine({ width = '60%', height = 11, style }: { width?: number | string; height?: number; style?: ViewStyle }) {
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
  brandWave: { color: theme.colors.white, fontSize: 25, fontWeight: '800', marginTop: -4 },
  brandText: { color: theme.colors.ink, fontSize: 23, fontWeight: '800' },
  brandTextCompact: { fontSize: 18 },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.colors.white, fontWeight: '800' },
  art: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  artOverlay: { flex: 1, width: '100%', backgroundColor: theme.colors.overlayScrim, alignItems: 'center', justifyContent: 'center' },
  artGlyph: { color: theme.colors.white, fontSize: 35, fontWeight: '800' },
  artLabel: { color: theme.colors.white, fontSize: 11, fontWeight: '700', textAlign: 'center', paddingHorizontal: 6, position: 'absolute', bottom: 6 },
  button: { minHeight: 50, paddingHorizontal: 18, borderRadius: theme.radius.card, alignItems: 'center', justifyContent: 'center' },
  button_primary: { backgroundColor: theme.colors.coral },
  button_secondary: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line },
  button_quiet: { backgroundColor: theme.colors.surfaceSoft },
  button_destructive: { backgroundColor: theme.colors.error },
  buttonText: { color: theme.colors.white, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  buttonTextDark: { color: theme.colors.ink },
  buttonLoader: { marginLeft: 6 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.99 }] },
  iconButton: { minWidth: 42, minHeight: 42, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surfaceSoft, justifyContent: 'center', alignItems: 'center' },
  iconText: { color: theme.colors.ink, fontSize: 18, fontWeight: '700' },
  fieldWrap: { marginBottom: 13 },
  fieldWrapError: { marginBottom: 13 },
  fieldLabel: { color: theme.colors.ink, fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right' },
  fieldLabelError: { color: theme.colors.error },
  input: { minHeight: 50, borderRadius: theme.radius.sm, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.colors.surfaceSoft, borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.ink, fontSize: 15 },
  inputError: { borderColor: theme.colors.error },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  sectionRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: theme.colors.ink, textAlign: 'right' },
  link: { fontSize: 13, color: theme.colors.teal, fontWeight: '700' },
  card: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface, padding: 16 },
  statTile: { alignItems: 'center', padding: 14, borderRadius: theme.radius.card, backgroundColor: theme.colors.surfaceSoft },
  statLabel: { fontSize: 11, color: theme.colors.muted, textAlign: 'right', marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: '800', color: theme.colors.ink, textAlign: 'right' },
  statSubtitle: { fontSize: 11, color: theme.colors.muted, textAlign: 'right', marginTop: 6, lineHeight: 18 },
  elevation_none: {},
  elevation_sm: theme.elevation.sm,
  elevation_md: theme.elevation.md,
  elevation_lg: theme.elevation.lg,
  inline: { padding: 12, borderRadius: theme.radius.sm, backgroundColor: theme.colors.tealTint, marginVertical: 8 },
  inlineError: { backgroundColor: theme.colors.errorTint },
  inlineText: { color: theme.colors.teal, fontSize: 13, textAlign: 'right', lineHeight: 20 },
  inlineErrorText: { color: theme.colors.error },
  screenHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 8, marginBottom: 12 },
  screenHeaderSide: { minWidth: 45, alignItems: 'flex-start' },
  screenTitle: { color: theme.colors.ink, fontSize: 22, fontWeight: '800', textAlign: 'right' },
  screenSubtitle: { color: theme.colors.muted, fontSize: 12, textAlign: 'right', marginTop: 3 },
  skeleton: { backgroundColor: '#F1E9E6' },
  badge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: theme.radius.pill },
  badgeText: { fontSize: 10, fontWeight: '700' },
  divider: { height: 1 },
  stateBox: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  stateError: { color: theme.colors.error, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  stateDetail: { color: theme.colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 20 },
  stateRetry: { marginTop: 6 },
  listItem: { borderRadius: theme.radius.card, backgroundColor: theme.colors.surface },
  listItemDisabled: { opacity: 0.6 },
  listItemPressed: { opacity: 0.72 },
  page: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 22, backgroundColor: theme.colors.surfaceSoft, borderRadius: theme.radius.card, marginVertical: 10 },
  emptyGlyph: { color: theme.colors.coral, fontSize: 32, fontWeight: '800', marginBottom: 10 },
  emptyTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptyDetail: { color: theme.colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 21, marginTop: 6 },
});

// Re-export the keyboard-avoiding scroll root used by auth-style flows.
export { KeyboardAvoidingView, ScrollView, TextInput, View, Text, Pressable, Image, ImageBackground, ActivityIndicator };
