import { CircleTheme, getCircleTheme } from '@features/circle/theme';
import useActiveThemePalette from './useActiveThemePalette';

function useCircleTheme(): CircleTheme {
  const palette = useActiveThemePalette();
  return getCircleTheme(palette);
}

export default useCircleTheme;
