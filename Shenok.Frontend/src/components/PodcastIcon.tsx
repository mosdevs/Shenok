import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { podcastIcons } from './podcastIcons';

export type PodcastIconName = 'back' | 'add' | 'download' | 'share' | 'more' | 'play' | 'speaker';
// قاب ۲۴ پیکسلی و حاشیهٔ طبیعی آیکون‌های خروجی فیگما.
export function PodcastIcon({ name, size = 24, color = '#FFFFFF' }: { name: PodcastIconName; size?: number; color?: string }) {
  const xml = podcastIcons[name].replace(/fill="(?!none)[^"]*"/g, 'fill="' + color + '"');
  const scale = name === 'more' ? .17 : name === 'play' ? .54 : name === 'back' ? .67 : .84;
  return <View accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={name === 'back' ? { transform: [{ rotate: '180deg' }] } : undefined}>
      <SvgXml xml={xml} width={size * scale} height={size * (name === 'more' ? .67 : scale)} accessible={false} />
    </View>
  </View>;
}
