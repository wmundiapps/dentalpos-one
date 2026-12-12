import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';
import { useTheme } from '../ui/theme';
import { BODY_NEUTRAL, MUSCLE_COLOR, MUSCLE_SEGMENTS, type SegmentId } from './muscles';
import { describeMuscles, MuscleLegend } from './MuscleLegend';
import { JOINTS, type Accessory, type Exercise, type MuscleId, type Point, type Pose } from './types';

interface Props {
  exercise: Exercise;
  size?: number;
  paused?: boolean;
  /** Mostra a legenda dos músculos (padrão: sim). */
  legend?: boolean;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function blendPose(a: Pose, b: Pose, k: number): Pose {
  const r = {} as Pose;
  for (const j of JOINTS) r[j] = [lerp(a[j][0], b[j][0], k), lerp(a[j][1], b[j][1], k)] as Point;
  return r;
}

type Seg = { from: Point; to: Point; w: number };

/** Extremidades de cada segmento do boneco para uma pose. */
export function segmentsOf(p: Pose): Record<SegmentId, Seg> {
  const mid: Point = [(p.neck[0] + p.hip[0]) / 2, (p.neck[1] + p.hip[1]) / 2];
  return {
    ombros: { from: p.shL, to: p.shR, w: 5 },
    'tronco-alto': { from: p.neck, to: mid, w: 10 },
    'tronco-baixo': { from: mid, to: p.hip, w: 10 },
    'braco-esq': { from: p.shL, to: p.elL, w: 5.5 },
    'braco-dir': { from: p.shR, to: p.elR, w: 5.5 },
    'antebraco-esq': { from: p.elL, to: p.haL, w: 4.5 },
    'antebraco-dir': { from: p.elR, to: p.haR, w: 4.5 },
    'coxa-esq': { from: p.hip, to: p.knL, w: 7 },
    'coxa-dir': { from: p.hip, to: p.knR, w: 7 },
    'perna-esq': { from: p.knL, to: p.ftL, w: 5.5 },
    'perna-dir': { from: p.knR, to: p.ftR, w: 5.5 },
  };
}

/** Até dois músculos por segmento: principais primeiro, depois os de apoio. */
export function segmentMuscles(primary: MuscleId[], secondary: MuscleId[]): Map<SegmentId, { m: MuscleId; main: boolean }[]> {
  const map = new Map<SegmentId, { m: MuscleId; main: boolean }[]>();
  const add = (m: MuscleId, main: boolean) => {
    for (const s of MUSCLE_SEGMENTS[m]) {
      const l = map.get(s) ?? [];
      if (l.length < 2 && !l.some((x) => x.m === m)) l.push({ m, main });
      map.set(s, l);
    }
  };
  primary.forEach((m) => add(m, true));
  secondary.forEach((m) => add(m, false));
  return map;
}

export function AccessoryShape({ acc, pose, line }: { acc?: Accessory; pose: Pose; line: string }) {
  if (!acc) return null;
  const sw = 1.6;
  switch (acc) {
    case 'cadeira':
      return (
        <G stroke={line} strokeWidth={sw} strokeLinecap="round">
          <Line x1={28} y1={70} x2={54} y2={70} />
          <Line x1={28} y1={46} x2={28} y2={70} />
          <Line x1={30} y1={70} x2={30} y2={92} />
          <Line x1={52} y1={70} x2={52} y2={92} />
        </G>
      );
    case 'parede':
      return <Line x1={90} y1={4} x2={90} y2={92} stroke={line} strokeWidth={3} strokeLinecap="round" />;
    case 'degrau':
      return <Rect x={58} y={82} width={28} height={10} fill="none" stroke={line} strokeWidth={sw} />;
    case 'elastico-maos':
      return <Line x1={pose.haL[0]} y1={pose.haL[1]} x2={pose.haR[0]} y2={pose.haR[1]} stroke="#E0483E" strokeWidth={1.4} strokeDasharray="2 1.5" />;
    case 'elastico-pe':
      return (
        <G stroke="#E0483E" strokeWidth={1.4} strokeDasharray="2 1.5">
          <Line x1={pose.ftL[0]} y1={pose.ftL[1]} x2={pose.haL[0]} y2={pose.haL[1]} />
          <Line x1={pose.ftR[0]} y1={pose.ftR[1]} x2={pose.haR[0]} y2={pose.haR[1]} />
        </G>
      );
    case 'elastico-frente':
      return (
        <G>
          <Line x1={pose.haL[0]} y1={pose.haL[1]} x2={92} y2={pose.haL[1]} stroke="#E0483E" strokeWidth={1.4} strokeDasharray="2 1.5" />
          <Circle cx={92} cy={pose.haL[1]} r={2} fill={line} />
        </G>
      );
    case 'elastico-atras':
      return (
        <G>
          <Line x1={pose.haL[0]} y1={pose.haL[1]} x2={8} y2={pose.haL[1]} stroke="#E0483E" strokeWidth={1.4} strokeDasharray="2 1.5" />
          <Circle cx={8} cy={pose.haL[1]} r={2} fill={line} />
        </G>
      );
  }
}

/** Boneco de articulações que alterna entre a pose A e a pose B, destacando os músculos trabalhados. */
export function ExerciseFigure({ exercise, size = 280, paused = false, legend = true }: Props) {
  const t = useTheme();
  const isDark = t.dark;
  const neutral = isDark ? BODY_NEUTRAL.dark : BODY_NEUTRAL.light;
  const joint = isDark ? '#8FA0B0' : '#5C6B7A';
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

  const pose = useMemo(() => blendPose(exercise.pose.a, exercise.pose.b, k), [exercise, k]);
  const segs = segmentsOf(pose);
  const colored = useMemo(
    () => segmentMuscles(exercise.muscles.primary, exercise.muscles.secondary),
    [exercise],
  );
  const order = Object.keys(segs) as SegmentId[];
  const line = isDark ? '#6F8091' : '#8493A3';

  const label =
    `${exercise.name}. Boneco em movimento, alternando entre duas posições. ${exercise.description} ` +
    describeMuscles(exercise.muscles.primary, exercise.muscles.secondary);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox="-5 -5 110 110" importantForAccessibility="no-hide-descendants">
        <Rect x={-5} y={-5} width={110} height={110} fill={t.card} rx={4} />
        <Line x1={0} y1={92.5} x2={100} y2={92.5} stroke={t.line} strokeWidth={1} />
        <AccessoryShape acc={exercise.accessory} pose={pose} line={line} />
        {/* corpo neutro */}
        <Line x1={pose.neck[0]} y1={pose.neck[1]} x2={pose.head[0]} y2={pose.head[1]} stroke={neutral} strokeWidth={3} strokeLinecap="round" />
        {order.map((id) => (
          <Line
            key={`n-${id}`}
            x1={segs[id].from[0]} y1={segs[id].from[1]} x2={segs[id].to[0]} y2={segs[id].to[1]}
            stroke={neutral} strokeWidth={segs[id].w} strokeLinecap="round"
          />
        ))}
        <Circle cx={pose.head[0]} cy={pose.head[1]} r={6.5} fill={neutral} />
        {/* músculos trabalhados */}
        {order.map((id) => {
          const ms = colored.get(id);
          if (!ms || !ms.length) return null;
          const s = segs[id];
          return (
            <G key={`c-${id}`}>
              <Line
                x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]}
                stroke={MUSCLE_COLOR[ms[0].m]} strokeWidth={s.w + 1.5} strokeLinecap="round"
                opacity={ms[0].main ? 1 : 0.7}
              />
              {ms[1] && (
                <Line
                  x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]}
                  stroke={MUSCLE_COLOR[ms[1].m]} strokeWidth={Math.max(2, s.w * 0.45)} strokeLinecap="round"
                  opacity={ms[1].main ? 1 : 0.8}
                />
              )}
            </G>
          );
        })}
        {/* articulações */}
        {[pose.elL, pose.elR, pose.knL, pose.knR, pose.hip].map((p, i) => (
          <Circle key={i} cx={p[0]} cy={p[1]} r={1.5} fill={joint} />
        ))}
      </Svg>
      {legend && <MuscleLegend primary={exercise.muscles.primary} secondary={exercise.muscles.secondary} />}
    </View>
  );
}

export default ExerciseFigure;
