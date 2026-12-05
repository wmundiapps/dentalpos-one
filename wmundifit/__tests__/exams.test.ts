import { describe, it, expect } from 'vitest';
import { evaluateExam, activeFlags, sanitizeFlags } from '../src/exams/rules';
import { applyFlags, blockedBy } from '../src/exams/tags';
import { EXERCISES } from '../src/exercises/catalog';
import { FLAGS } from '../src/exams/types';

describe('exames', () => {
  it('valores normais não restringem', () => { expect(evaluateExam({ glicemiaJejum: 90, hba1c: 5.2, ldl: 100, pressaoSist: 118, pressaoDia: 76, tScore: -0.3 }).flags).toEqual([]); });
  it('eletrocardiograma alterado suspende', () => { expect(evaluateExam({ ecg: 'alterado' }).flags).toContain('suspender-ate-liberacao'); });
  it('osteoporose retira impacto, carga e flexão de tronco', () => {
    const f = evaluateExam({ tScore: -2.8 }).flags;
    expect(f).toEqual(expect.arrayContaining(['sem-impacto', 'sem-flexao-tronco', 'sem-carga-alta', 'liberacao-medica']));
    const { kept, removed } = applyFlags(EXERCISES, f);
    expect(removed.length).toBeGreaterThan(5);
    expect(kept.some((e) => e.id === 'saltos-leves')).toBe(false);
    expect(kept.some((e) => e.id === 'equilibrio-unipodal')).toBe(true);
  });
  it('pressão alta retira pranchas', () => { expect(blockedBy(EXERCISES.find((e) => e.id === 'prancha')!, evaluateExam({ pressaoSist: 150, pressaoDia: 95 }).flags)).toBe('sem-isometria-intensa'); });
  it('textos não diagnosticam', () => {
    const t = evaluateExam({ glicemiaJejum: 140, hba1c: 7, creatinina: 2, tsh: 12, hemoglobina: 9, pressaoSist: 150, tScore: -3, ldl: 200 }).reasons.map((r) => r.text).join(' ').toLowerCase();
    expect(t).not.toMatch(/diabetes|osteoporose|insuficiência|anemia|hipertens/);
  });
  it('leitura automática só aceita restrições da lista', () => { expect(sanitizeFlags(['sem-impacto', 'tomar-remedio', 7])).toEqual(['sem-impacto']); });
  it('une restrições de vários exames', () => {
    const ex = (values: any, autoFlags?: any) => ({ id: '1', createdAt: 0, title: 't', source: 'manual' as const, values, notes: '', autoFlags });
    expect(activeFlags([ex({ pressaoSist: 150 }), ex({}, ['sem-impacto', 'xxx'])])).toEqual(expect.arrayContaining(['sem-impacto', 'sem-carga-alta']));
    expect(FLAGS.length).toBe(7);
  });
});
