import commonColors from '@theme/commonColors';
import { Theme, getCommonTheme } from '@theme/index';
import { BrandPalette, withAlpha } from '@theme/palettes';

// Gems are a fixed purple in every palette, like the TopBar's gem badge.
export interface AdsTheme extends Theme {
  ads: {
    sheetBackground: string;
    title: string;
    text: string;
    gemTint: string;
    gemInk: string;
    cardBackground: string;
    pipEmpty: string;
    ctaBackground: string;
    ctaText: string;
    link: string;
  };
}

export function getAdsTheme(palette: BrandPalette): AdsTheme {
  const common = getCommonTheme(palette);
  if (palette.dark) {
    return {
      ...common,
      ads: {
        sheetBackground: commonColors.darkCard,
        title: commonColors.white,
        text: withAlpha(commonColors.white, 0.65),
        gemTint: commonColors.gemTintDark,
        gemInk: commonColors.gemInkDark,
        cardBackground: commonColors.darkCard,
        pipEmpty: withAlpha(commonColors.white, 0.1),
        ctaBackground: commonColors.gemInkDark,
        ctaText: commonColors.gemTintDark,
        link: palette.accent[400],
      },
    };
  }
  return {
    ...common,
    ads: {
      sheetBackground: commonColors.white,
      title: palette.primary,
      text: commonColors.grayDark,
      gemTint: commonColors.gemTint,
      gemInk: commonColors.gemInk,
      cardBackground: commonColors.white,
      pipEmpty: commonColors.grayLight,
      ctaBackground: commonColors.gemInk,
      ctaText: commonColors.white,
      link: palette.accent[700],
    },
  };
}
