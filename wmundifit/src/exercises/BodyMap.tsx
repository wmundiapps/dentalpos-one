import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { dark, useTheme } from '../ui/theme';
import { MUSCLE_COLOR } from './muscles';
import { describeMuscles, MuscleLegend } from './MuscleLegend';
import type { MuscleId } from './types';

type Shape =
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number }
  | { k: 'r'; x: number; y: number; w: number; h: number }
  | { k: 'p'; pts: string };

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ k: 'e', cx, cy, rx, ry });
const r = (x: number, y: number, w: number, h: number): Shape => ({ k: 'r', x, y, w, h });
const p = (pts: string): Shape => ({ k: 'p', pts });
const pair = (cx: number, cy: number, rx: number, ry: number, dx: number): Shape[] => [e(50 - dx, cy, rx, ry), e(50 + dx, cy, rx, ry)];

/** Regiões de cada músculo na gravura (quadro 0..100 por vista). */
export const REGIONS: Record<MuscleId, { front?: Shape[]; back?: Shape[] }> = {
  peitoral: { front: pair(0, 31, 6.5, 4.5, 7) },
  deltoide: { front: pair(0, 27, 4.5, 4.5, 20), back: pair(0, 27, 4.5, 4.5, 20) },
  biceps: { front: pair(0, 38, 3.2, 7, 23) },
  triceps: { back: pair(0, 38, 3.2, 7, 23) },
  antebraco: { front: pair(0, 53, 3, 7, 26), back: pair(0, 53, 3, 7, 26) },
  abdomen: { front: [r(45, 37, 10, 18)] },
  obliquos: { front: pair(0, 46, 3, 8, 10), back: pair(0, 47, 2.5, 6, 15) },
  lombar: { back: [r(44, 47, 12, 10)] },
  'core-profundo': { front: [r(40, 45, 20, 12)], back: [r(41, 45, 18, 14)] },
  dorsal: { back: pair(0, 42, 6, 8, 10) },
  trapezio: { front: [p('44,22 50,20 56,22 60,25 40,25')], back: [p('50,20 58,24 62,27 50,37 38,27 42,24')] },
  romboides: { back: [r(44, 31, 12, 9)] },
  gluteos: { back: pair(0, 63, 6, 5.5, 6) },
  abdutores: { front: pair(0, 60, 2.5, 5, 14), back: pair(0, 60, 2.5, 4, 13) },
  adutores: { front: pair(0, 70, 2, 8, 5) },
  quadriceps: { front: pair(0, 72, 4, 11, 10) },
  'posterior-coxa': { back: pair(0, 76, 4, 10, 9) },
  'flexores-quadril': { front: pair(0, 60, 3.5, 4, 7) },
  panturrilha: { front: pair(0, 90, 3, 6, 9), back: pair(0, 89, 4, 8, 9) },
};

function ShapeEl({ s, fill, stroke, opacity, dash }: { s: Shape; fill: string; stroke: string; opacity: number; dash?: string }) {
  const common = { fill, stroke, strokeWidth: 0.7, opacity, strokeDasharray: dash };
  if (s.k === 'e') return <Ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...common} />;
  if (s.k === 'r') return <Rect x={s.x} y={s.y} width={s.w} height={s.h} rx={2.5} {...common} />;
  return <Polygon points={s.pts} {...common} />;
}

function Silhouette({ fill }: { fill: string }) {
  return (
    <G>
      <Line x1={50} y1={16} x2={50} y2={24} stroke={fill} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={50} cy={10} r={7} fill={fill} />
      <Polygon points="31,24 69,24 65,40 63,58 37,58 35,40" fill={fill} stroke={fill} strokeWidth={3} strokeLinejoin="round" />
      <Line x1={30} y1={27} x2={25} y2={44} stroke={fill} strokeWidth={7} strokeLinecap="round" />
      <Line x1={25} y1={44} x2={23} y2={60} stroke={fill} strokeWidth={6} strokeLinecap="round" />
      <Line x1={70} y1={27} x2={75} y2={44} stroke={fill} strokeWidth={7} strokeLinecap="round" />
      <Line x1={75} y1={44} x2={77} y2={60} stroke={fill} strokeWidth={6} strokeLinecap="round" />
      <Line x1={42} y1={58} x2={40} y2={80} stroke={fill} strokeWidth={11} strokeLinecap="round" />
      <Line x1={40} y1={80} x2={40} y2={98} stroke={fill} strokeWidth={8} strokeLinecap="round" />
      <Line x1={58} y1={58} x2={60} y2={80} stroke={fill} strokeWidth={11} strokeLinecap="round" />
      <Line x1={60} y1={80} x2={60} y2={98} stroke={fill} strokeWidth={8} strokeLinecap="round" />
    </G>
  );
}

interface Props {
  muscles: { primary: MuscleId[]; secondary: MuscleId[] };
  size?: number;
}

/** Gravura esquemática frente/costas com os músculos do exercício em cores diferentes. */
export function BodyMap({ muscles, size = 300 }: Props) {
  const t = useTheme();
  const isDark = t === dark;
  const neutral = isDark ? '#2A3744' : '#DCE3EA';
  const outline = isDark ? '#0B1117' : '#FFFFFF';
  const sec = muscles.secondary.filter((m) => !muscles.primary.includes(m));
  const layers: { m: MuscleId; main: boolean }[] = [
    ...sec.map((m) => ({ m, main: false })),
    ...muscles.primary.map((m) => ({ m, main: true })),
  ];
  const draw = (view: 'front' | 'back') =>
    layers.flatMap(({ m, main }) =>
      (REGIONS[m][view] ?? []).map((s, i) => (
        <ShapeEl
          key={`${view}-${m}-${i}`} s={s} fill={MUSCLE_COLOR[m]} stroke={outline}
          opacity={main ? 0.95 : 0.6} dash={m === 'core-profundo' ? '1.5 1' : undefined}
        />
      )),
    );
  const label = `Mapa do corpo, de frente e de costas. ${describeMuscles(muscles.primary, muscles.secondary)}`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size * 0.58} viewBox="0 0 200 116" importantForAccessibility="no-hide-descendants">
        <G>
          <Silhouette fill={neutral} />
          {draw('front')}
        </G>
        <G transform="translate(100,0)">
          <Silhouette fill={neutral} />
          {draw('back')}
        </G>
        <Line x1={100} y1={4} x2={100} y2={100} stroke={t.line} strokeWidth={0.5} />
        <SvgText x={50} y={110} fontSize={6} fill={t.sub} textAnchor="middle">Frente</SvgText>
        <SvgText x={150} y={110} fontSize={6} fill={t.sub} textAnchor="middle">Costas</SvgText>
      </Svg>
      <MuscleLegend primary={muscles.primary} secondary={muscles.secondary} />
    </View>
  );
}

export default BodyMap;
