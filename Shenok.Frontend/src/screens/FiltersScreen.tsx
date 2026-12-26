import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api/client';
import type { CatalogCategory } from '../api/types';
import { homeCategories, persianNumber, type HomeCategory } from '../content/editorial';
import { ScreenHeader } from '../components/ui';
import { CategoryTile } from '../components/home/HomeCards';
import { theme } from '../theme';

function toCategoryTile(category: CatalogCategory, index: number): HomeCategory {
  const normalized = category.name.replace(/[\s\u200c]/g, '');
  const visual = homeCategories.find((item) => normalized.includes(item.title.split(' ')[0])) || homeCategories[index % homeCategories.length];
  return { ...visual, id: category.id, title: category.name, detail: `${persianNumber(category.pageCount)} صفحه منتشرشده` };
}

export function FiltersScreen({ onBack, onOpenCategory }: { onBack: () => void; onOpenCategory: (category: HomeCategory, live: boolean) => void }) {
  const [categories, setCategories] = useState<readonly HomeCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api.listCategories().then((items) => {
      const tiles = items.length ? items.map(toCategoryTile) : homeCategories;
      setCategories(tiles);
      setLoading(false);
    }).catch(() => {
      setCategories(homeCategories);
      setLoading(false);
    });
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="دنیای شنیدنی شما" onBack={onBack} />
      <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} />
    </ScrollView>;
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="دنیای شنیدنی شما" onBack={onBack} />
      <Text style={styles.description}>{categories.length ? 'موضوع دلخواهتان را از میان صفحه‌های منتشرشده انتخاب کنید.' : 'موضوع دلخواهتان را در ویترین انتخاب کنید. جستجوی پادکست‌های منتشرشده بر اساس نام انجام می‌شود.'}</Text>
      <View style={styles.categoryGrid}>
        {categories.map((category) => (
          <CategoryTile key={category.id} category={category} onPress={() => onOpenCategory(category, categories.some((item) => item.id === category.id))} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  description: { fontFamily: theme.fonts.regular, fontSize: 13, lineHeight: 27, color: theme.colors.muted, textAlign: 'right', marginVertical: 12 },
  categoryGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: 11, marginBottom: 2 },
});
