import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, ScreenHeader } from '../components/ui';
import { AppIcon } from '../components/AppIcon';
import { theme } from '../theme';

export function NotificationsScreen({ onBack, onLibrary }: { onBack: () => void; onLibrary: () => void }) {
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.pagePad}>
      <ScreenHeader title="اعلان‌ها" onBack={onBack} />
      <View style={styles.notificationState}>
        <View style={styles.notificationIcon}><AppIcon name="bell" color={theme.colors.coralDeep} size={30} /></View>
        <Text style={styles.itemTitle}>همراه شنیدنی‌های تازه</Text>
        <Text style={styles.description}>اعلان‌ها هنوز فعال نشده‌اند. صفحه‌های دنبال‌شده و فهرست‌های خود را در کتابخانه ببینید.</Text>
        <ActionButton label="رفتن به کتابخانه من" onPress={onLibrary} style={styles.primary} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  pagePad: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 26 },
  notificationState: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 10, backgroundColor: theme.colors.tealTint, borderRadius: theme.radius.panel, borderWidth: 1, borderColor: theme.colors.line },
  notificationIcon: { width: 66, height: 66, borderRadius: 33, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 23 },
  itemTitle: { fontFamily: theme.fontBold, fontSize: 21, lineHeight: 34, color: theme.colors.tealDeep, textAlign: 'center' },
  description: { fontFamily: theme.fonts.regular, fontSize: 13, lineHeight: 27, color: theme.colors.tealDeep, textAlign: 'center', marginVertical: 12 },
  primary: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 9, borderRadius: theme.radius.pill, minHeight: 50, backgroundColor: theme.colors.coralDeep, paddingHorizontal: 14, marginTop: 22 },
});
