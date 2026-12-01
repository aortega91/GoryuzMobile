import commonColors, { tailwindHues } from '@theme/commonColors';
import { Theme, getCommonTheme } from '@theme/index';
import { BrandPalette, withAlpha } from '@theme/palettes';

const g = tailwindHues.gray;

/** One colour pair (background + text) for a chip or a notice. */
export interface ToneColors {
  background: string;
  text: string;
  border: string;
}

/**
 * Círculo tokens — zena `CircleView` / `ContractCard` / `BankSheet` at phone
 * width: white `rounded-3xl` sections on the page, gray-50 tiles inside them,
 * accent for the code and actions, emerald / amber / red for states.
 */
export interface CircleTheme extends Theme {
  circle: {
    background: string;
    headerTitle: string;
    headerSubtitle: string;

    bottomBarBackground: string;
    bottomBarBorder: string;
    bottomBarActive: string;
    bottomBarInactive: string;

    sectionBackground: string;
    sectionBorder: string;
    tileBackground: string;
    divider: string;

    textPrimary: string;
    textSecondary: string;
    textMuted: string;

    accent: string;
    accentSoftBackground: string;
    accentSoftBorder: string;
    accentSoftText: string;

    buttonPrimary: string;
    buttonPrimaryText: string;
    buttonMuted: string;
    buttonMutedText: string;

    inputBackground: string;
    inputBorder: string;
    inputText: string;
    inputPlaceholder: string;
    inputLabel: string;

    success: ToneColors;
    warning: ToneColors;
    danger: ToneColors;
    pending: ToneColors;

    progressTrack: string;
    progressFill: string;
    dashedBorder: string;
    imagePlaceholder: string;
    loader: string;
    modalBackground: string;
    signaturePadBackground: string;
    signatureInk: string;

    // Código tab — zena's solid accent card (`bg-accent-600 dark:bg-accent-800`)
    codeCardBackground: string;
    codeCardText: string;
    codeCardTextSoft: string;
    codeCardButton: string;
    codeCardLinkRow: string;
    codeCardShareBackground: string;
    codeCardShareIcon: string;
  };
}

function buildCircleLight(palette: BrandPalette): CircleTheme {
  const accent600 = palette.accent[600];
  return {
    ...getCommonTheme(palette),
    circle: {
      background: commonColors.offWhite,
      headerTitle: palette.primary,
      headerSubtitle: commonColors.grayDark,

      bottomBarBackground: commonColors.white,
      bottomBarBorder: commonColors.grayLight,
      bottomBarActive: accent600,
      bottomBarInactive: g[400],

      sectionBackground: commonColors.white,
      sectionBorder: g[100],
      tileBackground: g[50],
      divider: g[100],

      textPrimary: g[900],
      textSecondary: g[500],
      textMuted: g[400],

      accent: accent600,
      accentSoftBackground: palette.accent[50],
      accentSoftBorder: palette.accent[100],
      accentSoftText: palette.accent[700],

      buttonPrimary: accent600,
      buttonPrimaryText: commonColors.white,
      buttonMuted: g[100],
      buttonMutedText: g[700],

      inputBackground: g[50],
      inputBorder: g[200],
      inputText: g[900],
      inputPlaceholder: g[400],
      inputLabel: g[700],

      success: {
        background: tailwindHues.emerald[50],
        text: tailwindHues.emerald[700],
        border: tailwindHues.emerald[200],
      },
      warning: {
        background: tailwindHues.amber[50],
        text: tailwindHues.amber[700],
        border: tailwindHues.amber[200],
      },
      danger: {
        background: tailwindHues.red[50],
        text: tailwindHues.red[600],
        border: tailwindHues.red[200],
      },
      pending: { background: g[100], text: g[600], border: g[200] },

      progressTrack: g[100],
      progressFill: accent600,
      dashedBorder: g[300],
      imagePlaceholder: g[100],
      loader: g[400],
      modalBackground: commonColors.white,
      signaturePadBackground: commonColors.white,
      signatureInk: g[900],

      codeCardBackground: accent600,
      codeCardText: commonColors.white,
      codeCardTextSoft: withAlpha(commonColors.white, 0.7),
      codeCardButton: withAlpha(commonColors.white, 0.15),
      codeCardLinkRow: withAlpha(commonColors.white, 0.1),
      codeCardShareBackground: commonColors.white,
      codeCardShareIcon: palette.accent[700],
    },
  };
}

function buildCircleDark(palette: BrandPalette): CircleTheme {
  const { accentDefault } = palette;
  return {
    ...getCommonTheme(palette),
    circle: {
      background: commonColors.darkSurface,
      headerTitle: commonColors.offWhite,
      headerSubtitle: commonColors.gray,

      bottomBarBackground: commonColors.darkCard,
      bottomBarBorder: commonColors.darkBorder,
      bottomBarActive: accentDefault,
      bottomBarInactive: g[500],

      sectionBackground: commonColors.darkCard,
      sectionBorder: commonColors.darkBorder,
      tileBackground: withAlpha(g[900], 0.5),
      divider: commonColors.darkBorder,

      textPrimary: commonColors.white,
      textSecondary: g[400],
      textMuted: g[500],

      accent: accentDefault,
      accentSoftBackground: withAlpha(palette.accent[900], 0.3),
      accentSoftBorder: palette.accent[800],
      accentSoftText: palette.accent[300],

      buttonPrimary: accentDefault,
      buttonPrimaryText: commonColors.white,
      buttonMuted: g[700],
      buttonMutedText: g[200],

      inputBackground: g[900],
      inputBorder: g[700],
      inputText: commonColors.white,
      inputPlaceholder: g[500],
      inputLabel: g[300],

      success: {
        background: withAlpha(tailwindHues.emerald[900], 0.3),
        text: tailwindHues.emerald[300],
        border: tailwindHues.emerald[900],
      },
      warning: {
        background: withAlpha(tailwindHues.amber[900], 0.3),
        text: tailwindHues.amber[200],
        border: tailwindHues.amber[900],
      },
      danger: {
        background: withAlpha(tailwindHues.red[900], 0.3),
        text: tailwindHues.red[400],
        border: tailwindHues.red[900],
      },
      pending: { background: g[700], text: g[300], border: g[600] },

      progressTrack: g[700],
      progressFill: accentDefault,
      dashedBorder: g[600],
      imagePlaceholder: g[700],
      loader: g[500],
      modalBackground: commonColors.darkCard,
      // The pad stays white in dark mode too (zena): ink must read on paper.
      signaturePadBackground: commonColors.white,
      signatureInk: g[900],

      codeCardBackground: palette.accent[800],
      codeCardText: commonColors.white,
      codeCardTextSoft: withAlpha(commonColors.white, 0.7),
      codeCardButton: withAlpha(commonColors.white, 0.15),
      codeCardLinkRow: withAlpha(commonColors.white, 0.1),
      codeCardShareBackground: commonColors.white,
      codeCardShareIcon: palette.accent[700],
    },
  };
}

export function getCircleTheme(palette: BrandPalette): CircleTheme {
  return palette.dark ? buildCircleDark(palette) : buildCircleLight(palette);
}
