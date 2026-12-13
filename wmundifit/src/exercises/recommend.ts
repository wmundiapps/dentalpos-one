import { EXERCISES } from './catalog';
import type { AgeBand, Exercise, Goal, Level, Phase } from './types';

export const MIN_AGE = 10;
export const MAX_AGE = 80;
export const MIN_WORKOUT_MINUTES = 5;
export const MAX_WORKOUT_MINUTES = 120;

export function ageBandOf(age: number): AgeBand {
  if (!Number.isFinite(age) || age < MIN_AGE || age > MAX_AGE) {
    throw new RangeError(`Idade fora da faixa atendida (${MIN_AGE} a ${MAX_AGE} anos).`);
  }
  if (age < 18) return '10-17';
  if (age < 40) return '18-39';
  if (age < 60) return '40-59';
  return '60-80';
}

/** Menores de 18 anos nunca passam do nível "definir-corpo". */
export function effectiveLevel(band: AgeBand, level: Level): Level {
  return band === '10-17' && level === 'competicao' ? 'definir-corpo' : level;
}

/** Orientação geral por faixa etária, para exibir junto do treino. */
export function bandNote(band: AgeBand): string {
  switch (band) {
    case '10-17':
      return 'Foco em técnica, postura e brincadeira. Sem carga máxima e sempre com acompanhamento de um adulto ou profissional.';
    case '18-39':
      return 'Aumente a intensidade aos poucos e respeite o descanso entre os treinos.';
    case '40-59':
      return 'Faça aquecimento completo e progrida devagar; valorize o equilíbrio e a mobilidade.';
    default:
      return 'Priorize a segurança: use apoio de cadeira ou parede e faça os movimentos com calma e controle.';
  }
}

export interface RecommendInput { age: number; goal: Goal; level: Level }

const principal = (e: Exercise) => e.phase === 'principal';

/**
 * Exercícios principais indicados para a pessoa. Sempre respeita a faixa etária.
 * Prioridade: faixa + objetivo + nível; depois faixa + objetivo; depois faixa + nível.
 */
export function recommend({ age, goal, level }: RecommendInput): Exercise[] {
  const band = ageBandOf(age);
  const lvl = effectiveLevel(band, level);
  const inBand = EXERCISES.filter((e) => principal(e) && e.ageBands.includes(band));
  const tiers = [
    inBand.filter((e) => e.goals.includes(goal) && e.levels.includes(lvl)),
    inBand.filter((e) => e.goals.includes(goal)),
    inBand.filter((e) => e.levels.includes(lvl)),
  ];
  const out: Exercise[] = [];
  const seen = new Set<string>();
  const MIN_RESULTS = 8;
  for (const tier of tiers) {
    for (const e of tier) {
      if (!seen.has(e.id)) {
        seen.add(e.id);
        out.push(e);
      }
    }
    if (out.length >= MIN_RESULTS) break;
  }
  return out;
}

/** Exercícios de aquecimento ou volta à calma para a faixa etária. */
export function phaseExercises(age: number, phase: Phase): Exercise[] {
  const band = ageBandOf(age);
  return EXERCISES.filter((e) => e.phase === phase && e.ageBands.includes(band));
}

export interface WorkoutItem {
  exercise: Exercise;
  phase: Phase;
  sets: number;
  reps?: number;
  holdSec?: number;
  workSec: number;
  restSec: number;
  /** Duração total do item (séries e descansos; o descanso após a última série serve de troca), em segundos. */
  durationSec: number;
}

export const itemDuration = (sets: number, workSec: number, restSec: number): number =>
  sets * (workSec + restSec);

export const workoutSeconds = (items: WorkoutItem[]): number =>
  items.reduce((t, i) => t + i.durationSec, 0);

function makeItem(e: Exercise, sets: number, restSec: number): WorkoutItem {
  return {
    // Cópia com o descanso já ajustado ao nível e à faixa etária.
    exercise: { ...e, restSec },
    phase: e.phase,
    sets,
    reps: e.reps,
    holdSec: e.holdSec,
    workSec: e.workSec,
    restSec,
    durationSec: itemDuration(sets, e.workSec, restSec),
  };
}

