import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../ui/theme';
import { AccessoryShape, blendPose, segmentMuscles } from './ExerciseFigure';
import { describeMuscles, MuscleLegend } from './MuscleLegend';
import { buildRealFigure, type BodySex } from './realFigure';
import type { Exercise } from './types';

interface Props { exercise: Exercise; sex: BodySex; size?: number; paused?: boolean }

/** Boneco realista (anatomia com músculos expostos) que alterna entre a pose A e a pose B. */
export function RealFigure({ exercise, sex, size = 280, paused = false }: Props) {
  const t = useTheme();
  const [k, setK] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const phaseRef = useRef(0);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduceMotion(!!v)).catch(() => {});
    return () => { alive = false; };
  }, []);
  const stopped = paused || reduceMotion;
  const cycleMs = exercise.holdSec ? 3600 : 2400;
  useEffect(() => {
    if (stopped) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      phaseRef.current = (phaseRef.current + (now - last) / cycleMs) % 1;
      last = now;
      setK(0.5 - 0.5 * Math.cos(2 * Math.PI * phaseRef.current));
    }, 40);
    return () => clearInterval(id);
  }, [stopped, cycleMs]);

  const colored = useMemo(() => segmentMuscles(exercise.muscles.primary, exercise.muscles.secondary), [exercise]);
  const pose = useMemo(() => blendPose(exercise.pose.a, exercise.pose.b, k), [exercise, k]);
  const prims = useMemo(
    () => buildRealFigure(pose, sex, colored, exercise.muscles.primary, exercise.muscles.secondary, 'rf'),
    [pose, sex, colored, exercise],
  );
  const line = t.dark ? '#6F8091' : '#8493A3';
  const label =
    `${exercise.name}. Boneco realista ${sex}, em movimento, alternando entre duas posições. ${exercise.description} ` +
    describeMuscles(exercise.muscles.primary, exercise.muscles.secondary);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox="-5 -5 110 110" importantForAccessibility="no-hide-descendants">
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
        <Rect x={-5} y={-5} width={110} height={110} fill={t.card} rx={4} />
        <Line x1={0} y1={92.5} x2={100} y2={92.5} stroke={t.line} strokeWidth={1} />
        <AccessoryShape acc={exercise.accessory} pose={pose} line={line} />
        <G>
          {prims.map((p, i) =>
            p.t === 'path' ? (
              <Path
                key={i} d={p.d} fill={p.fill ?? 'none'} stroke={p.stroke} strokeWidth={p.sw} opacity={p.op}
                clipPath={p.clip ? `url(#${p.clip})` : undefined} strokeLinejoin="round" strokeLinecap="round"
                strokeDasharray={p.dash}
              />
            ) : null,
          )}
        </G>
      </Svg>
      <MuscleLegend primary={exercise.muscles.primary} secondary={exercise.muscles.secondary} />
    </View>
  );
}
