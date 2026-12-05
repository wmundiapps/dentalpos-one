import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

export type IconName = 'home' | 'heart' | 'dumbbell' | 'chart' | 'user';
export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && (<><Path {...p} d="M3 11l9-8 9 8" /><Path {...p} d="M5 10v10h5v-6h4v6h5V10" /></>)}
      {name === 'heart' && <Path {...p} d="M12 21s-8-5.3-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.7-8 11-8 11z" />}
      {name === 'dumbbell' && (<><Path {...p} d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12" /></>)}
      {name === 'chart' && (<><Path {...p} d="M3 20h18" /><Path {...p} d="M5 16l4-5 4 3 6-8" /><Circle cx="19" cy="6" r="1.3" fill={color} /></>)}
      {name === 'user' && (<><Circle {...p} cx="12" cy="8" r="4" /><Path {...p} d="M4 21c0-4 3.5-6 8-6s8 2 8 6" /></>)}
    </Svg>
  );
}
