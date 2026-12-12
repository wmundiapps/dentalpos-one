import React, { memo, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../ui/theme';
import { buildAnatomy, type APrim, type Level, type Sex, type View as BodyView } from './anatomy';
import { describeMuscles, MuscleLegend } from './MuscleLegend';
import type { Exercise, MuscleId } from './types';

const El = memo(function El({ p, k }: { p: Extract<APrim, { t: 'path' }>; k: number }) {
  const op = p.pulse ? (p.op ?? 1) * (0.5 + 0.5 * k) : p.op;
  return (
    <Path d={p.d} fill={p.fill ?? 'none'} stroke={p.stroke} strokeWidth={p.sw} opacity={op}
      clipPath={p.clip ? `url(#${p.clip})` : undefined} strokeLinejoin="round" strokeLinecap="round" />
  );
});

interface Props { exercise: Exercise; sex: Sex; view: BodyView; size?: number; paused?: boolean; legend?: boolean }

/** Corpo humano anatômico (atlas) com os músculos do exercício acesos e pulsando. */
export function AnatomyFigure({ exercise, sex, view, size = 300, paused = false, legend = true }: Props) {
  const t = useTheme();
  const [k, setK] = useState(1);
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduce(!!v)).catch(() => {});
    return () => { alive = false; };
  }, []);
  const stopped = paused || reduce;
  useEffect(() => {
    if (stopped) return;
    const t0 = Date.now();
    const id = setInterval(() => setK(0.5 + 0.5 * Math.sin(((Date.now() - t0) / 1100) * Math.PI * 2)), 60);
    return () => clearInterval(id);
  }, [stopped]);

  const worked = useMemo(() => {
    const m = new Map<MuscleId, Level>();
    exercise.muscles.secondary.forEach((x) => m.set(x, 'aux'));
    exercise.muscles.primary.forEach((x) => m.set(x, 'main'));
    return m;
  }, [exercise]);
  const prims = useMemo(() => buildAnatomy({ view, sex, worked, prefix: 'an' }), [view, sex, worked]);

  const h = Math.round(size * 1.5), w = Math.round((h * 100) / 210);
  const label =
    `${exercise.name}. Corpo humano anatômico, ${view === 'frente' ? 'visto de frente' : 'visto de costas'}, ${sex}. ` +
    describeMuscles(exercise.muscles.primary, exercise.muscles.secondary);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: h + 12, alignItems: 'center', justifyContent: 'center', borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: t.primary, backgroundColor: '#03121A' }}>
        {/* segundo plano: placa com anel e brilho por trás do corpo */}
        <Svg width={size} height={h + 12} style={{ position: 'absolute', zIndex: 0 }} importantForAccessibility="no-hide-descendants">
          <Defs>
            <RadialGradient id="bgGlow" cx="50%" cy="48%" r="60%">
              <Stop offset="0" stopColor={t.primary} stopOpacity={0.55} />
              <Stop offset="0.6" stopColor={t.b} stopOpacity={0.22} />
              <Stop offset="1" stopColor="#03121A" stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={size} height={h + 12} fill="url(#bgGlow)" />
          <Circle cx={size / 2} cy={(h + 12) / 2} r={size * 0.46} fill="none" stroke={t.primary} strokeWidth={2.5} opacity={0.95} />
          <Circle cx={size / 2} cy={(h + 12) / 2} r={size * 0.34} fill="none" stroke={t.b} strokeWidth={2} opacity={0.8} />
          <Rect x={size * 0.22} y={h - 2} width={size * 0.56} height={5} rx={2.5} fill={t.primary} opacity={0.9} />
        </Svg>
        <Svg width={w} height={h} viewBox="0 0 100 210" style={{ position: 'relative', zIndex: 2 }} importantForAccessibility="no-hide-descendants">
          <Defs>
            {prims.map((p, i) =>
              p.t === 'grad' ? (
                <LinearGradient key={`d${i}`} id={p.id} gradientUnits="userSpaceOnUse" x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2}>
                  {p.stops.map(([o, c], j) => <Stop key={j} offset={o} stopColor={c} />)}
                </LinearGradient>
              ) : p.t === 'clip' ? (
                <ClipPath key={`d${i}`} id={p.id}><Path d={p.d} /></ClipPath>
              ) : null,
            )}
          </Defs>
          {prims.map((p, i) => (p.t === 'path' ? <El key={i} p={p} k={p.pulse ? k : 0} /> : null))}
        </Svg>
      </View>
      {legend && <MuscleLegend primary={exercise.muscles.primary} secondary={exercise.muscles.secondary} />}
    </View>
  );
}