/** Séries e descanso conservadores conforme nível e faixa etária. */
function dose(e: Exercise, band: AgeBand, level: Level): { sets: number; rest: number } {
  let sets = e.sets;
  let rest = e.restSec;
  if (level === 'bem-estar') {
    sets = Math.min(sets, 2);
    rest = Math.round(rest * 1.2);
  } else if (level === 'competicao') {
    sets = Math.min(sets + 1, 5);
    rest = Math.max(15, Math.round(rest * 0.8));
  }
  if (band === '10-17') sets = Math.min(sets, 3);
  if (band === '60-80') {
    sets = Math.min(sets, 3);
    rest = Math.round(rest * 1.25);
  }
  return { sets: Math.max(1, sets), rest };
}

/** Escolhe a ordem priorizando grupos musculares ainda não trabalhados. */
function diversify(list: Exercise[]): Exercise[] {
  const left = [...list];
  const used = new Set<string>();
  const out: Exercise[] = [];
  while (left.length) {
    let best = 0;
    let bestScore = -1;
    left.forEach((e, i) => {
      const score = e.muscles.primary.filter((m) => !used.has(m)).length;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    const [pick] = left.splice(best, 1);
    pick.muscles.primary.forEach((m) => used.add(m));
    out.push(pick);
  }
  return out;
}

function fillPhase(cands: Exercise[], budget: number): WorkoutItem[] {
  const items: WorkoutItem[] = [];
  let left = budget;
  for (const e of cands) {
    const cost = itemDuration(1, e.workSec, e.restSec);
    if (cost <= left) {
      items.push(makeItem(e, 1, e.restSec));
      left -= cost;
    }
  }
  return items;
}

/**
 * Monta um treino com aquecimento, parte principal e volta à calma.
 * O total (incluindo descansos e trocas) nunca passa de `minutes`.
 */
export function buildWorkout({ age, goal, level, minutes, variant = 0 }: RecommendInput & { minutes: number; variant?: number }): WorkoutItem[] {
  const band = ageBandOf(age);
  if (!Number.isFinite(minutes) || minutes < MIN_WORKOUT_MINUTES || minutes > MAX_WORKOUT_MINUTES) {
    throw new RangeError(`Duração deve ficar entre ${MIN_WORKOUT_MINUTES} e ${MAX_WORKOUT_MINUTES} minutos.`);
  }
  const lvl = effectiveLevel(band, level);
  const total = Math.floor(minutes * 60);
  const warmBudget = Math.min(300, Math.max(Math.round(total * 0.15), 75));
  const coolBudget = Math.min(240, Math.max(Math.round(total * 0.1), 75));

  const warm = fillPhase(phaseExercises(age, 'aquecimento'), warmBudget);
  const cool = fillPhase(phaseExercises(age, 'volta-calma'), coolBudget);
  let mainBudget = total - workoutSeconds(warm) - workoutSeconds(cool);

  const base = diversify(recommend({ age, goal, level: lvl }));
  // variant > 0: gira a lista para trocar o treino (ciclos de semanas), sem sair do que é indicado
  const rot = base.length ? variant % base.length : 0;
  const ordered = rot ? [...base.slice(rot), ...base.slice(0, rot)] : base;
  const main: WorkoutItem[] = [];
  // Primeira passada: dose completa. Depois, tenta encaixar o que sobrou com menos séries.
  // Se sobrar tempo (treinos longos), repete a rodada com no máximo 2 séries, até 3 rodadas no total.
  for (let round = 0; round < 3; round++) {
    let added = false;
    for (const e of ordered) {
      const d = dose(e, band, lvl);
      const sets = round === 0 ? d.sets : Math.min(d.sets, 2);
      for (let s = sets; s >= 1; s--) {
        const cost = itemDuration(s, e.workSec, d.rest);
        if (cost <= mainBudget) {
          main.push(makeItem(e, s, d.rest));
          mainBudget -= cost;
          added = true;
          break;
        }
      }
    }
    if (!added) break;
  }
  return [...warm, ...main, ...cool];
}
