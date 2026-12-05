import { describe, it, expect } from 'vitest';
import { firstInstallmentSplit, evaluationPayout, DEFAULT_FUND_PCT } from '../src/pro/split';
import { validateProfessional } from '../src/pro/types';
import type { ProfessionalInput } from '../src/pro/types';

const ok: ProfessionalInput = {
  name: 'Ana Souza', kind: 'nutricionista', council: 'CRN', councilNumber: '12345', councilState: 'PR',
  city: 'Maringá', state: 'PR', modes: ['online'], firstEvaluationCents: 15000, contactEmail: 'ana@exemplo.com',
  acceptedTermVersion: '2026-12-05', acceptedValue: true,
};

describe('split', () => {
  it('padrão 30%', () => {
    expect(DEFAULT_FUND_PCT).toBe(30);
    expect(firstInstallmentSplit(10000)).toEqual({ fundCents: 3000, platformCents: 7000 });
  });
  it('soma exata em vários valores e percentuais', () => {
    for (const v of [0, 1, 3, 99, 1999, 4990, 12345, 99999]) for (const pct of [0, 7, 30, 33.3, 50, 100]) {
      const r = firstInstallmentSplit(v, { evaluationFundPct: pct });
      expect(r.fundCents + r.platformCents).toBe(v);
      expect(r.fundCents).toBeGreaterThanOrEqual(0);
      expect(r.platformCents).toBeGreaterThanOrEqual(0);
    }
  });
  it('pct 0 e 100', () => {
    expect(firstInstallmentSplit(5000, { evaluationFundPct: 0 })).toEqual({ fundCents: 0, platformCents: 5000 });
    expect(firstInstallmentSplit(5000, { evaluationFundPct: 100 })).toEqual({ fundCents: 5000, platformCents: 0 });
  });
});

describe('validateProfessional', () => {
  it('aceita cadastro válido', () => expect(validateProfessional(ok)).toEqual([]));
  it('rejeita campos inválidos', () => {
    expect(validateProfessional({ ...ok, name: '' }).length).toBe(1);
    expect(validateProfessional({ ...ok, councilState: 'XX' }).length).toBe(1);
    expect(validateProfessional({ ...ok, councilNumber: 'abc' }).length).toBe(1);
    expect(validateProfessional({ ...ok, firstEvaluationCents: 2999 }).length).toBe(1);
    expect(validateProfessional({ ...ok, firstEvaluationCents: 100001 }).length).toBe(1);
    expect(validateProfessional({ ...ok, firstEvaluationCents: 3000 })).toEqual([]);
    expect(validateProfessional({ ...ok, firstEvaluationCents: 100000 })).toEqual([]);
    expect(validateProfessional({ ...ok, modes: [] }).length).toBe(1);
    expect(validateProfessional({ ...ok, acceptedValue: false }).length).toBe(1);
    expect(validateProfessional({ ...ok, acceptedTermVersion: '' }).length).toBe(1);
    expect(validateProfessional({ ...ok, contactEmail: 'x@' }).length).toBe(1);
    expect(validateProfessional({ ...ok, council: 'CRM' }).length).toBe(1);
  });
});

describe('evaluationPayout', () => {
  it('saldo suficiente', () => expect(evaluationPayout({ evaluationCents: 10000, fundBalanceCents: 20000 })).toEqual({ payoutCents: 10000, pendingCents: 0, insufficient: false }));
  it('saldo insuficiente deixa pendência', () => expect(evaluationPayout({ evaluationCents: 10000, fundBalanceCents: 4000 })).toEqual({ payoutCents: 4000, pendingCents: 6000, insufficient: true }));
  it('saldo zero', () => expect(evaluationPayout({ evaluationCents: 10000, fundBalanceCents: 0 }).pendingCents).toBe(10000));
});
