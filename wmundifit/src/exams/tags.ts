import type { Exercise } from '../exercises/types';
import { Flag } from './types';

const IMPACT = new Set(['agachamento-salto', 'passos-com-impacto', 'queda-de-calcanhar', 'saltos-leves', 'pular-corda', 'joelho-alto', 'polichinelo', 'escalador', 'burpee-adaptado']);
const ISO = new Set(['prancha', 'prancha-lateral', 'prancha-toque-ombro', 'agachamento-parede', 'ponte-unilateral']);
const HEAVY = new Set(['terra-elastico', 'bom-dia', 'flexao-solo', 'burpee-adaptado', 'agachamento-salto', 'afundo']);
const TRUNK = new Set(['abdominal-curto', 'toque-calcanhar', 'bom-dia', 'rotacao-tronco-sentado', 'alongamento-posterior', 'terra-elastico']);

/** Por que o exercício fica de fora para cada restrição. */
export function blockedBy(e: Exercise, flags: Flag[]): Flag | null {
  const high = (e.levels as string[]).indexOf('bem-estar') < 0;
  for (const f of flags) {
    if (f === 'sem-impacto' && IMPACT.has(e.id)) return f;
    if (f === 'sem-isometria-intensa' && ISO.has(e.id)) return f;
    if (f === 'sem-carga-alta' && (HEAVY.has(e.id) || high)) return f;
    if (f === 'sem-flexao-tronco' && TRUNK.has(e.id)) return f;
    if (f === 'baixa-intensidade' && (IMPACT.has(e.id) || high || HEAVY.has(e.id))) return f;
  }
  return null;
}

export function applyFlags<T extends { exercise: Exercise } | Exercise>(items: T[], flags: Flag[]): { kept: T[]; removed: { name: string; flag: Flag }[] } {
  const kept: T[] = []; const removed: { name: string; flag: Flag }[] = [];
  for (const it of items) {
    const ex: Exercise = 'exercise' in it ? (it as { exercise: Exercise }).exercise : (it as Exercise);
    const b = blockedBy(ex, flags);
    if (b) removed.push({ name: ex.name, flag: b }); else kept.push(it);
  }
  return { kept, removed };
}
