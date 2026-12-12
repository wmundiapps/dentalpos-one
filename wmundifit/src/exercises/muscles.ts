import type { MuscleId } from './types';

export const MUSCLE_IDS: MuscleId[] = [
  'peitoral', 'deltoide', 'biceps', 'triceps', 'antebraco',
  'abdomen', 'obliquos', 'lombar', 'core-profundo',
  'dorsal', 'trapezio', 'romboides',
  'gluteos', 'abdutores', 'adutores', 'quadriceps', 'posterior-coxa', 'flexores-quadril', 'panturrilha',
];

export const MUSCLE_LABEL: Record<MuscleId, string> = {
  peitoral: 'Peitoral',
  deltoide: 'Ombros (deltoide)',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebraco: 'Antebraço',
  abdomen: 'Abdômen',
  obliquos: 'Oblíquos',
  lombar: 'Lombar',
  'core-profundo': 'Core profundo',
  dorsal: 'Dorsais (costas)',
  trapezio: 'Trapézio',
  romboides: 'Romboides',
  gluteos: 'Glúteos',
  abdutores: 'Abdutores do quadril',
  adutores: 'Adutores (parte interna da coxa)',
  quadriceps: 'Quadríceps',
  'posterior-coxa': 'Posterior da coxa',
  'flexores-quadril': 'Flexores do quadril',
  panturrilha: 'Panturrilhas',
};

/**
 * Cores de tom médio (nem muito claras, nem muito escuras), para manter bom contraste
 * tanto em fundo claro quanto em fundo escuro. Os tons variam em matiz e luminosidade
 * para não depender só da cor: a legenda sempre traz o nome do músculo.
 */
export const MUSCLE_COLOR: Record<MuscleId, string> = {
  peitoral: '#FF2D2D',
  deltoide: '#FFC400',
  biceps: '#1E88FF',
  triceps: '#9B4DFF',
  antebraco: '#00E0B8',
  abdomen: '#FF2E93',
  obliquos: '#FF7A00',
  lombar: '#8BE000',
  'core-profundo': '#D43BFF',
  dorsal: '#3D5AFF',
  trapezio: '#00C8FF',
  romboides: '#FF7BB0',
  gluteos: '#FF5A00',
  abdutores: '#00D95F',
  adutores: '#E6D400',
  quadriceps: '#00B3C4',
  'posterior-coxa': '#FF1F5A',
  'flexores-quadril': '#6C9BFF',
  panturrilha: '#FFA6C9',
};

/** Cor neutra do corpo (partes não trabalhadas). */
export const BODY_NEUTRAL = { light: '#9AA7B4', dark: '#5C6B7A' };

export type SegmentId =
  | 'ombros' | 'tronco-alto' | 'tronco-baixo'
  | 'braco-esq' | 'braco-dir' | 'antebraco-esq' | 'antebraco-dir'
  | 'coxa-esq' | 'coxa-dir' | 'perna-esq' | 'perna-dir';

export const SEGMENT_IDS: SegmentId[] = [
  'ombros', 'tronco-alto', 'tronco-baixo', 'braco-esq', 'braco-dir',
  'antebraco-esq', 'antebraco-dir', 'coxa-esq', 'coxa-dir', 'perna-esq', 'perna-dir',
];

const BRACOS: SegmentId[] = ['braco-esq', 'braco-dir'];
const ANTEBRACOS: SegmentId[] = ['antebraco-esq', 'antebraco-dir'];
const COXAS: SegmentId[] = ['coxa-esq', 'coxa-dir'];
const PERNAS: SegmentId[] = ['perna-esq', 'perna-dir'];

/** Músculo -> segmentos do boneco onde ele aparece. */
export const MUSCLE_SEGMENTS: Record<MuscleId, SegmentId[]> = {
  peitoral: ['tronco-alto'],
  dorsal: ['tronco-alto'],
  romboides: ['tronco-alto'],
  trapezio: ['ombros'],
  deltoide: ['ombros'],
  biceps: BRACOS,
  triceps: BRACOS,
  antebraco: ANTEBRACOS,
  abdomen: ['tronco-baixo'],
  obliquos: ['tronco-baixo'],
  lombar: ['tronco-baixo'],
  'core-profundo': ['tronco-baixo'],
  gluteos: COXAS,
  abdutores: COXAS,
  adutores: COXAS,
  quadriceps: COXAS,
  'posterior-coxa': COXAS,
  'flexores-quadril': COXAS,
  panturrilha: PERNAS,
};
