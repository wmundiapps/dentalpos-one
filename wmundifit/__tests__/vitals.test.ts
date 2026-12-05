import { describe, it, expect } from 'vitest';
import { estimateSpo2 } from '../src/vitals/spo2';
import { evaluateVitals } from '../src/vitals/alerts';
import { parseBpMeasurement, sfloat, validateManualBp } from '../src/vitals/bloodPressure';
import { series, summary, Measurement } from '../src/vitals/stats';
import { buildReportHtml } from '../src/vitals/report';

function frames(ratioTarget: number, n = 900) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / 30, p = Math.sin(2 * Math.PI * 1.2 * t);
    const acR = 2, dcR = 200, dcG = 60;
    const acG = (acR / dcR) / ratioTarget * dcG;
    out.push({ t, r: dcR + acR * p, g: dcG + acG * p, b: 30 });
  }
  return out;
}
describe('SpO2', () => {
  it('razão 0,6 gives ~95%', () => { const r = estimateSpo2(frames(0.6)); expect(r.spo2).toBeGreaterThanOrEqual(94); expect(r.spo2).toBeLessThanOrEqual(96); });
  it('razão maior reduz a estimativa', () => { expect(estimateSpo2(frames(1.2)).spo2!).toBeLessThan(estimateSpo2(frames(0.6)).spo2!); });
  it('curva configurável', () => { expect(estimateSpo2(frames(0.6), { a: 100, b: 10 }).spo2).toBe(94); });
  it('sem sinal', () => { expect(estimateSpo2(frames(0.6).map((s) => ({ ...s, r: 10 }))).spo2).toBeNull(); });
});
describe('alertas', () => {
  it('normal', () => expect(evaluateVitals({ age: 30, bpm: 70, spo2: 98, systolic: 118, diastolic: 76 }).level).toBe('ok'));
  it('atenção', () => expect(evaluateVitals({ age: 30, bpm: 110 }).level).toBe('atencao'));
  it('procure ajuda', () => {
    expect(evaluateVitals({ age: 30, spo2: 90 }).level).toBe('procure-ajuda');
    expect(evaluateVitals({ age: 50, systolic: 190, diastolic: 100 }).level).toBe('procure-ajuda');
  });
  it('bpm alto após exercício não alerta', () => expect(evaluateVitals({ age: 30, bpm: 150, context: 'apos-exercicio' }).level).toBe('ok'));
  it('não diagnostica', () => { const t = evaluateVitals({ age: 30, bpm: 150, spo2: 85, systolic: 200, diastolic: 130 }).items.map((i) => i.text).join(' ').toLowerCase(); expect(t).not.toMatch(/hipertens|arritmia|diagnóstico de/); });
});
describe('pressão Bluetooth', () => {
  it('sfloat', () => { expect(sfloat(0x0078)).toBe(120); expect(sfloat(0xf0c8)).toBeCloseTo(20); });
  it('parse mmHg com pulso', () => {
    const r = parseBpMeasurement([0x04, 0x78, 0x00, 0x50, 0x00, 0x66, 0x00, 0x48, 0x00]);
    expect(r).toMatchObject({ systolic: 120, diastolic: 80, pulse: 72 });
  });
  it('parse kPa', () => { const r = parseBpMeasurement([0x01, 0xa0, 0xf0, 0x6b, 0xf0, 0x00, 0x00]); expect(r.systolic).toBeGreaterThan(110); });
  it('validação manual', () => { expect(validateManualBp(120, 80, 70)).toBeNull(); expect(validateManualBp(80, 90)).not.toBeNull(); });
});
describe('histórico', () => {
  const now = new Date('2026-12-05T12:00:00').getTime();
  const m = (d: number, v: number): Measurement => ({ kind: 'bpm', v1: v, context: 'repouso', note: '', source: 'camera', at: now - d * 86400000 });
  it('agrupa por dia e resume', () => {
    const l = [m(0, 70), m(0.01, 74), m(2, 80), m(20, 90)];
    expect(series(l, 'bpm', 'semana', now).length).toBe(2);
    expect(series(l, 'bpm', 'mes', now).length).toBe(3);
    expect(summary(l, 'bpm', 'semana', now)!.avg).toBeCloseTo(74.7, 1);
  });
  it('relatório html escapa texto', () => { expect(buildReportHtml({ name: '<b>x', age: 30, list: [{ ...m(0, 70), note: '<script>' }] })).not.toContain('<script>'); });
});
