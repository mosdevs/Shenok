import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon, type AppIconName } from './AppIcon';
import { theme } from '../theme';

export type DockTab = 'home' | 'search' | 'scan' | 'library' | 'profile';
const tabs: readonly { key: DockTab | 'store'; label: string; icon: AppIconName; disabled?: boolean }[] = [
  { key: 'home', label: 'خانه', icon: 'home' },
  { key: 'search', label: 'جستجو', icon: 'search' },
  { key: 'scan', label: 'اسکن', icon: 'scan' },
  { key: 'library', label: 'کتابخانه من', icon: 'library' },
  { key: 'store', label: 'فروشگاه', icon: 'bag', disabled: true },
];

export function BottomDock({ active, onSelect }: { active: DockTab; onSelect: (tab: DockTab) => void }) {
  const { bottom } = useSafeAreaInsets();
  const compact = useWindowDimensions().width < 365;
  return <View style={[s.container, { paddingBottom: Math.max(8, bottom) }, compact && s.compact]}>
    <LinearGradient colors={['#121212', '#080808']} style={s.dock} accessibilityRole="tablist">
      {tabs.map(({ key, label, icon, disabled = false }) => {
        const selected = active === key;
        return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected, disabled }} aria-selected={selected} disabled={disabled}
          accessibilityLabel={label} accessibilityHint={disabled ? 'به‌زودی در دسترس خواهد بود' : undefined} onPress={key === 'store' ? undefined : () => onSelect(key)}
          style={({ pressed }) => [s.item, disabled && s.disabled, pressed && s.pressed]}>
          <View style={[s.glyph, key === 'scan' && s.scan, key === 'scan' && selected && s.scanSelected]}>
            <AppIcon name={icon} size={22} color={key === 'scan' ? theme.colors.onPrimary : selected ? theme.colors.white : theme.colors.muted} />
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.15} adjustsFontSizeToFit style={[s.label, compact && s.smallLabel, selected && s.selected]}>{label}</Text>
        </Pressable>;
      })}
    </LinearGradient>
  </View>;
}
const s = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingTop: 0, backgroundColor: '#080808' },
  compact: { paddingHorizontal: 0 },
  dock: { flexDirection: 'row-reverse', alignItems: 'center', minHeight: theme.layout.dockHeight, borderRadius: 0, paddingHorizontal: 8, borderTopWidth: 1, borderColor: '#252525' },
  item: { flex: 1, minHeight: 72, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.36 },
  glyph: { height: 42, width: 42, alignItems: 'center', justifyContent: 'center' },
  scan: { backgroundColor: theme.colors.accent, borderRadius: 24 },
  scanSelected: { backgroundColor: theme.colors.accent },
  label: { fontSize: 11, lineHeight: 19, fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'center' },
  smallLabel: { fontSize: 10 },
  selected: { color: theme.colors.white, fontFamily: theme.fontBold },
  pressed: { opacity: 0.65 },
});
