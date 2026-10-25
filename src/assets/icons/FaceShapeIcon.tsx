import React from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** zena FACE_SHAPE_ICONS — the jaw and forehead width is what differs. */
  shape?: string;
}

function FaceShapeIcon({
  size = 24, color = '#000000', strokeWidth = 2, shape = 'oval',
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
      {shape === 'oval' && <Ellipse cx="12" cy="12" rx="6" ry="8.5" />}
      {shape === 'round' && <Circle cx="12" cy="12" r="7.5" />}
      {shape === 'square' && <Path d="M5 6.5h14v8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-8z" />}
      {shape === 'heart' && (
        <>
          <Path d="M5 7.5h14v4c0 4.5-3.2 8.5-7 8.5s-7-4-7-8.5v-4z" />
          <Path d="M5 7.5c2.5-1.5 4.5-1.5 7 0 2.5-1.5 4.5-1.5 7 0" />
        </>
      )}
      {shape === 'long' && <Ellipse cx="12" cy="12" rx="4.5" ry="9.5" />}
    </Svg>
  );
}

export default FaceShapeIcon;
