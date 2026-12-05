import { describe, it, expect } from 'vitest';
import { computeBpm, PpgSample } from '../src/core/ppg';

function synth(bpm: number, seconds = 30, fps = 30, noise = 0.0, drift = true, seed = 1): PpgSample[] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  const f = bpm / 60;
  const out: PpgSample[] = [];
  for (let i = 0; i < seconds * fps; i++) {
    const t = i / fps;
    const pulse = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t + 1);
    const base = 180 + (drift ? 6 * Math.sin(2 * Math.PI * 0.05 * t) : 0);
    out.push({ t, red: base + 1.5 * pulse + noise * rnd() });
  }
  return out;
}

describe('BPM por PPG simulado', () => {
  for (const target of [50, 60, 72, 90, 120, 150]) {
    it(`detecta ~${target} bpm`, () => {
      const r = computeBpm(synth(target));
      expect(r.status).toBe('ok');
      expect(Math.abs((r.bpm as number) - target)).toBeLessThanOrEqual(2);
      expect(r.quality).toBeGreaterThan(0.5);
    });
  }
  it('tolera ruído moderado', () => {
    const r = computeBpm(synth(75, 30, 30, 1.0));
    expect(r.status).toBe('ok');
    expect(Math.abs((r.bpm as number) - 75)).toBeLessThanOrEqual(3);
  });
  it('rejeita ruído puro', () => {
    const r = computeBpm(synth(75, 30, 30, 40).map((p, i) => ({ ...p, red: 180 + 40 * Math.sin(i * 12.9898) * Math.cos(i * 78.233) })));
    expect(r.bpm === null || r.quality < 0.9).toBe(true);
  });
  it('avisa quando o dedo não cobre a lente', () => {
    const r = computeBpm(synth(72).map((p) => ({ ...p, red: 20 })));
    expect(r.status).toBe('sinal-fraco');
    expect(r.bpm).toBeNull();
  });
  it('avisa com poucos dados', () => {
    expect(computeBpm(synth(72, 1)).status).toBe('poucos-batimentos');
  });
});
