import commonColors from '@theme/commonColors';
import { Theme, getCommonTheme } from '@theme/index';
import { BrandPalette, withAlpha } from '@theme/palettes';

// ─── Auth module theme tokens ─────────────────────────────────────────────────
//
// The login reuses the app's own vocabulary so it doesn't feel like a different
// product: the brand panel is the drawer header (palette.primary, white logo,
// accent tagline), the feature tiles are Home's action cards, and the surface is
// the same background every module sits on.

export interface AuthTheme extends Theme {
  auth: {
    /** Screen background (same surface as the modules) */
    background: string;
    /** Brand panel at the top — the drawer's background */
    heroBackground: string;
    /** Hairline under the brand panel (only visible on the dark theme) */
    heroBorder: string;
    /** Logo, wordmark and headline on the brand panel */
    heroTitle: string;
    /** Lead copy on the brand panel */
    heroBody: string;
    /** "ZENITH OF STYLE" — the drawer's subtitle colour */
    heroTagline: string;
    /** Feature tile (Home action card) */
    tileBackground: string;
    tileBorder: string;
    tileIconBackground: string;
    tileIcon: string;
    tileText: string;
    /** Google button — Google's neutral style */
    googleButtonBackground: string;
    googleButtonBorder: string;
    googleButtonText: string;
    /** Terms / privacy line */
    finePrint: string;
    link: string;
    errorText: string;
  };
}

// ─── Light variant ────────────────────────────────────────────────────────────
function buildAuthLight(palette: BrandPalette): AuthTheme {
  return {
    ...getCommonTheme(palette),
    auth: {
      background: commonColors.offWhite,
      heroBackground: palette.primary,
      heroBorder: 'transparent',
      heroTitle: commonColors.white,
      heroBody: 'rgba(255,255,255,0.72)',
      heroTagline: palette.accentDefault,
      tileBackground: commonColors.white,
      tileBorder: commonColors.grayLight,
      tileIconBackground: palette.accent[100],
      tileIcon: palette.accent[600],
      tileText: palette.primary,
      googleButtonBackground: commonColors.white,
      googleButtonBorder: commonColors.grayLight,
      googleButtonText: '#1F1F1F',
      finePrint: commonColors.grayDark,
      link: palette.accent[600],
      errorText: commonColors.errorRed,
    },
  };
}

// ─── Dark variant ─────────────────────────────────────────────────────────────
function buildAuthDark(palette: BrandPalette): AuthTheme {
  return {
    ...getCommonTheme(palette),
    auth: {
      background: commonColors.darkSurface,
      heroBackground: palette.primary,
      heroBorder: commonColors.darkBorder,
      heroTitle: commonColors.white,
      heroBody: 'rgba(255,255,255,0.65)',
      heroTagline: palette.accentDefault,
      tileBackground: commonColors.darkCard,
      tileBorder: commonColors.darkBorder,
      tileIconBackground: withAlpha(palette.accentDefault, 0.15),
      tileIcon: palette.accentDefault,
      tileText: commonColors.white,
      googleButtonBackground: commonColors.white,
      googleButtonBorder: commonColors.darkBorder,
      googleButtonText: '#1F1F1F',
      finePrint: commonColors.gray,
      link: palette.accentDefault,
      errorText: '#FF6B6B',
    },
  };
}

export function getAuthTheme(palette: BrandPalette): AuthTheme {
  return palette.dark ? buildAuthDark(palette) : buildAuthLight(palette);
}
