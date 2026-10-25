import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /**
   * zena NailDesignModal's nail-shape SVGs. Unlike the Lucide-style icons they
   * keep the default sharp joins, as in zena, so square and coffin read crisp.
   */
  shape?: string;
}

function NailShapeIcon({
  size = 24, color = '#000000', strokeWidth = 2, shape = 'almond',
}: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
    >
      {shape === 'almond' && <Path d="M12 2C7 8 7 15 7 15c0 2.8 2.2 5 5 5s5-2.2 5-5c0 0 0-7-5-13z" />}
      {shape === 'stiletto' && <Path d="M12 2L7 15c0 2.8 2.2 5 5 5s5-2.2 5-5L12 2z" />}
      {shape === 'square' && <Path d="M7 6v9c0 2.8 2.2 5 5 5s5-2.2 5-5V6H7z" />}
      {shape === 'coffin' && <Path d="M9 2h6l2 9v4c0 2.8-2.2 5-5 5s-5-2.2-5-5v-4L9 2z" />}
    </Svg>
  );
}

export default NailShapeIcon;
