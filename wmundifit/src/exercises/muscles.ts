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
  peitoral: '#E0483E',
  deltoide: '#F0A202',
  biceps: '#2F7FE6',
  triceps: '#7C4DDB',
  antebraco: '#12A39A',
  abdomen: '#D6336C',
  obliquos: '#B9651B',
  lombar: '#6F9A1F',
  'core-profundo': '#9C2FA8',
  dorsal: '#3B4BB8',
  trapezio: '#00A3D9',
  romboides: '#E27AA0',
  gluteos: '#EF6C1A',
  abdutores: '#2E9E4F',
  adutores: '#8E7A12',
  quadriceps: '#0F8FA6',
  'posterior-coxa': '#C2364B',
  'flexores-quadril': '#5B8DEF',
  panturrilha: '#7A8B99',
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
