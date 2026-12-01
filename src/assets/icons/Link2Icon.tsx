import React from 'react';
import Svg, { Line, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

function Link2Icon({ size = 24, color = '#000000', strokeWidth = 2 }: IconProps) {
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
      <Path d="M9 17H7A5 5 0 0 1 7 7h2" />
      <Path d="M15 7h2a5 5 0 1 1 0 10h-2" />
      <Line x1="8" x2="16" y1="12" y2="12" />
    </Svg>
  );
}

export default Link2Icon;
