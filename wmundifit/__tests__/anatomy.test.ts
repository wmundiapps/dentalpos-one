import { describe, expect, it } from 'vitest';
import { buildAnatomy, bestView } from '../src/exercises/anatomy';
import { CATALOG } from '../src/exercises/catalog';
import type { MuscleId } from '../src/exercises/types';

describe('atlas anatômico', () => {
  it('gera formas válidas para todos os exercícios, nas duas vistas e sexos', () => {
    for (const e of CATALOG) for (const view of ['frente', 'costas'] as const) for (const sex of ['masculino', 'feminino'] as const) {
      const worked = new Map<MuscleId, 'main' | 'aux'>();
      e.muscles.secondary.forEach((m) => worked.set(m, 'aux'));
      e.muscles.primary.forEach((m) => worked.set(m, 'main'));
      const prims = buildAnatomy({ view, sex, worked });
      const ids = new Set(prims.filter((p) => p.t !== 'path').map((p) => (p as { id: string }).id));
      expect(prims.length).toBeGreaterThan(60);
      for (const p of prims) {
        if (p.t === 'path') {
          expect(p.d).not.toMatch(/NaN|undefined/);
          if (p.clip) expect(ids.has(p.clip)).toBe(true);
          if (p.fill?.startsWith('url(#')) expect(ids.has(p.fill.slice(5, -1))).toBe(true);
        }
      }
    }
  });
  it('escolhe costas para músculos das costas e frente para os da frente', () => {
    expect(bestView(['dorsal', 'romboides'])).toBe('costas');
    expect(bestView(['gluteos', 'posterior-coxa'])).toBe('costas');
    expect(bestView(['peitoral', 'triceps'])).toBe('frente');
    expect(bestView(['quadriceps', 'abdomen'])).toBe('frente');
  });
});
