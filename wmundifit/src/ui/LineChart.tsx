import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Polyline, Line, Circle, Text as SText } from 'react-native-svg';
import { Point } from '../vitals/stats';
import { useTheme } from './theme';

export function LineChart({ points, width, height = 180, bands, label, second }: {
  points: Point[]; width: number; height?: number; bands?: [number, number]; label: string; second?: boolean;
}) {
  const t = useTheme();
  if (points.length === 0) return <Text style={{ color: t.sub, padding: 16 }}>Sem medições neste período.</Text>;
  const all = points.flatMap((p) => [p.v1, ...(second && p.v2 != null ? [p.v2] : [])]);
  let lo = Math.min(...all, bands?.[0] ?? Infinity), hi = Math.max(...all, bands?.[1] ?? -Infinity);
  if (lo === hi) { lo -= 5; hi += 5; }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  const L = 34, R = 8, T = 8, B = 8, w = width - L - R, h = height - T - B;
  const x = (i: number) => L + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => T + h - ((v - lo) / (hi - lo)) * h;
  const poly = (sel: (p: Point) => number | null) => points.map((p, i) => (sel(p) == null ? null : `${x(i)},${y(sel(p) as number)}`)).filter(Boolean).join(' ');
  return (
    <View accessible accessibilityLabel={`Gráfico de ${label}. ${points.length} pontos. Último valor ${points[points.length - 1].v1}.`}>
      <Svg width={width} height={height}>
        {[lo + pad, (lo + hi) / 2, hi - pad].map((v, i) => (
          <React.Fragment key={i}>
            <Line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke={t.line} strokeWidth={1} />
            <SText x={2} y={y(v) + 4} fontSize={10} fill={t.sub}>{Math.round(v)}</SText>
          </React.Fragment>
        ))}
        {bands && <Line x1={L} x2={width - R} y1={y(bands[1])} y2={y(bands[1])} stroke={t.warn} strokeDasharray="4 4" />}
        <Polyline points={poly((p) => p.v1)} fill="none" stroke={t.accentText} strokeWidth={2.5} />
        {second && <Polyline points={poly((p) => p.v2)} fill="none" stroke={t.warn} strokeWidth={2.5} />}
        {points.map((p, i) => <Circle key={p.key} cx={x(i)} cy={y(p.v1)} r={3.5} fill={t.accentText} />)}
      </Svg>
    </View>
  );
}
