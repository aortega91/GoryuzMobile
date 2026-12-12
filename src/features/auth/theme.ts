import commonColors from '@theme/commonColors';
import { Theme, getCommonTheme } from '@theme/index';
import { BrandPalette, withAlpha } from '@theme/palettes';

// ─── Auth module theme tokens ─────────────────────────────────────────────────
//
// Loading uses the drawer's brand panel (palette.primary + white logo).
// Login is an editorial screen: a photo on top that fades into a near-black
// background, with the brand's sand accent. It is shown before the user picks
// a theme and the copy sits on the photo, so both variants share one dark look
// on purpose; each token still has a light and a dark entry, so a light login
// only needs new values here.

export interface AuthTheme extends Theme {
  auth: {
    /** Loading screen background — the drawer's background */
    heroBackground: string;
    /** Logo on the loading screen */
    heroTitle: string;

    /** Login background; the photo fades into it */
    loginBackground: string;
    /** Brand pill over the photo */
    loginPillBackground: string;
    loginWordmark: string;
    /** Sand accent: logo, second headline line, pillar icons */
    loginAccent: string;
    /** First headline line */
    loginHeadline: string;
    /** Pillar cards */
    loginPillarBackground: string;
    loginPillarBorder: string;
    loginPillarTitle: string;
    loginPillarText: string;
    /** Google button — Google's neutral (white) style */
    googleButtonBackground: string;
    googleButtonText: string;
    /** Terms / privacy line */
    finePrint: string;
    link: string;
    errorText: string;
  };
}

function loginTokens() {
  return {
    loginBackground: commonColors.editorialBlack,
    loginPillBackground: withAlpha(commonColors.editorialBlack, 0.55),
    loginWordmark: commonColors.white,
    loginAccent: commonColors.sand,
    loginHeadline: commonColors.white,
    loginPillarBackground: withAlpha(commonColors.white, 0.06),
    loginPillarBorder: withAlpha(commonColors.white, 0.12),
    loginPillarTitle: commonColors.white,
    loginPillarText: withAlpha(commonColors.white, 0.7),
    googleButtonBackground: commonColors.white,
    googleButtonText: commonColors.googleText,
    finePrint: withAlpha(commonColors.white, 0.62),
    link: commonColors.sandLight,
    errorText: commonColors.errorSoft,
  };
}

// ─── Light variant ────────────────────────────────────────────────────────────
function buildAuthLight(palette: BrandPalette): AuthTheme {
  return {
    ...getCommonTheme(palette),
    auth: {
      heroBackground: palette.primary,
      heroTitle: commonColors.white,
      ...loginTokens(),
    },
  };
}

// ─── Dark variant ─────────────────────────────────────────────────────────────
function buildAuthDark(palette: BrandPalette): AuthTheme {
  return {
    ...getCommonTheme(palette),
    auth: {
      heroBackground: palette.primary,
      heroTitle: commonColors.white,
      ...loginTokens(),
    },
  };
}

export function getAuthTheme(palette: BrandPalette): AuthTheme {
  return palette.dark ? buildAuthDark(palette) : buildAuthLight(palette);
}
