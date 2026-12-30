// AstryxDesign — design system for Shenok mobile.
// Shared tokens preserve the warm Stitch-inspired identity while keeping
// screens, components and sheets visually consistent.
//
// Layout note: Shenok is a Persian (RTL) app. Row layouts use 'row-reverse'
// and text uses textAlign: 'right' unless a field explicitly opts out.
export const astryxDesign = {
  name: 'AstryxDesign',
  version: '1.1.0',
  direction: 'rtl' as const,

  fonts: {
    regular: 'Vazirmatn',
    bold: 'VazirmatnBold',
  } as const,

  // Warm paper, deep teal and terracotta keep text and actions distinct.
  colors: {
    // Surface
    background: '#F5F1EA', // app canvas / sheet backgrounds
    surface: '#FFFFFF', // cards, inputs, dock
    surfaceSoft: '#EDE8DE', // secondary surfaces, disabled/quiet states
    surfaceRaised: '#DFE6E1', // elevated containers

    // Ink
    ink: '#192F31', // primary text
    inkSoft: '#405553', // secondary text
    muted: '#52625A', // readable on both warm and cool tinted surfaces

    // Lines
    line: '#D6D0C5', // neutral hairlines and borders; errors use the semantic color

    // Brand
    coral: '#C74325', // accessible with white labels
    coralDeep: '#A3321D', // primary emphasis
    coralTint: '#F8DBCD', // primary soft background
    onPrimary: '#FFFFFF', // text/icon on coral

    teal: '#205A61', // secondary brand
    tealDeep: '#123F46', // secondary emphasis
    tealTint: '#D9EDE9', // secondary soft background
    onTeal: '#FFFFFF', // text/icon on teal

    error: '#BA1A1A', // destructive text and icons
    errorTint: '#FFF0EB', // error soft background

    white: '#FFFFFF',

    // Overlay
    overlayBackdrop: '#251E195C', // modal backdrop
    overlayScrim: 'rgba(23, 36, 38, 0.28)', // image overlay shade
  } as const,

  // Border radius
  radius: {
    xs: 8,
    sm: 12,
    md: 16,
    card: 22,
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
    page: 20, // default horizontal page padding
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
    sm: {
      shadowColor: '#462314',
      shadowOpacity: 0.04,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 1,
    },
    md: {
      shadowColor: '#462314',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    lg: {
      shadowColor: '#462314',
      shadowOpacity: 0.09,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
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
