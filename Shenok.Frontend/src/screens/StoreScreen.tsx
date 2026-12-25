import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, messageFor } from '../api/client';
import { Card, InlineMessage, ScreenHeader } from '../components/ui';
import { theme } from '../theme';

type StoreScreenProps = {
  pageId: string;
  onBack: () => void;
};

export function StoreScreen({ pageId, onBack }: StoreScreenProps) {
  const [product, setProduct] = useState<{ pageId: string; title: string; available: boolean } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getStoreProduct(pageId).then(setProduct).catch((e) => setError(messageFor(e)));
  }, [pageId]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="فروشگاه شنوک" onBack={onBack} />
    {error ? <InlineMessage message={error} error /> : null}
    {product ? <Card style={styles.productCard}><Text style={styles.eyebrow}>محصول</Text><Text style={styles.detailTitle}>{product.title}</Text><Text style={styles.rowMeta}>وضعیت خرید: {product.available ? 'در دسترس' : 'هنوز فعال نشده'}</Text><InlineMessage message="در حال حاضر پرداخت یا ثبت خرید از طریق backend پشتیبانی نمی‌شود." /></Card> : null}
    {!product && !error ? <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} /> : null}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  eyebrow: { color: theme.colors.coralDeep, fontSize: 11, fontWeight: '800', textAlign: 'right', marginBottom: 5 },
  detailTitle: { color: theme.colors.ink, fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 14, lineHeight: 31 },
  rowMeta: { color: theme.colors.muted, fontSize: 13, marginTop: 7, textAlign: 'center' },
  productCard: { alignItems: 'center', paddingVertical: 24 },
});
