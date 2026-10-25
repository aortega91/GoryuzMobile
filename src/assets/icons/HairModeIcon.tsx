import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** zena HAIR_MODE_ICONS — hairstyle, beard or both. */
  mode?: string;
}

function HairModeIcon({
  size = 24, color = '#000000', strokeWidth = 2, mode = 'hair',
}: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {mode === 'hair' && (
        <>
          <Path d="M5 13a7 7 0 0 1 14 0" />
          <Path d="M5 13v4M19 13v4" />
          <Path d="M9 19.5h6" />
        </>
      )}
      {mode === 'beard' && (
        <>
          <Path d="M7 5v6a5 5 0 0 0 10 0V5" />
          <Path d="M7 11c0 5 2.2 8.5 5 8.5s5-3.5 5-8.5" />
          <Path d="M10 13.5h4" />
        </>
      )}
      {mode === 'both' && (
        <>
          <Path d="M5 11a7 7 0 0 1 14 0" />
          <Path d="M6.5 11c0 5.5 2.5 9 5.5 9s5.5-3.5 5.5-9" />
          <Path d="M10 14.5h4" />
        </>
      )}
    </Svg>
  );
}

export default HairModeIcon;
