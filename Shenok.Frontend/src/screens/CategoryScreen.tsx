import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { editorialItems, type EditorialItem, type HomeCategory } from '../content/editorial';
import { ScreenHeader } from '../components/ui';
import { CatalogCategoryPages } from '../components/home/CatalogCategoryPages';
import { PreviewListRow } from '../components/home/HomeCards';
import { AppIcon } from '../components/AppIcon';
import { theme } from '../theme';

export function CategoryScreen({ onBack, category, live, onOpenPage, onOpenEditorial, onSearch }: {
  onBack: () => void;
  category: HomeCategory;
  live?: boolean;
  onOpenPage: (id: string) => void;
  onOpenEditorial: (item: EditorialItem) => void;
  onSearch: () => void;
}) {
  const categoryItems = editorialItems.filter((item) => item.category === category.id);
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title={category.title} onBack={onBack} />
      {live ? (
        <CatalogCategoryPages categoryId={category.id} onOpenPage={onOpenPage} />
      ) : (
        <>
          <Text style={styles.description}>این مجموعه، پیش‌نمایشی از موضوع‌های شنیدنی شنوک است.</Text>
          {categoryItems.map((item) => (
            <PreviewListRow key={item.id} item={item} onPress={() => onOpenEditorial(item)} />
          ))}
          <Pressable onPress={onSearch} accessibilityRole="button" accessibilityLabel="جستجو در صفحه‌های منتشرشده" style={styles.primary}>
            <Text style={styles.primaryText}>جستجو در صفحه‌های منتشرشده</Text><AppIcon name="search" color="#FFFFFF" size={18} />
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
  description: { fontFamily: theme.fonts.regular, fontSize: 13, lineHeight: 27, color: theme.colors.muted, textAlign: 'right', marginVertical: 12 },
  primary: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 9, borderRadius: theme.radius.pill, minHeight: 50, backgroundColor: theme.colors.accent, paddingHorizontal: 14, marginTop: 6 },
  primaryText: { fontFamily: theme.fontBold, fontSize: 12, color: '#FFFFFF' },
});
