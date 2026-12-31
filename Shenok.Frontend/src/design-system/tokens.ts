// ابعاد بر اساس فریم‌های ۳۶۰ پیکسلی فیگما با کنتراست مناسب متن فارسی.
export const astryxDesign = {
  name: 'AstryxDesign',
  version: '2.0.0',
  direction: 'rtl' as const,

  fonts: {
    regular: 'Vazirmatn',
    bold: 'VazirmatnBold',
  } as const,

  colors: {
    canvas: '#16171B',
    background: '#23262B',
    surface: '#282C30',
    surfaceSoft: '#1F2226',
    surfaceRaised: '#353A40',
    ink: '#FAFBFF',
    inkSoft: '#DBE0E7',
    muted: '#B6BEC8',
    line: '#3B4149',
    accent: '#26ABF7',
    link: '#75CEFF',
    accentTint: '#193A50',
    onPrimary: '#071923',
    secondary: '#8CDAF6',
    heading: '#FFFFFF',
    panel: '#2D3239',
    onTeal: '#101820',
    error: '#FF9FAE',
    errorTint: '#48252F',
    white: '#FFFFFF',
    overlayBackdrop: '#07090CCE',
    overlayScrim: '#080B1080',
  } as const,

  // Border radius
  radius: {
    xs: 8,
    sm: 12,
    md: 16,
    card: 24,
    panel: 28,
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
    sm: { boxShadow: '3px 4px 9px #0B0D115C, -3px -3px 8px #59646F33' },
    md: { boxShadow: '6px 7px 15px #0B0D1170, -5px -5px 14px #59646F38' },
    lg: { boxShadow: '9px 11px 22px #090B1080, -7px -7px 20px #59646F45' },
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
    dockHeight: 64,
    headerHeight: 67,
    sheetMaxHeight: '86%',
    sheetRadius: 30,
  } as const,
} as const;

// Convenience: resolve a font family stack
export function font(family: keyof typeof astryxDesign.fonts): string {
  return astryxDesign.fonts[family];
}
