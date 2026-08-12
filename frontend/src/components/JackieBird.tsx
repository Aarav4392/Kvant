import React from "react";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

type Props = { size?: number };

/** Jackie — the red bird mascot. Shared by the header, tutor and auth screens. */
export function JackieBird({ size = 36 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* Body */}
      <Ellipse cx="45" cy="50" rx="28" ry="24" fill="#E53935" />
      {/* Head */}
      <Circle cx="60" cy="38" r="20" fill="#E53935" />
      {/* Wing */}
      <Ellipse cx="35" cy="52" rx="15" ry="10" fill="#C62828" />
      {/* Tail feathers */}
      <Path d="M18 45 L5 35 L8 48 Z" fill="#C62828" />
      <Path d="M18 50 L3 50 L8 55 Z" fill="#E53935" />
      <Path d="M18 55 L5 65 L10 55 Z" fill="#C62828" />
      {/* Beak */}
      <Path d="M78 38 L92 42 L78 46 Z" fill="#FFB300" />
      {/* Eye */}
      <Circle cx="70" cy="35" r="4" fill="#1A1A2E" />
      <Circle cx="71" cy="34" r="1.5" fill="white" />
      {/* Belly highlight */}
      <Ellipse cx="48" cy="55" rx="12" ry="10" fill="#EF5350" />
    </Svg>
  );
}
