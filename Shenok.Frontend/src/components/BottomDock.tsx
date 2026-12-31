import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon, type AppIconName } from './AppIcon';
import { theme } from '../theme';

export type DockTab = 'home' | 'search' | 'scan' | 'library' | 'profile';
const tabs: readonly { key: DockTab; label: string; icon: AppIconName }[] = [
  { key: 'home', label: 'خانه', icon: 'home' },
  { key: 'search', label: 'جستجو', icon: 'search' },
  { key: 'scan', label: 'اسکن', icon: 'scan' },
  { key: 'library', label: 'کتابخانه من', icon: 'library' },
  { key: 'profile', label: 'پروفایل', icon: 'user' },
];

export function BottomDock({ active, onSelect }: { active: DockTab; onSelect: (tab: DockTab) => void }) {
  const { bottom } = useSafeAreaInsets();
  const compact = useWindowDimensions().width < 365;
  return <View style={[s.container, { paddingBottom: Math.max(12, bottom) }, compact && s.compact]}>
    <LinearGradient colors={['#30353B', '#1C1F22']} style={s.dock} accessibilityRole="tablist">
      {tabs.map(({ key, label, icon }) => {
        const selected = active === key;
        return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }} aria-selected={selected}
          accessibilityLabel={label} onPress={() => onSelect(key)}
          style={({ pressed }) => [s.item, key === 'library' && s.wide, pressed && s.pressed]}>
          <View style={[s.glyph, key === 'scan' && s.scan, key === 'scan' && selected && s.scanSelected]}>
            <AppIcon name={icon} size={22} color={key === 'scan' ? selected ? theme.colors.onPrimary : theme.colors.link : selected ? theme.colors.white : theme.colors.muted} />
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.15} adjustsFontSizeToFit style={[s.label, compact && s.smallLabel, selected && s.selected]}>{label}</Text>
        </Pressable>;
      })}
    </LinearGradient>
  </View>;
}
const s = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 12 },
  compact: { paddingHorizontal: 8 },
  dock: { flexDirection: 'row-reverse', alignItems: 'center', minHeight: theme.layout.dockHeight, borderRadius: 38, paddingHorizontal: 6, borderWidth: 1, borderColor: '#393F46', ...theme.elevation.md },
  item: { flex: 1, minHeight: 60, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  wide: { flex: 1.23 },
  glyph: { height: 32, width: 38, alignItems: 'center', justifyContent: 'center' },
  scan: { backgroundColor: theme.colors.accentTint, borderRadius: 18 },
  scanSelected: { backgroundColor: theme.colors.accent },
  label: { fontSize: 11, lineHeight: 19, fontFamily: theme.fontRegular, color: theme.colors.muted, textAlign: 'center' },
  smallLabel: { fontSize: 10 },
  selected: { color: theme.colors.white, fontFamily: theme.fontBold },
  pressed: { opacity: 0.65 },
});
