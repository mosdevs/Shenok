// رنگ‌ها و تناسب‌ها از طرح Spotify Podcasts و تایپوگرافی فارسی وزیرمتن.
export const astryxDesign = {
  name: 'ShenokPodcasts',
  version: '3.0.0',
  direction: 'rtl' as const,

  fonts: {
    regular: 'Vazirmatn',
    bold: 'VazirmatnBold',
  } as const,

  colors: {
    canvas: '#121212',
    background: '#121212',
    surface: '#181818',
    surfaceSoft: '#242424',
    surfaceRaised: '#2A2A2A',
    ink: '#FFFFFF',
    inkSoft: '#E8E8E8',
    muted: '#A7A7A7',
    line: '#303030',
    accent: '#1ED760',
    link: '#1ED760',
    accentTint: '#163B24',
    onPrimary: '#07140B',
    secondary: '#B3B3B3',
    heading: '#FFFFFF',
    panel: '#202020',
    onTeal: '#07140B',
    error: '#FF9FAE',
    errorTint: '#48252F',
    white: '#FFFFFF',
    overlayBackdrop: '#000000CC',
    overlayScrim: '#00000080',
  } as const,

  // Border radius
  radius: {
    xs: 4,
    sm: 6,
    md: 8,
    card: 8,
    panel: 12,
    pill: 999,
  } as const,

  // Spacing scale
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    page: 16, // default horizontal page padding
  } as const,

  // Typography scale (font sizes in px; line heights are unitless ratios)
  type: {
    xs: { fontSize: 10, lineHeight: 16 },
    sm: { fontSize: 11, lineHeight: 17 },
    base: { fontSize: 12, lineHeight: 19 },
    md: { fontSize: 13, lineHeight: 20 },
    text: { fontSize: 15, lineHeight: 24 },
    lg: { fontSize: 17, lineHeight: 26 },
    heading: { fontSize: 19, lineHeight: 31 },
    title: { fontSize: 22, lineHeight: 34 },
    display: { fontSize: 26, lineHeight: 40 },
  } as const,

  // Font weights
  weight: {
    regular: '400',
    medium: '600',
    semibold: '700',
    bold: '800',
  } as const,

  // Elevation presets
  elevation: {
    none: {},
    sm: {},
    md: {},
    lg: {},
  } as const,

  // Motion
  motion: {
    fast: 150,
    normal: 250,
    slow: 350,
    pressScale: 0.97,
    pressOpacity: 0.72,
  } as const,

  // Layout constants
  layout: {
    maxContentWidth: 680, // centered content max width
    dockHeight: 76,
    headerHeight: 67,
    sheetMaxHeight: '86%',
    sheetRadius: 30,
  } as const,
} as const;

// Convenience: resolve a font family stack
export function font(family: keyof typeof astryxDesign.fonts): string {
  return astryxDesign.fonts[family];
}
