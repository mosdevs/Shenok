import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppIcon } from '../AppIcon';
import { theme } from '../../theme';
import { persianNumber } from '../../content/format';
import { carouselIndex, carouselOffset } from './carouselState';

const slides = [
  { id: 'discover', image: require('../../../assets/carousel/studio.webp'), eyebrow: 'دنیای صدا، نزدیک‌تر از همیشه', title: 'شنیدنی بعدی‌ات\nرا پیدا کن', detail: 'روایت‌ها، گفت‌وگوها و ایده‌هایی برای هر روز تو.', action: 'کشف پادکست‌ها' },
  { id: 'library', image: require('../../../assets/carousel/listening.webp'), eyebrow: 'برای لحظه‌های خودت', title: 'کمی مکث،\nکمی شنیدن', detail: 'پادکست‌های دلخواهت را دنبال کن و در کتابخانه نگه دار.', action: 'رفتن به کتابخانه' },
  { id: 'scan', image: require('../../../assets/carousel/waveform.webp'), eyebrow: 'از یک کارت به یک داستان', title: 'موج را ببین،\nصدا را بشنو', detail: 'کارت صوتی شنوک را جلوی دوربین بگیر.', action: 'اسکن کارت صوتی' },
] as const;
const reversed = [...slides].reverse();

export function FeaturedCarousel({ onDiscover, onLibrary, onScan }: { onDiscover: () => void; onLibrary: () => void; onScan: () => void }) {
  const viewport = Math.min(useWindowDimensions().width, theme.layout.maxContentWidth) - 32;
  const [width, setWidth] = useState(Math.max(1, viewport));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const currentIndex = useRef(0);
  const go = useCallback((next: number, animated = true) => {
    const target = (next + slides.length) % slides.length;
    currentIndex.current = target; setIndex(target);
    scroll.current?.scrollTo({ x: carouselOffset(target, slides.length, width), animated: animated && !reduceMotion });
  }, [width, reduceMotion]);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduceMotion(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const state = AppState.addEventListener('change', value => setForeground(value === 'active'));
    return () => { mounted = false; motion.remove(); state.remove(); };
  }, []);
  useEffect(() => { go(currentIndex.current, false); }, [go]);
  useEffect(() => {
    if (paused || reduceMotion || !foreground) return;
    const timer = setInterval(() => go(currentIndex.current + 1), 7000);
    return () => clearInterval(timer);
  }, [go, paused, reduceMotion, foreground]);
  const actions = { discover: onDiscover, library: onLibrary, scan: onScan };
  return <View style={s.wrapper} testID="featured-carousel" onLayout={event => setWidth(Math.max(1, event.nativeEvent.layout.width))}>
    <ScrollView ref={scroll} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false} decelerationRate="fast"
      style={[s.viewport, { height: width < 360 ? 246 : 286 }]} contentContainerStyle={s.rail}
      onContentSizeChange={() => scroll.current?.scrollTo({ x: carouselOffset(currentIndex.current, slides.length, width), animated: false })}
      onScrollBeginDrag={() => setPaused(true)}
      onMomentumScrollEnd={event => { const next = carouselIndex(event.nativeEvent.contentOffset.x, slides.length, width); currentIndex.current = next; setIndex(next); }}>
      {reversed.map(slide => <View key={slide.id} style={[s.slide, { width }]} aria-hidden={slides[index].id !== slide.id} accessibilityElementsHidden={slides[index].id !== slide.id} importantForAccessibility={slides[index].id !== slide.id ? 'no-hide-descendants' : 'auto'}>
        <Image source={slide.image} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" accessible={false} />
        <LinearGradient colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.70)', 'rgba(0,0,0,0.88)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.2 }} style={StyleSheet.absoluteFill} />
        <View style={s.copy}>
          <Text style={s.eyebrow}>{slide.eyebrow}</Text>
          <Text accessibilityRole="header" style={[s.title, width < 360 && s.smallTitle]}>{slide.title}</Text>
          <Text style={s.detail}>{slide.detail}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={slide.action} tabIndex={slides[index].id === slide.id ? 0 : -1} onPress={actions[slide.id]} style={({ pressed }) => [s.cta, pressed && s.pressed]}>
            <Text style={s.ctaText}>{slide.action}</Text><AppIcon name="arrow-left" size={16} color="#000000" />
          </Pressable>
        </View>
      </View>)}
    </ScrollView>
    <View style={s.controls}>
      <View style={s.arrows}>
        <Pressable accessibilityRole="button" accessibilityLabel="اسلاید بعدی" onPress={() => { setPaused(true); go(index + 1); }} style={s.control}><AppIcon name="chevron-left" size={20} color={theme.colors.ink} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="اسلاید قبلی" onPress={() => { setPaused(true); go(index - 1); }} style={[s.control, s.mirror]}><AppIcon name="chevron-left" size={20} color={theme.colors.ink} /></Pressable>
      </View>
      <View style={s.dots}>{slides.map((slide, position) => <Pressable key={slide.id} accessibilityRole="button" accessibilityLabel={'اسلاید ' + persianNumber(position + 1) + ': ' + slide.action} accessibilityState={{ selected: position === index }} onPress={() => { setPaused(true); go(position); }} style={s.dotTarget}><View style={[s.dot, index === position && s.selectedDot]} /></Pressable>)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={paused || reduceMotion ? 'شروع حرکت اسلایدها' : 'توقف حرکت اسلایدها'} accessibilityState={{ disabled: reduceMotion }} disabled={reduceMotion} onPress={() => setPaused(value => !value)} style={[s.control, reduceMotion && s.disabled]}><AppIcon name={paused || reduceMotion ? 'play' : 'pause'} size={15} color={theme.colors.muted} /></Pressable>
    </View>
  </View>;
}
const s = StyleSheet.create({
  wrapper: { marginBottom: 14 }, viewport: { borderRadius: 8, backgroundColor: '#14241d' }, rail: { flexDirection: 'row', direction: 'ltr' },
  slide: { height: '100%', overflow: 'hidden', justifyContent: 'center', direction: 'ltr' },
  copy: { width: '76%', alignSelf: 'flex-end', alignItems: 'flex-end', padding: 20, paddingLeft: 8 },
  eyebrow: { color: '#a9e6bb', fontFamily: theme.fontRegular, fontSize: 10, lineHeight: 19, textAlign: 'right', marginBottom: 6 },
  title: { fontFamily: theme.fontBold, color: '#ffffff', fontSize: 29, lineHeight: 43, textAlign: 'right', marginBottom: 6 }, smallTitle: { fontSize: 25, lineHeight: 36 },
  detail: { fontFamily: theme.fontRegular, color: '#d3d7d4', fontSize: 11, lineHeight: 20, textAlign: 'right', maxWidth: 230, marginBottom: 13 },
  cta: { minHeight: 44, paddingHorizontal: 15, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: theme.colors.accent, borderRadius: 24 },
  ctaText: { color: '#000000', fontFamily: theme.fontBold, fontSize: 11, lineHeight: 21 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }, arrows: { flexDirection: 'row' },
  control: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }, mirror: { transform: [{ scaleX: -1 }] }, disabled: { opacity: 0.35 },
  dots: { flexDirection: 'row-reverse', alignItems: 'center', marginLeft: -44 }, dotTarget: { width: 28, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#555555' }, selectedDot: { width: 20, backgroundColor: theme.colors.accent }, pressed: { opacity: 0.75 },
});
