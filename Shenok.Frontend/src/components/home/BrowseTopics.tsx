import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../../theme';
import { CoverCard, Rail } from './Shelves';

// عبارت‌های پیشنهادی جستجو هستند و به شناسهٔ دسته در سرور نیاز ندارند.
const topics = [
  ['موسیقی', 'سازها و روایت‌های موسیقی'],
  ['داستان', 'قصه و ادبیات داستانی'],
  ['هنر', 'از فرم تا رنگ و تصویر'],
  ['معماری', 'شهرها و بناهای تاریخی'],
  ['عکاسی', 'قصه‌های پشت دوربین'],
  ['طبیعت', 'لحظه‌های آرام در طبیعت'],
  ['شعر', 'شعر و خوانش ادبی'],
  ['سینما', 'فیلم و کارگردانی'],
  ['تاریخ', 'گذشته و تمدن‌ها'],
  ['آرامش', 'مکث و تمرکز'],
] as const;

// یک تصویر مربعی ۳×۳ از Google Flow با یک فایل مشترک برای هر دو نما.
const sheet = require('../../../assets/shenok/topics.jpg');
function TopicImage({ index, size }: { index: number; size: number }) {
  if (index === 9) return <Image source={require('../../../assets/demo/quiet-beginning.png')} style={{ width: size, height: size }} />;
  const cell = size + 4;
  return <View style={{ width: size, height: size, overflow: 'hidden', direction: 'ltr' }}>
    <Image source={sheet} accessible={false} style={{ position: 'absolute', width: cell * 3, height: cell * 3,
      left: -(index % 3) * cell - 2, top: -Math.floor(index / 3) * cell - 2 }} />
  </View>;
}

export function BrowseTopics({ onSearch, limit, cardWidth }: { onSearch: (q: string) => void; limit?: number; cardWidth?: number }) {
  const items = topics.slice(0, limit);
  if (cardWidth) return <Rail>{items.map(([title, detail], index) =>
    <CoverCard key={title} index={index} width={cardWidth} title={title} art={<TopicImage index={index} size={cardWidth} />} detail={detail} onPress={() => onSearch(title)} />)}</Rail>;
  return <View style={s.grid}>{items.map(([title], index) => <Pressable key={title} accessibilityRole="button"
    accessibilityLabel={'جستجوی ' + title} onPress={() => onSearch(title)} style={({ pressed }) => [s.pill, pressed && s.pressed]}>
    <View style={s.art}><TopicImage index={index} size={54} /></View><Text numberOfLines={1} style={s.label}>{title}</Text>
  </Pressable>)}</View>;
}
const s = StyleSheet.create({
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16, paddingBottom: 12 },
  pill: { width: '47.8%', flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 36, backgroundColor: theme.colors.surface, borderColor: theme.colors.line, borderTopWidth: 1, gap: 10, paddingLeft: 6, ...theme.elevation.sm },
  art: { width: 54, height: 54, borderRadius: 27, overflow: 'hidden' },
  label: { flex: 1, fontFamily: theme.fontRegular, fontSize: 13, color: theme.colors.ink, textAlign: 'right' },
  pressed: { opacity: 0.75 },
});
