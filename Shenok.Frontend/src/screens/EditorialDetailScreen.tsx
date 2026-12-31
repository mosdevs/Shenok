import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { DEMO_CONTENT_ENABLED, demoPages } from '../demo/catalog';
import { ScreenHeader } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { type EditorialItem } from '../content/editorial';
import { theme } from '../theme';

export function EditorialDetailScreen({ onBack, item, onOpenDemoPage, onSearch }: {
  onBack: () => void;
  item: EditorialItem;
  onOpenDemoPage: (id: string) => void;
  onSearch: () => void;
}) {
  const sample = demoPages[0];
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="از ویترین شنوک" onBack={onBack} />
      <Image source={item.image} style={styles.art} accessibilityLabel={item.title} />
      <Text style={styles.badge}>پیش‌نمایش محتوای ویترین</Text>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.description}>{item.description}</Text>
      <Text style={styles.note}>این جلد و معرفی، پیش‌نمایش است و هنوز قسمت صوتی منتشرشده ندارد. برای شنیدن، صفحه‌های منتشرشده یا صداهای نمونه را انتخاب کنید.</Text>
      <Pressable onPress={onSearch} accessibilityRole="button" accessibilityLabel="کاوش پادکست‌های منتشرشده" style={styles.primary}>
        <Text style={styles.primaryText}>کاوش پادکست‌های منتشرشده</Text><AppIcon name="arrow-left" color="#FFFFFF" size={19} />
      </Pressable>
      {DEMO_CONTENT_ENABLED ? (
        <Pressable onPress={() => onOpenDemoPage(sample.id)} accessibilityRole="button" accessibilityLabel="شنیدن یک صدای نمونه" style={styles.secondary}>
          <Text style={styles.secondaryText}>شنیدن یک صدای نمونه</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  art: { width: '100%', height: 210, resizeMode: 'cover', borderRadius: 22 },
  badge: { fontFamily: theme.fonts.regular, fontSize: 10, color: theme.colors.link, textAlign: 'right', marginTop: 16, marginBottom: 7 },
  title: { fontFamily: theme.fontBold, fontSize: 21, lineHeight: 34, color: theme.colors.ink, textAlign: 'right' },
  description: { fontFamily: theme.fonts.regular, fontSize: 13, lineHeight: 27, color: theme.colors.muted, textAlign: 'right', marginVertical: 12 },
  note: { fontFamily: theme.fonts.regular, fontSize: 11, lineHeight: 24, color: theme.colors.secondary, backgroundColor: '#ECF2F0', padding: 13, borderRadius: 16, textAlign: 'right', marginBottom: 12 },
  primary: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 9, borderRadius: theme.radius.pill, minHeight: 50, backgroundColor: theme.colors.accent, paddingHorizontal: 14, marginTop: 6 },
  primaryText: { fontFamily: theme.fontBold, fontSize: 12, color: '#FFFFFF' },
  secondary: { justifyContent: 'center', alignItems: 'center', minHeight: 49, marginTop: 6 },
  secondaryText: { fontFamily: theme.fontBold, color: theme.colors.secondary, fontSize: 12 },
});
