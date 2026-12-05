import React from 'react';
import Svg, { Polyline } from 'react-native-svg';

export function Waveform({ data, color, width = 320, height = 120 }: { data: number[]; color: string; width?: number; height?: number }) {
  if (data.length < 2) return <Svg width={width} height={height} />;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height / 2 - v * (height / 2 - 6)}`).join(' ');
  return (
    <Svg width={width} height={height} accessibilityLabel="Onda do pulso em tempo real">
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
}
