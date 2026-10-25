import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** zena HAIR_TEXTURE_ICONS — three strands, waviness growing from straight to afro. */
  texture?: string;
}

function HairTextureIcon({
  size = 24, color = '#000000', strokeWidth = 2, texture = 'straight',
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
      {texture === 'straight' && <Path d="M7 3v18M12 3v18M17 3v18" />}
      {texture === 'wavy' && (
        <>
          <Path d="M7 3c-1.6 3 1.6 6 0 9s1.6 6 0 9" />
          <Path d="M12 3c-1.6 3 1.6 6 0 9s1.6 6 0 9" />
          <Path d="M17 3c-1.6 3 1.6 6 0 9s1.6 6 0 9" />
        </>
      )}
      {texture === 'curly' && (
        <>
          <Path d="M7 3c-2.5 1.5 2.5 3 0 4.5S4.5 12 7 13.5s2.5 3 0 4.5 2.5 3 0 3" />
          <Path d="M15 3c-2.5 1.5 2.5 3 0 4.5S12.5 12 15 13.5s2.5 3 0 4.5 2.5 3 0 3" />
        </>
      )}
      {texture === 'afro' && (
        <>
          <Circle cx="12" cy="10" r="7" />
          <Circle cx="8" cy="8" r="2" />
          <Circle cx="15" cy="7.5" r="2" />
          <Circle cx="12" cy="13" r="2" />
          <Path d="M9 18.5h6" />
        </>
      )}
    </Svg>
  );
}

export default HairTextureIcon;
