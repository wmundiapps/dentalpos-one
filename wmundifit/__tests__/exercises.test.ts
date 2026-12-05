import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/exercises/catalog';
import { MUSCLE_COLOR, MUSCLE_IDS, MUSCLE_LABEL, MUSCLE_SEGMENTS } from '../src/exercises/muscles';
import { ageBandOf, buildWorkout, recommend, workoutSeconds } from '../src/exercises/recommend';
import { AGE_BANDS, GOALS, JOINTS, LEVELS } from '../src/exercises/types';

const principal = EXERCISES.filter((e) => e.phase === 'principal');

describe('catálogo de exercícios', () => {
  it('tem pelo menos 48 exercícios', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(48);
  });

  it('ids únicos e campos obrigatórios preenchidos', () => {
    const ids = EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of EXERCISES) {
      expect(e.name.length).toBeGreaterThan(3);
      expect(e.description.length).toBeGreaterThan(20);
      expect(e.steps.length).toBeGreaterThanOrEqual(3);
      expect(e.safety.length).toBeGreaterThanOrEqual(2);
      expect(e.muscles.primary.length).toBeGreaterThan(0);
      expect(e.ageBands.length).toBeGreaterThan(0);
      expect(e.goals.length).toBeGreaterThan(0);
      expect(e.levels.length).toBeGreaterThan(0);
      expect(e.sets).toBeGreaterThan(0);
      expect(e.workSec).toBeGreaterThan(0);
      expect(e.restSec).toBeGreaterThan(0);
      expect(e.reps !== undefined || e.holdSec !== undefined || e.phase !== 'principal' || e.workSec >= 30).toBe(true);
    }
  });

  it('poses completas, finitas e dentro do quadro', () => {
    for (const e of EXERCISES) {
      for (const k of ['a', 'b'] as const) {
        for (const j of JOINTS) {
          const pt = e.pose[k][j];
          expect(pt, `${e.id}.${k}.${j}`).toBeDefined();
          expect(pt).toHaveLength(2);
          for (const v of pt) {
            expect(Number.isFinite(v)).toBe(true);
            expect(v).toBeGreaterThanOrEqual(-5);
            expect(v).toBeLessThanOrEqual(105);
          }
        }
      }
      expect(JSON.stringify(e.pose.a)).not.toBe(JSON.stringify(e.pose.b));
    }
  });

  it('músculos com rótulo, cor distinta e segmentos', () => {
    const colors = MUSCLE_IDS.map((m) => MUSCLE_COLOR[m]);
    expect(new Set(colors).size).toBe(MUSCLE_IDS.length);
    for (const m of MUSCLE_IDS) {
      expect(MUSCLE_LABEL[m]).toBeTruthy();
      expect(MUSCLE_SEGMENTS[m].length).toBeGreaterThan(0);
    }
    for (const e of EXERCISES) {
      for (const m of [...e.muscles.primary, ...e.muscles.secondary]) expect(MUSCLE_IDS).toContain(m);
    }
  });

  it('cada faixa etária, objetivo e nível tem pelo menos 8 exercícios principais', () => {
    for (const b of AGE_BANDS) expect(principal.filter((e) => e.ageBands.includes(b)).length, b).toBeGreaterThanOrEqual(8);
    for (const g of GOALS) expect(principal.filter((e) => e.goals.includes(g)).length, g).toBeGreaterThanOrEqual(8);
    for (const l of LEVELS) expect(principal.filter((e) => e.levels.includes(l)).length, l).toBeGreaterThanOrEqual(8);
  });

  it('cada faixa tem aquecimento e volta à calma', () => {
    for (const b of AGE_BANDS) {
      expect(EXERCISES.some((e) => e.phase === 'aquecimento' && e.ageBands.includes(b))).toBe(true);
      expect(EXERCISES.some((e) => e.phase === 'volta-calma' && e.ageBands.includes(b))).toBe(true);
    }
  });

  it('textos sem promessa de resultado', () => {
    const banned = /(garant|milagr|cura\b|emagreça \d|perca \d)/i;
    for (const e of EXERCISES) {
      expect(banned.test([e.description, ...e.steps, ...e.safety].join(' ')), e.id).toBe(false);
    }
  });
});

describe('ageBandOf', () => {
  it('classifica as faixas e os limites', () => {
    expect(ageBandOf(10)).toBe('10-17');
    expect(ageBandOf(17)).toBe('10-17');
    expect(ageBandOf(18)).toBe('18-39');
    expect(ageBandOf(39)).toBe('18-39');
    expect(ageBandOf(40)).toBe('40-59');
    expect(ageBandOf(59)).toBe('40-59');
    expect(ageBandOf(60)).toBe('60-80');
    expect(ageBandOf(80)).toBe('60-80');
  });
  it('lança erro fora de 10 a 80', () => {
    expect(() => ageBandOf(9)).toThrow();
    expect(() => ageBandOf(81)).toThrow();
    expect(() => ageBandOf(NaN)).toThrow();
  });
});

