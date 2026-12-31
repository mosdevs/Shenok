import React, { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { theme } from '../../theme';
import { PageArt } from '../ui';
import { AppIcon } from '../AppIcon';
const accents = ['#F68BAF', '#F0C371', '#87DCEE', '#C2F4C4'];
const c = theme.colors;

export function Rail({ children }: { children: React.ReactNode }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [hovered, setHovered] = useState(false);
  const [edges, setEdges] = useState({ next: false, previous: false });
  const dimensions = useRef({ content: 0, width: 0, x: 0 });
  function updateScroll(x?: number) {
    const layout = dimensions.current;
    if (!layout.content || !layout.width) return;
    const max = Math.max(0, layout.content - layout.width);
    layout.x = x ?? max;
    if (x === undefined) ref.current?.scrollToEnd({ animated: false });
    const next = layout.x > 1;
    const previous = max - layout.x > 1;
    if (next !== edges.next || previous !== edges.previous) setEdges({ next, previous });
  }
  function move(direction: number) {
    const { x, width } = dimensions.current;
    ref.current?.scrollTo({ x: Math.max(0, x + direction * width * 0.76), animated: true });
  }
  if (Platform.OS !== 'web') return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={s.rail} contentContainerStyle={s.railBody}
    onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}>{children}</ScrollView>;
  return <View style={s.rail} onPointerEnter={e => setHovered(e.nativeEvent.pointerType === 'mouse')} onPointerLeave={() => setHovered(false)}>
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.railBody}
      onLayout={e => { dimensions.current.width = e.nativeEvent.layout.width; updateScroll(); }}
      onContentSizeChange={width => { dimensions.current.content = width; updateScroll(); }}
      onScroll={e => updateScroll(e.nativeEvent.contentOffset.x)} scrollEventThrottle={48}>
      {children}
    </ScrollView>
    {hovered && edges.next && <Pressable accessibilityRole="button" accessibilityLabel="دیدن موارد بعدی" onPress={() => move(-1)} style={[s.arrow, { left: 6 }]}>
      <AppIcon name="chevron-left" />
    </Pressable>}
    {hovered && edges.previous && <Pressable accessibilityRole="button" accessibilityLabel="دیدن موارد قبلی" onPress={() => move(1)} style={[s.arrow, { right: 6 }]}>
      <View style={{ transform: [{ rotate: '180deg' }] }}><AppIcon name="chevron-left" /></View>
    </Pressable>}
  </View>;
}
export function CoverCard({ title, width, index, detail, cover, source, art, onPress }: {
  title: string; width: number; index: number; detail: string; cover?: string | null; source?: ImageSourcePropType; art?: React.ReactNode; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.card, { width }, pressed && s.pressed]}>
    <View style={s.clip}>{art ?? <PageArt title={title} cover={cover} size={width} radius={0} source={source} />}</View>
    <View style={s.copy}><Text numberOfLines={1} style={[s.title, { color: accents[index % accents.length] }]}>{title}</Text>
      <Text numberOfLines={2} style={s.detail}>{detail}</Text></View>
  </Pressable>;
}
const s = StyleSheet.create({
  rail: { marginHorizontal: -16, marginTop: -6 },
  arrow: { position: 'absolute', top: '50%', marginTop: -22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#202328F5', borderWidth: 1, borderColor: c.line, ...theme.elevation.sm },
  railBody: { flexGrow: 1, flexDirection: 'row-reverse', gap: 16, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18 },
  card: { backgroundColor: c.surface, borderRadius: 24, ...theme.elevation.md },
  clip: { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  copy: { paddingHorizontal: 11, paddingTop: 9, paddingBottom: 15, gap: 3 },
  title: { fontFamily: theme.fontBold, fontSize: 14, lineHeight: 23, textAlign: 'right' },
  detail: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 20, textAlign: 'right', color: c.muted },
  pressed: { opacity: 0.72 },
});
