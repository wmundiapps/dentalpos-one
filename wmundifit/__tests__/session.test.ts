import { describe, it, expect } from 'vitest';
import { MeasureSession } from '../src/measure/session';

function frame(bpm: number, i: number, fps = 30) {
  const t = i / fps, f = bpm / 60;
  const p = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t + 1);
  return { t, r: 200 + 1.5 * p, g: 60 + 0.4 * p, b: 40 };
}

describe('sessão de medição', () => {
  it('conclui em 30 s com ~72 bpm', () => {
    const s = new MeasureSession();
    let st = s.getState();
    for (let i = 0; i < 31 * 30; i++) st = s.feed(frame(72, i));
    expect(st.phase).toBe('concluido');
    expect(Math.abs(st.result!.bpm! - 72)).toBeLessThanOrEqual(2);
  });
  it('reinicia quando o dedo sai', () => {
    const s = new MeasureSession();
    for (let i = 0; i < 150; i++) s.feed(frame(72, i));
    expect(s.getState().phase).toBe('medindo');
    const st = s.feed({ t: 5.2, r: 30, g: 30, b: 30 });
    expect(st.phase).toBe('posicione');
    expect(st.restarts).toBe(1);
  });
  it('reinicia com movimento brusco', () => {
    const s = new MeasureSession();
    for (let i = 0; i < 150; i++) s.feed(frame(72, i));
    let st = s.getState();
    for (let i = 150; i < 240; i++) st = s.feed({ ...frame(72, i), r: 160 });
    expect(st.restarts).toBeGreaterThanOrEqual(1);
  });
});
