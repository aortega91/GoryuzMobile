import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** zena EYE_STYLE_ICONS — the same eye with something added on top. */
  eyeStyle?: string;
}

/** Every style starts from the same open eye. */
function EyeStyleIcon({
  size = 24, color = '#000000', strokeWidth = 2, eyeStyle = 'natural',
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
      <Path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5z" />
      <Circle cx="12" cy="12" r="2.5" />
      {eyeStyle === 'liner' && <Path d="M4.5 9.5c3-2.5 12-2.5 15 0" strokeWidth={strokeWidth * 1.25} />}
      {eyeStyle === 'cat-eye' && <Path d="M19 9.5l3-3" strokeWidth={strokeWidth * 1.25} />}
      {eyeStyle === 'smokey' && (
        <>
          <Path d="M4 8.5h16" opacity={0.75} />
          <Path d="M5.5 6h13" opacity={0.4} />
        </>
      )}
    </Svg>
  );
}

export default EyeStyleIcon;
