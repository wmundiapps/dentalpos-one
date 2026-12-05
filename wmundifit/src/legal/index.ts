import {
  AVISO_EMERGENCIA_DOC,
  CONSENTIMENTO_ANALISE_EXAMES_DOC,
  CONSENTIMENTO_DADOS_SAUDE_DOC,
  POLITICA_DE_PRIVACIDADE_DOC,
  TERMO_DE_ACEITE_RESPONSABILIDADE_DOC,
  TERMO_PROFISSIONAL_DOC,
  TERMO_RESPONSAVEL_MENOR_DOC,
  TERMOS_DE_USO_DOC,
  type LegalDocument,
  type LegalDocumentId,
} from './documents';
import { isValidCpf } from './cpf';

export type { LegalDocument, LegalDocumentId, LegalAudience } from './documents';
export { isValidCpf, onlyDigits } from './cpf';

export const MIN_AGE = 10;
export const MAX_AGE = 80;

export const LEGAL_FOOTER =
  'Este app é para acompanhamento de bem-estar. Não diagnostica nem substitui avaliação médica.';

export const EMERGENCY_SIGNS: string[] = [
  'Dor ou aperto no peito',
  'Falta de ar intensa',
  'Desmaio ou quase desmaio',
  'Confusão mental',
  'Fraqueza em um lado do corpo',
  'Fala arrastada ou dificuldade para falar',
  'Batimentos muito irregulares',
  'SpO2 persistentemente baixa, principalmente com sintomas',
  'Pressão arterial muito alta, principalmente com sintomas',
];

export const EMERGENCY_PHONES = { samu: '192', bombeiros: '193' } as const;

export const DOCUMENTS: LegalDocument[] = [
  TERMOS_DE_USO_DOC,
  POLITICA_DE_PRIVACIDADE_DOC,
  CONSENTIMENTO_DADOS_SAUDE_DOC,
  TERMO_DE_ACEITE_RESPONSABILIDADE_DOC,
  TERMO_RESPONSAVEL_MENOR_DOC,
  TERMO_PROFISSIONAL_DOC,
  AVISO_EMERGENCIA_DOC,
  CONSENTIMENTO_ANALISE_EXAMES_DOC,
];

export function getDocument(id: LegalDocumentId | string): LegalDocument {
  const doc = DOCUMENTS.find((d) => d.id === id);
  if (!doc) throw new Error(`Documento legal não encontrado: ${id}`);
  return doc;
}

function assertAge(age: number): void {
  if (!Number.isFinite(age) || !Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
    throw new Error(`Idade fora da faixa permitida (${MIN_AGE} a ${MAX_AGE} anos).`);
  }
}

/** Documentos que o usuário comum precisa aceitar, conforme a idade. */
export function requiredDocumentsForAge(age: number): LegalDocument[] {
  assertAge(age);
  return DOCUMENTS.filter((d) => {
    if (!d.required) return false;
    if (d.audience === 'profissionais') return false;
    if (d.audience === 'menores') return age < 18;
    return true;
  });
}

export interface ConsentRecord {
  documentId: LegalDocumentId;
  version: string;
  /** Data e hora em ISO 8601. */
  acceptedAt: string;
  acceptedBy: 'titular' | 'responsavel';
  responsibleName?: string;
  responsibleCpf?: string;
  responsibleRelationship?: string;
}

export interface ConsentValidation {
  valid: boolean;
  errors: string[];
}

export function validateConsent(record: ConsentRecord, age: number): ConsentValidation {
  assertAge(age);
  const errors: string[] = [];
  const doc = DOCUMENTS.find((d) => d.id === record.documentId);
  if (!doc) errors.push('Documento desconhecido.');
  else if (doc.version !== record.version) errors.push('Versão do documento desatualizada.');

  const t = Date.parse(record.acceptedAt);
  if (!record.acceptedAt || Number.isNaN(t)) {
    errors.push('Data de aceite inválida (use ISO 8601).');
  }

  if (age < 18) {
    if (record.acceptedBy !== 'responsavel') errors.push('Menor de 18 anos exige aceite do responsável legal.');
    if (!record.responsibleName || !record.responsibleName.trim()) {
      errors.push('Informe o nome do responsável.');
    }
    if (!record.responsibleCpf || !isValidCpf(record.responsibleCpf)) {
      errors.push('CPF do responsável inválido.');
    }
  }
  return { valid: errors.length === 0, errors };
}
