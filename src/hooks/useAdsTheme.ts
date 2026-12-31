import { AdsTheme, getAdsTheme } from '@features/ads/theme';
import useActiveThemePalette from './useActiveThemePalette';

function useAdsTheme(): AdsTheme {
  const palette = useActiveThemePalette();
  return getAdsTheme(palette);
}

export default useAdsTheme;
