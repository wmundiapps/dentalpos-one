export type AgeBand = '10-17' | '18-39' | '40-59' | '60-80';
export type Goal = 'bem-estar' | 'fit' | 'emagrecimento' | 'fortalecimento' | 'osteoporose' | 'sarcopenia';
export type Level = 'bem-estar' | 'definir-corpo' | 'competicao';

export type MuscleId =
  | 'peitoral' | 'deltoide' | 'biceps' | 'triceps' | 'antebraco'
  | 'abdomen' | 'obliquos' | 'lombar' | 'core-profundo'
  | 'dorsal' | 'trapezio' | 'romboides'
  | 'gluteos' | 'abdutores' | 'adutores' | 'quadriceps' | 'posterior-coxa' | 'flexores-quadril' | 'panturrilha';

export const AGE_BANDS: AgeBand[] = ['10-17', '18-39', '40-59', '60-80'];
export const GOALS: Goal[] = ['bem-estar', 'fit', 'emagrecimento', 'fortalecimento', 'osteoporose', 'sarcopenia'];
export const LEVELS: Level[] = ['bem-estar', 'definir-corpo', 'competicao'];

export const GOAL_LABEL: Record<Goal, string> = {
  'bem-estar': 'Bem-estar',
  fit: 'Condicionamento (fit)',
  emagrecimento: 'Emagrecimento',
  fortalecimento: 'Fortalecimento',
  osteoporose: 'Saúde dos ossos (osteoporose)',
  sarcopenia: 'Massa muscular (sarcopenia)',
};
export const LEVEL_LABEL: Record<Level, string> = {
  'bem-estar': 'Bem-estar',
  'definir-corpo': 'Definir o corpo',
  competicao: 'Competição',
};

/** Articulações do boneco. Coordenadas em um quadro de 0 a 100 (x para a direita, y para baixo). */
export const JOINTS = [
  'head', 'neck', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hip', 'knL', 'knR', 'ftL', 'ftR',
] as const;
export type JointId = (typeof JOINTS)[number];
export type Point = [number, number];
export type Pose = Record<JointId, Point>;

export type Phase = 'aquecimento' | 'principal' | 'volta-calma';

/** Objeto de apoio desenhado junto do boneco. */
export type Accessory =
  | 'cadeira' | 'parede' | 'degrau'
  | 'elastico-maos' | 'elastico-pe' | 'elastico-frente' | 'elastico-atras';

export interface Exercise {
  id: string;
  name: string;
  description: string;
  steps: string[];
  muscles: { primary: MuscleId[]; secondary: MuscleId[] };
  ageBands: AgeBand[];
  goals: Goal[];
  levels: Level[];
  /** Séries no nível de referência (definir-corpo). */
  sets: number;
  reps?: number;
  holdSec?: number;
  /** Duração de uma série, em segundos. */
  workSec: number;
  restSec: number;
  safety: string[];
  pose: { a: Pose; b: Pose };
  phase: Phase;
  accessory?: Accessory;
}
