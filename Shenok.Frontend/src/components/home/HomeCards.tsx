import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { AppIcon, type AppIconName } from '../AppIcon';
import { homeCategories, persianNumber, type EditorialItem, type HomeCategory } from '../../content/editorial';
import { theme } from '../../theme';

export const homeShadow = theme.elevation.sm;

export const RoundButton = React.memo(function RoundButton({ icon, label, onPress, accent = false, style }: {
  icon: AppIconName; label: string; onPress: () => void; accent?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={3} style={({ pressed }) => [s.roundButton, accent && s.roundAccent, style, pressed && s.pressed]}>
    <AppIcon name={icon} size={21} color={accent ? theme.colors.white : theme.colors.ink} filled={icon === 'play' || icon === 'pause'} />
  </Pressable>;
});

export const HomeSectionHeading = React.memo(function HomeSectionHeading({ title, subtitle, icon = 'sparkles', action = 'مشاهده همه', onAction }: {
  title: string; subtitle?: string; icon?: AppIconName; action?: string; onAction?: () => void;
}) {
  return <View style={s.sectionHeading}>
    <View style={s.headingCopy}>
      <View style={s.headingTitle}><View style={s.headingIcon}><AppIcon name={icon} size={18} color={theme.colors.coral} /></View><Text accessibilityRole="header" style={[s.sectionTitle, title.length > 24 && { fontSize: 16 }]}>{title}</Text></View>
      {subtitle ? <Text style={s.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
    {onAction ? <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={`${action}؛ ${title}`} style={({ pressed }) => [s.sectionAction, pressed && s.pressed]}><Text style={s.actionLabel}>{action}</Text><AppIcon name="arrow-left" size={16} color={theme.colors.coralDeep} /></Pressable> : null}
  </View>;
});

export const CategoryTile = React.memo(function CategoryTile({ category, onPress }: { category: HomeCategory; onPress: () => void }) {
  const compact = useWindowDimensions().width < 360;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`کاوش در ${category.title}`} style={({ pressed }) => [s.categoryTile, { backgroundColor: category.tint, borderColor: category.tint }, compact && { paddingHorizontal: 8, gap: 6 }, pressed && s.pressed]}>
    <View style={[s.categoryIcon, compact && { width: 34, height: 34 }, { backgroundColor: theme.colors.surface }]}><AppIcon name={category.icon} color={category.color} size={compact ? 21 : 24} /></View>
    <View style={s.categoryCopy}><Text numberOfLines={2} style={[s.categoryTitle, compact && { fontSize: 11 }]}>{category.title}</Text><Text numberOfLines={1} style={s.categoryDetail}>{category.detail}</Text></View>
  </Pressable>;
});

export const FeatureCard = React.memo(function FeatureCard({ item, onPress, preview = true }: { item: { title: string; subtitle: string; image?: ImageSourcePropType }; onPress: () => void; preview?: boolean }) {
  return <View style={s.featureCard}>
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${preview ? 'مشاهده پیش‌نمایش' : 'باز کردن'} ${item.title}`} style={({ pressed }) => [s.featureImageWrap, pressed && s.pressed]}>
      {item.image ? <Image source={item.image} style={s.featureImage} accessibilityLabel={item.title} /> : <View style={s.fallbackArt}><AppIcon name="headphones" size={72} color={theme.colors.tealTint} /></View>}
      <View style={s.imageShade} />
      <View style={s.imageBadge}><AppIcon name="headphones" size={13} color={theme.colors.coralDeep} /><Text style={s.badgeText}>{preview ? 'ویترین شنوک' : 'منتشرشده در شنوک'}</Text></View>
      <View style={s.featureOverline}><Text style={s.overlineText}>{preview ? 'پیش‌نمایش' : 'پیشنهاد برای شنیدن'}</Text><View style={s.liveDot} /></View>
    </Pressable>
    <View style={s.featureBottom}>
      <Pressable onPress={onPress} accessibilityRole="button" style={s.featureCopy}><Text style={s.featureTitle}>{item.title}</Text><Text style={s.featureSubtitle}>{item.subtitle}</Text></Pressable>
      <RoundButton icon={preview ? 'plus' : 'chevron-left'} label={`${preview ? 'درباره' : 'باز کردن'} ${item.title}`} onPress={onPress} style={s.featureMore} />
    </View>
  </View>;
});

export const TopicCard = React.memo(function TopicCard({ title, detail, icon, color, image, onPress }: { title: string; detail: string; icon: AppIconName; color: string; image?: ImageSourcePropType; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [s.topicCard, pressed && s.pressed]}>
    <View style={[s.topicArtwork, { backgroundColor: color }]}>{image ? <Image source={image} style={s.topicImage} /> : <View style={s.topicInner}><AppIcon name={icon} color="#FFFFFF" size={29} /></View>}</View>
    <Text numberOfLines={2} style={s.topicTitle}>{title}</Text><Text numberOfLines={1} style={s.topicDetail}>{detail}</Text>
  </Pressable>;
});

export const PodcastCard = React.memo(function PodcastCard({ title, subtitle, image, badge, footer, onPress, width = 272 }: {
  title: string; subtitle: string; image?: ImageSourcePropType; badge?: string; footer: string; onPress: () => void; width?: number;
}) {
  return <View style={[s.podcastCard, { width }]}>
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`باز کردن ${title}`} style={({ pressed }) => [s.podcastImageWrap, pressed && s.pressed]}>
      {image ? <Image source={image} style={s.podcastImage} accessibilityLabel={title} /> : <View style={s.fallbackArt}><AppIcon name="headphones" size={56} color={theme.colors.tealTint} /></View>}
      {badge ? <View style={s.podcastBadge}><AppIcon name="sparkles" size={12} color="#FFFFFF" /><Text style={s.podcastBadgeText}>{badge}</Text></View> : null}
    </Pressable>
    <View style={s.podcastCopy}><Text style={s.podcastTitle} numberOfLines={2}>{title}</Text><Text style={s.podcastSubtitle} numberOfLines={1}>{subtitle}</Text>
      <View style={s.podcastFooter}><View style={s.footerIcon}><AppIcon name="headphones" size={12} color={theme.colors.coralDeep} /></View><Text style={s.footerText}>{footer}</Text><AppIcon name="chevron-left" color={theme.colors.muted} size={15} /></View>
    </View>
    <RoundButton icon="arrow-left" label={`مشاهده ${title}`} onPress={onPress} accent style={s.podcastPlay} />
  </View>;
});

export const EditorialBanner = React.memo(function EditorialBanner({ item, onPress }: { item: EditorialItem; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`مشاهده پیش‌نمایش ${item.title}`} style={({ pressed }) => [s.editorialBanner, pressed && s.pressed]}><Image source={item.image} style={s.bannerImage} accessibilityLabel={item.title} /><View style={s.bannerCaption}><Text style={s.bannerTitle}>{item.title}</Text><AppIcon name="arrow-left" color={theme.colors.ink} size={18} /></View></Pressable>;
});

export const RankedRow = React.memo(function RankedRow({ rank, title, subtitle, image, detail, preview = false, onPress }: { rank: number; title: string; subtitle: string; image?: ImageSourcePropType; detail: string; preview?: boolean; onPress: () => void }) {
  const tint = rank === 1 ? theme.colors.coralDeep : theme.colors.teal;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${persianNumber(rank)}. ${title}`} style={({ pressed }) => [s.rankedCard, pressed && s.pressed]}>
    <View style={s.rankedMain}><Text numberOfLines={1} style={[s.rank, { color: tint }]}>{persianNumber(String(rank).padStart(2, '0'))}</Text>
      {image ? <Image source={image} style={s.rankImage} accessibilityLabel={title} /> : <View style={[s.rankImage, s.rankFallback]}><AppIcon name="headphones" color={theme.colors.teal} /></View>}
      <View style={s.rankCopy}><Text style={s.rankTitle} numberOfLines={2}>{title}</Text><Text style={s.rankSubtitle} numberOfLines={1}>{subtitle}</Text></View>
      <View style={[s.rankArrow, { backgroundColor: rank === 1 ? theme.colors.coral : theme.colors.tealTint }]}><AppIcon name="chevron-left" size={22} color={rank === 1 ? '#FFFFFF' : theme.colors.teal} /></View>
    </View>
    <View style={s.rankFooter}><AppIcon name={preview ? 'info' : 'user'} color={tint} size={13} /><Text style={[s.rankDetail, { color: tint }]}>{detail}</Text><Text style={s.rankTag}>{preview ? 'پیش‌نمایش' : 'صفحه منتشرشده'}</Text></View>
  </Pressable>;
});

export const PreviewListRow = React.memo(function PreviewListRow({ item, onPress }: { item: EditorialItem; onPress: () => void }) {
  const category = homeCategories.find((value) => value.id === item.category)!;
  return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.previewRow, pressed && s.pressed]}><Image source={item.image} style={s.rankImage} /><View style={s.rankCopy}><Text style={s.rankTitle}>{item.title}</Text><Text style={s.rankSubtitle}>{category.title} · پیش‌نمایش</Text></View><AppIcon name="chevron-left" color={theme.colors.muted} size={20} /></Pressable>;
});

