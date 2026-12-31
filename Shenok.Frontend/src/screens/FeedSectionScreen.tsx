import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import type { HomeFeedSection } from '../api/types';
import { ScreenHeader } from '../components/ui';
import { CatalogFeedPages } from '../components/home/CatalogCategoryPages';
import { theme } from '../theme';

export function FeedSectionScreen({ onBack, sectionKey, title, onOpenPage }: {
  onBack: () => void;
  sectionKey: HomeFeedSection['key'];
  title: string;
  onOpenPage: (id: string) => void;
}) {
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title={title} onBack={onBack} />
      <CatalogFeedPages sectionKey={sectionKey} onOpenPage={onOpenPage} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: theme.spacing.page, paddingTop: 13, paddingBottom: 26 },
});
