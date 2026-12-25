import { astryxDesign, font } from './design-system/tokens';

// AstryxDesign theme — the single source of visual truth for Shenok.
// Color names and values match the shipped Stitch-inspired design so the
// current look is preserved; new tokens (onPrimary, tealDeep, errorTint,
// type scale, elevation presets, motion) formalize it system-wide.
export const theme = {
  name: astryxDesign.name,
  version: astryxDesign.version,
  direction: astryxDesign.direction,
  fonts: astryxDesign.fonts,

  colors: {
    // Surface
    background: astryxDesign.colors.background,
    surface: astryxDesign.colors.surface,
    surfaceSoft: astryxDesign.colors.surfaceSoft,
    surfaceRaised: astryxDesign.colors.surfaceRaised,

    // Ink
    ink: astryxDesign.colors.ink,
    inkSoft: astryxDesign.colors.inkSoft,
    muted: astryxDesign.colors.muted,

    // Lines
    line: astryxDesign.colors.line,

    // Brand (shipped palette, unchanged)
    coral: astryxDesign.colors.coral,
    coralDeep: astryxDesign.colors.coralDeep,
    coralTint: astryxDesign.colors.coralTint,
    teal: astryxDesign.colors.teal,
    tealDeep: astryxDesign.colors.tealDeep,
    tealTint: astryxDesign.colors.tealTint,

    // Semantic
    error: astryxDesign.colors.error,
    errorTint: astryxDesign.colors.errorTint,
    white: astryxDesign.colors.white,

    // Overlays
    overlayBackdrop: astryxDesign.colors.overlayBackdrop,
    overlayScrim: astryxDesign.colors.overlayScrim,

    // Contrast
    onPrimary: astryxDesign.colors.onPrimary,
    onTeal: astryxDesign.colors.onTeal,
  },

  radius: astryxDesign.radius,
  spacing: astryxDesign.spacing,

  type: astryxDesign.type,
  weight: astryxDesign.weight,

  elevation: astryxDesign.elevation,
  motion: astryxDesign.motion,
  layout: astryxDesign.layout,

  // Font-family helpers used by StyleSheet and components directly.
  fontRegular: font('regular'),
  fontBold: font('bold'),
} as const;

export type Theme = typeof theme;
