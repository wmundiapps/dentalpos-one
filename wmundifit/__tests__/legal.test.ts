import { describe, expect, it } from 'vitest';
import {
  DOCUMENTS,
  EMERGENCY_SIGNS,
  LEGAL_FOOTER,
  getDocument,
  requiredDocumentsForAge,
  validateConsent,
  type ConsentRecord,
} from '../src/legal';
import { isValidCpf } from '../src/legal/cpf';

const base = (over: Partial<ConsentRecord> = {}): ConsentRecord => ({
  documentId: 'termos-de-uso',
  version: '2026-12-05',
  acceptedAt: '2026-12-05T12:00:00.000Z',
  acceptedBy: 'titular',
  ...over,
});

describe('CPF', () => {
  it('aceita CPF válido, com ou sem máscara', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224725')).toBe(true);
  });
  it('rejeita inválidos', () => {
    expect(isValidCpf('529.982.247-24')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
    expect(isValidCpf('')).toBe(false);
  });
});

describe('consentimento', () => {
  it('adulto aceita sem responsável', () => {
    expect(validateConsent(base(), 30).valid).toBe(true);
  });
  it('menor sem responsável é rejeitado', () => {
    expect(validateConsent(base(), 12).valid).toBe(false);
    expect(validateConsent(base({ acceptedBy: 'responsavel' }), 12).valid).toBe(false);
  });
  it('menor com CPF inválido é rejeitado', () => {
    const r = base({ acceptedBy: 'responsavel', responsibleName: 'Maria Silva', responsibleCpf: '111.111.111-11' });
    expect(validateConsent(r, 12).valid).toBe(false);
  });
  it('menor com responsável válido é aceito', () => {
    const r = base({
      acceptedBy: 'responsavel',
      responsibleName: 'Maria Silva',
      responsibleCpf: '529.982.247-25',
      responsibleRelationship: 'mãe',
    });
    expect(validateConsent(r, 12).valid).toBe(true);
  });
  it('rejeita versão antiga e data inválida', () => {
    expect(validateConsent(base({ version: '2020-01-01' }), 30).valid).toBe(false);
    expect(validateConsent(base({ acceptedAt: 'ontem' }), 30).valid).toBe(false);
  });
});

describe('idades', () => {
  it('limites 10 e 80 são válidos', () => {
    expect(() => requiredDocumentsForAge(10)).not.toThrow();
    expect(() => requiredDocumentsForAge(80)).not.toThrow();
  });
  it('fora da faixa lança erro', () => {
    expect(() => requiredDocumentsForAge(9)).toThrow();
    expect(() => requiredDocumentsForAge(81)).toThrow();
    expect(() => requiredDocumentsForAge(NaN)).toThrow();
  });
  it('menores exigem termo do responsável; adultos não', () => {
    const ids = (a: number) => requiredDocumentsForAge(a).map((d) => d.id);
    expect(ids(17)).toContain('termo-responsavel-menor');
    expect(ids(18)).not.toContain('termo-responsavel-menor');
    expect(ids(30)).not.toContain('termo-profissional');
    expect(ids(30)).toContain('consentimento-dados-saude');
  });
});

describe('documentos', () => {
  it('todos têm versão, status e corpo', () => {
    expect(DOCUMENTS).toHaveLength(7);
    for (const d of DOCUMENTS) {
      expect(d.version).toBe('2026-12-05');
      expect(d.status).toContain('minuta');
      expect(d.body.length).toBeGreaterThan(500);
      expect(d.title.length).toBeGreaterThan(3);
      expect(getDocument(d.id)).toBe(d);
    }
  });
  it('id desconhecido lança erro', () => {
    expect(() => getDocument('xyz')).toThrow();
  });
  it('sem referência a IA', () => {
    const all = [...DOCUMENTS.flatMap((d) => [d.title, d.body]), LEGAL_FOOTER, ...EMERGENCY_SIGNS].join('\n');
    expect(all).not.toMatch(/\bIA\b/);
    expect(all).not.toMatch(/\bAI\b/);
    expect(all.toLowerCase()).not.toContain('inteligência artificial');
    expect(all.toLowerCase()).not.toContain('inteligencia artificial');
  });
  it('aviso de emergência cita SAMU e Bombeiros; contatos presentes', () => {
    const a = getDocument('aviso-emergencia').body;
    expect(a).toContain('192');
    expect(a).toContain('193');
    expect(getDocument('politica-de-privacidade').body).toContain('robsonravel@wmundi.com');
    expect(EMERGENCY_SIGNS.length).toBeGreaterThanOrEqual(8);
  });
});
