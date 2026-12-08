import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/exercises/catalog';
import { MUSCLE_SEGMENTS, type SegmentId } from '../src/exercises/muscles';
import type { MuscleId } from '../src/exercises/types';

function segmentMuscles(primary: MuscleId[], secondary: MuscleId[]) {
  const map = new Map<SegmentId, { m: MuscleId; main: boolean }[]>();
  const add = (m: MuscleId, main: boolean) => {
    for (const sg of MUSCLE_SEGMENTS[m]) {
      const l = map.get(sg) ?? [];
      if (l.length < 2 && !l.some((x) => x.m === m)) l.push({ m, main });
      map.set(sg, l);
    }
  };
  primary.forEach((m) => add(m, true));
  secondary.forEach((m) => add(m, false));
  return map;
}
import { buildRealFigure } from '../src/exercises/realFigure';

describe('boneco realista', () => {
  for (const sex of ['masculino', 'feminino'] as const) {
    it(`gera formas válidas para todos os exercícios (${sex})`, () => {
      for (const e of CATALOG) {
        for (const pose of [e.pose.a, e.pose.b]) {
          const prims = buildRealFigure(pose, sex, segmentMuscles(e.muscles.primary, e.muscles.secondary), e.muscles.primary, e.muscles.secondary);
          expect(prims.length).toBeGreaterThan(20);
          const ids = new Set(prims.filter((p) => p.t !== 'path').map((p) => (p as { id: string }).id));
          for (const p of prims) {
            if (p.t === 'path') {
              expect(p.d).not.toMatch(/NaN|undefined/);
              if (p.clip) expect(ids.has(p.clip)).toBe(true);
              if (p.fill?.startsWith('url(#')) expect(ids.has(p.fill.slice(5, -1))).toBe(true);
            }
          }
        }
      }
    });
  }
});
