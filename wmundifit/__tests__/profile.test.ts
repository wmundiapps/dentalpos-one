import { describe, it, expect } from 'vitest';
import { EMPTY_FORM, ageFromBirth, isValidAge, bmi, bmiLabel, screen, validateForm } from '../src/profile/health';

describe('formulário de saúde', () => {
  it('idade', () => { expect(ageFromBirth('2000-12-06', new Date('2026-12-05'))).toBe(25); expect(isValidAge(9)).toBe(false); expect(isValidAge(80)).toBe(true); expect(isValidAge(81)).toBe(false); });
  it('IMC e menores', () => { expect(bmi(70, 175)).toBe(22.9); expect(bmiLabel(22.9, 15)).toMatch(/profissional/); });
  it('triagem pede liberação médica', () => {
    const s = screen({ ...EMPTY_FORM, conditions: ['cardiaco'] }, 40);
    expect(s.needsMedicalClearance).toBe(true); expect(s.team).toContain('medico');
  });
  it('equipe por objetivo', () => {
    expect(screen({ ...EMPTY_FORM, goal: 'emagrecimento' }, 30).team).toContain('nutricionista');
    expect(screen({ ...EMPTY_FORM, goal: 'osteoporose' }, 65).team).toEqual(expect.arrayContaining(['fisioterapeuta', 'medico']));
    expect(screen(EMPTY_FORM, 30).team).toContain('educador_fisico');
  });
  it('clima gera dicas', () => { expect(screen({ ...EMPTY_FORM, climate: 'quente' }, 30).tips.join(' ')).toMatch(/água/); });
  it('validação', () => { expect(validateForm(EMPTY_FORM).length).toBeGreaterThan(0); expect(validateForm({ ...EMPTY_FORM, sex: 'masculino', birthDate: '2000-01-01', weightKg: 70, heightCm: 170 })).toEqual([]); });
});
