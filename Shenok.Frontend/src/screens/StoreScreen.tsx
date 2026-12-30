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
    let active = true;
    setProduct(null); setError('');
    api.getStoreProduct(pageId).then((item) => { if (active) setProduct(item); }).catch((e) => { if (active) setError(messageFor(e)); });
    return () => { active = false; };
  }, [pageId]);

  return <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
    <ScreenHeader title="فروشگاه شنوک" onBack={onBack} />
    {error ? <InlineMessage message={error} error /> : null}
    {product ? <Card style={styles.productCard}><Text style={styles.eyebrow}>محصول</Text><Text style={styles.detailTitle}>{product.title}</Text><Text style={styles.rowMeta}>وضعیت خرید: {product.available ? 'در دسترس' : 'هنوز فعال نشده'}</Text><InlineMessage message="در حال حاضر پرداخت یا ثبت خرید از طریق سرور پشتیبانی نمی‌شود." /></Card> : null}
    {!product && !error ? <ActivityIndicator color={theme.colors.coral} style={{ marginTop: 24 }} /> : null}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  eyebrow: { color: theme.colors.coralDeep, fontSize: 11, fontFamily: theme.fontBold, textAlign: 'right', marginBottom: 5 },
  detailTitle: { color: theme.colors.tealDeep, fontSize: 22, fontFamily: theme.fontBold, textAlign: 'center', marginTop: 14, lineHeight: 31 },
  rowMeta: { color: theme.colors.tealDeep, fontFamily: theme.fontRegular, fontSize: 13, marginTop: 7, textAlign: 'center' },
  productCard: { alignItems: 'center', paddingVertical: 24, backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
});
