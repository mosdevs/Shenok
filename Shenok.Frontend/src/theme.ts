import { astryxDesign, font } from './design-system/tokens';

// AstryxDesign theme — the single source of visual truth for Shenok.
// All screens resolve the same Persian typography and semantic palette.
export const theme = {
  name: astryxDesign.name,
  version: astryxDesign.version,
  direction: astryxDesign.direction,
  fonts: astryxDesign.fonts,

  colors: astryxDesign.colors,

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