describe('recommend', () => {
  it('sempre devolve exercícios da faixa, em todas as combinações', () => {
    for (const age of [10, 15, 17, 18, 30, 45, 62, 80]) {
      for (const goal of GOALS) {
        for (const level of LEVELS) {
          const list = recommend({ age, goal, level });
          expect(list.length, `${age} ${goal} ${level}`).toBeGreaterThanOrEqual(6);
          for (const e of list) expect(e.ageBands).toContain(ageBandOf(age));
        }
      }
    }
  });
  it('menores de 18 anos não recebem nível de competição', () => {
    for (const goal of GOALS) {
      const a = recommend({ age: 15, goal, level: 'competicao' }).map((e) => e.id);
      const b = recommend({ age: 15, goal, level: 'definir-corpo' }).map((e) => e.id);
      expect(a).toEqual(b);
    }
  });
  it('60 a 80 anos não recebem flexão forte de coluna nem saltos', () => {
    const ids = new Set<string>();
    for (const goal of GOALS) for (const level of LEVELS) recommend({ age: 70, goal, level }).forEach((e) => ids.add(e.id));
    for (const bad of ['abdominal-curto', 'agachamento-salto', 'saltos-leves', 'burpee-adaptado']) expect(ids.has(bad)).toBe(false);
  });
});

describe('buildWorkout', () => {
  it('cabe no tempo e tem aquecimento, parte principal e volta à calma', () => {
    for (const age of [10, 16, 25, 50, 80]) {
      for (const minutes of [10, 20, 30, 45, 60, 90]) {
        for (const goal of GOALS) {
          for (const level of LEVELS) {
            const w = buildWorkout({ age, goal, level, minutes });
            expect(workoutSeconds(w), `${age} ${minutes} ${goal} ${level}`).toBeLessThanOrEqual(minutes * 60);
            expect(workoutSeconds(w)).toBeGreaterThan(minutes * 60 * 0.5);
            expect(w[0].phase).toBe('aquecimento');
            expect(w[w.length - 1].phase).toBe('volta-calma');
            expect(w.some((i) => i.phase === 'principal')).toBe(true);
            for (const i of w) {
              expect(i.sets).toBeGreaterThanOrEqual(1);
              expect(i.exercise.ageBands).toContain(ageBandOf(age));
            }
          }
        }
      }
    }
  });
  it('funciona com 10 e 80 anos e recusa 9 e 81', () => {
    expect(buildWorkout({ age: 10, goal: 'bem-estar', level: 'bem-estar', minutes: 30 }).length).toBeGreaterThan(3);
    expect(buildWorkout({ age: 80, goal: 'sarcopenia', level: 'bem-estar', minutes: 30 }).length).toBeGreaterThan(3);
    expect(() => buildWorkout({ age: 9, goal: 'fit', level: 'bem-estar', minutes: 30 })).toThrow();
    expect(() => buildWorkout({ age: 81, goal: 'fit', level: 'bem-estar', minutes: 30 })).toThrow();
  });
  it('níveis maiores têm mais séries e menos descanso; menores de 18 não passam de definir-corpo', () => {
    const sum = (age: number, level: 'bem-estar' | 'definir-corpo' | 'competicao') =>
      buildWorkout({ age, goal: 'fortalecimento', level, minutes: 60 }).filter((i) => i.phase === 'principal');
    const avgSets = (l: ReturnType<typeof sum>) => l.reduce((t, i) => t + i.sets, 0) / l.length;
    const avgRest = (l: ReturnType<typeof sum>) => l.reduce((t, i) => t + i.restSec, 0) / l.length;
    expect(avgSets(sum(30, 'competicao'))).toBeGreaterThanOrEqual(avgSets(sum(30, 'definir-corpo')));
    expect(avgSets(sum(30, 'definir-corpo'))).toBeGreaterThanOrEqual(avgSets(sum(30, 'bem-estar')));
    expect(avgRest(sum(30, 'competicao'))).toBeLessThan(avgRest(sum(30, 'bem-estar')));
    const teen = buildWorkout({ age: 15, goal: 'fit', level: 'competicao', minutes: 60 });
    const teenDc = buildWorkout({ age: 15, goal: 'fit', level: 'definir-corpo', minutes: 60 });
    expect(teen.map((i) => [i.exercise.id, i.sets, i.restSec])).toEqual(teenDc.map((i) => [i.exercise.id, i.sets, i.restSec]));
    expect(Math.max(...teen.map((i) => i.sets))).toBeLessThanOrEqual(3);
  });
  it('recusa duração inválida', () => {
    expect(() => buildWorkout({ age: 30, goal: 'fit', level: 'bem-estar', minutes: 0 })).toThrow();
  });
});