const s = StyleSheet.create({
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  roundButton: { width: 44, height: 44, minWidth: 44, minHeight: 44, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surfaceRaised, justifyContent: 'center', alignItems: 'center' },
  roundAccent: { backgroundColor: theme.colors.coralDeep, ...theme.elevation.sm },
  sectionHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16 },
  headingCopy: { flex: 1 }, headingTitle: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  headingIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: theme.colors.coralTint, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontFamily: theme.fontBold, fontSize: 18, lineHeight: 30, textAlign: 'right', color: theme.colors.ink, flexShrink: 1 },
  sectionSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', color: theme.colors.muted, marginTop: 3 },
  sectionAction: { minHeight: 44, flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingLeft: 2 },
  actionLabel: { fontFamily: theme.fontBold, fontSize: 11, color: theme.colors.coralDeep },
  categoryTile: { width: '47.5%', minHeight: 82, flexDirection: 'row-reverse', alignItems: 'center', gap: 9, paddingVertical: 12, paddingHorizontal: 11, borderRadius: theme.radius.card, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line },
  categoryIcon: { height: 43, width: 43, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, categoryCopy: { flex: 1, minWidth: 0 },
  categoryTitle: { fontFamily: theme.fontBold, fontSize: 12, lineHeight: 23, color: theme.colors.ink, textAlign: 'right' },
  categoryDetail: { fontFamily: theme.fontRegular, fontSize: 11, lineHeight: 19, textAlign: 'right', color: theme.colors.muted },
  featureCard: { borderRadius: theme.radius.panel, padding: 10, backgroundColor: theme.colors.tealDeep, borderWidth: 1, borderColor: theme.colors.tealDeep, ...homeShadow },
  featureImageWrap: { height: 222, borderRadius: theme.radius.card, overflow: 'hidden', backgroundColor: theme.colors.surfaceRaised }, featureImage: { height: '100%', width: '100%', resizeMode: 'cover' },
  imageShade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 50, backgroundColor: '#1C1B1B18' },
  imageBadge: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFFF2', borderRadius: 30, paddingVertical: 5, paddingHorizontal: 10 }, badgeText: { fontFamily: theme.fontBold, fontSize: 11, color: theme.colors.ink },
  featureOverline: { position: 'absolute', top: 12, right: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#FFFFFFF2' },
  overlineText: { fontFamily: theme.fontRegular, fontSize: 11, color: theme.colors.muted }, liveDot: { width: 5, height: 5, backgroundColor: theme.colors.coral, borderRadius: 3 },
  featureBottom: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 6, paddingTop: 16, paddingBottom: 10 }, featureCopy: { flex: 1, minHeight: 44 },
  featureTitle: { fontFamily: theme.fontBold, fontSize: 19, lineHeight: 31, color: theme.colors.onTeal, textAlign: 'right' },
  featureSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', color: theme.colors.tealTint, marginTop: 4 }, featureMore: { width: 44, height: 44, backgroundColor: theme.colors.coralTint },
  topicCard: { width: 110, alignItems: 'center', paddingBottom: 3 }, topicArtwork: { width: 80, height: 80, borderRadius: theme.radius.card, alignItems: 'center', justifyContent: 'center', marginBottom: 9, overflow: 'hidden' }, topicInner: { width: 49, height: 49, borderRadius: 18, backgroundColor: '#FFFFFF22', alignItems: 'center', justifyContent: 'center' }, topicImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  topicTitle: { fontFamily: theme.fontBold, fontSize: 12, textAlign: 'center', color: theme.colors.ink }, topicDetail: { fontFamily: theme.fontRegular, fontSize: 11, color: theme.colors.muted, textAlign: 'center', marginTop: 4 },
  podcastCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.card, padding: 10, borderWidth: 1, borderColor: theme.colors.line, ...homeShadow, marginBottom: 7 }, podcastImageWrap: { height: 163, borderRadius: theme.radius.md, overflow: 'hidden' }, podcastImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  fallbackArt: { flex: 1, backgroundColor: theme.colors.tealDeep, alignItems: 'center', justifyContent: 'center' },
  podcastBadge: { position: 'absolute', right: 8, top: 9, backgroundColor: theme.colors.coralDeep, borderRadius: 20, flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4 }, podcastBadgeText: { fontFamily: theme.fontRegular, fontSize: 11, color: '#FFFFFF' },
  podcastCopy: { paddingHorizontal: 3, paddingTop: 15 }, podcastTitle: { fontFamily: theme.fontBold, fontSize: 14, lineHeight: 25, textAlign: 'right', color: theme.colors.ink }, podcastSubtitle: { fontFamily: theme.fontRegular, fontSize: 12, lineHeight: 22, textAlign: 'right', color: theme.colors.muted, marginTop: 3 },
  podcastFooter: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, borderTopWidth: 1, borderTopColor: theme.colors.line, marginTop: 9, paddingTop: 9, paddingBottom: 1 }, footerIcon: { backgroundColor: theme.colors.errorTint, borderRadius: 12, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }, footerText: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, flex: 1, textAlign: 'right' },
  podcastPlay: { position: 'absolute', top: 141, left: 22, width: 44, height: 44 },
  editorialBanner: { width: 285, borderRadius: theme.radius.card, overflow: 'hidden', backgroundColor: theme.colors.surfaceRaised, marginBottom: 4 }, bannerImage: { height: 163, width: '100%', resizeMode: 'cover' }, bannerCaption: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: theme.colors.tealTint, padding: 12 }, bannerTitle: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, flex: 1, textAlign: 'right', color: theme.colors.ink },
  rankedCard: { padding: 14, backgroundColor: theme.colors.surface, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.colors.line, marginBottom: 11 }, rankedMain: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }, rank: { width: 36, flexShrink: 0, fontSize: 20, fontFamily: theme.fontBold, fontVariant: ['tabular-nums'], textAlign: 'center' }, rankImage: { width: 61, height: 66, resizeMode: 'cover', borderRadius: 16 }, rankFallback: { backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' }, rankCopy: { flex: 1, minWidth: 0 }, rankTitle: { fontFamily: theme.fontBold, fontSize: 13, lineHeight: 23, textAlign: 'right', color: theme.colors.ink }, rankSubtitle: { fontFamily: theme.fontRegular, fontSize: 11, lineHeight: 20, color: theme.colors.muted, textAlign: 'right', marginTop: 2 }, rankArrow: { width: 38, height: 38, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rankFooter: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, borderTopWidth: 1, borderTopColor: theme.colors.line, marginTop: 11, paddingTop: 9 }, rankDetail: { fontFamily: theme.fontRegular, flex: 1, fontSize: 11, textAlign: 'right' }, rankTag: { fontFamily: theme.fontRegular, color: theme.colors.muted, fontSize: 11, lineHeight: 20 },
  previewRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.sm, padding: 11, marginBottom: 10 },
});
