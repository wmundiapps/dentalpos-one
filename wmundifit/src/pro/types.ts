export type ProfessionalKind = 'educador_fisico' | 'medico' | 'nutricionista' | 'fisioterapeuta';
export type Council = 'CREF' | 'CRM' | 'CRN' | 'CREFITO';
export type Mode = 'presencial' | 'online';

export const KIND_COUNCIL: Record<ProfessionalKind, Council> = {
  educador_fisico: 'CREF',
  medico: 'CRM',
  nutricionista: 'CRN',
  fisioterapeuta: 'CREFITO',
};

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export const MIN_EVALUATION_CENTS = 3000;
export const MAX_EVALUATION_CENTS = 100000;
export const CURRENT_TERM_VERSION = '2026-12-05';

export interface ProfessionalInput {
  name: string;
  kind: ProfessionalKind;
  council: Council;
  councilNumber: string;
  councilState: string;
  city: string;
  state: string;
  modes: Mode[];
  firstEvaluationCents: number;
  bio?: string;
  contactEmail: string;
  acceptedTermVersion: string;
  acceptedValue: boolean;
}

/** Retorna lista de erros em pt-BR; vazia quando o cadastro é válido. */
export function validateProfessional(input: Partial<ProfessionalInput> | null | undefined): string[] {
  const e: string[] = [];
  const i = (input ?? {}) as Partial<ProfessionalInput>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  if (str(i.name).length < 3) e.push('Informe o nome completo.');
  if (!i.kind || !(i.kind in KIND_COUNCIL)) e.push('Escolha o tipo de profissional.');
  else if (i.council !== KIND_COUNCIL[i.kind]) e.push(`O conselho deve ser ${KIND_COUNCIL[i.kind]} para este tipo de profissional.`);
  if (!/^\d{2,8}$/.test(str(i.councilNumber).replace(/[.\-\s]/g, ''))) e.push('Informe o número do registro no conselho (somente números).');
  if (!UFS.includes(str(i.councilState).toUpperCase())) e.push('UF do registro inválida.');
  if (str(i.city).length < 2) e.push('Informe a cidade.');
  if (!UFS.includes(str(i.state).toUpperCase())) e.push('UF da cidade inválida.');
  const modes = Array.isArray(i.modes) ? i.modes : [];
  if (modes.length === 0 || !modes.every((m) => m === 'presencial' || m === 'online')) {
    e.push('Escolha pelo menos uma modalidade (presencial ou on-line).');
  }
  const v = i.firstEvaluationCents;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < MIN_EVALUATION_CENTS || v > MAX_EVALUATION_CENTS) {
    e.push('O valor da primeira avaliação deve ficar entre R$ 30,00 e R$ 1.000,00.');
  }
  if (!str(i.acceptedTermVersion)) e.push('É obrigatório aceitar o termo de adesão.');
  if (i.acceptedValue !== true) e.push('É obrigatório aceitar o valor da primeira avaliação.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str(i.contactEmail))) e.push('Informe um e-mail válido.');
  if (i.bio !== undefined && str(i.bio).length > 500) e.push('A apresentação pode ter no máximo 500 caracteres.');
  return e;
}
