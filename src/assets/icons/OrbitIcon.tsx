import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

function OrbitIcon({ size = 24, color = '#000000', strokeWidth = 2 }: IconProps) {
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
      <Path d="M20.341 6.484A10 10 0 0 1 10.266 21.85" />
      <Path d="M3.659 17.516A10 10 0 0 1 13.74 2.152" />
      <Circle cx="12" cy="12" r="3" />
      <Circle cx="19" cy="5" r="2" />
      <Circle cx="5" cy="19" r="2" />
    </Svg>
  );
}

export default OrbitIcon;
