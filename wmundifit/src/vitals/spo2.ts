import { bandpass, estimateFs } from '../core/ppg';
import type { FrameSampleRGB } from '../measure/session';

/** Curva de calibração configurável: SpO2 = a - b * R */
export interface Spo2Calibration { a: number; b: number }
export const DEFAULT_CALIBRATION: Spo2Calibration = { a: 110, b: 25 };

export interface Spo2Result {
  spo2: number | null;
  ratio: number | null;
  quality: number;
  message: string;
}

const rms = (x: number[]) => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / (x.length || 1));
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1);

/** Razão de razões (AC/DC vermelho) / (AC/DC verde). Estimativa, não substitui oxímetro certificado. */
export function estimateSpo2(samples: FrameSampleRGB[], cal: Spo2Calibration = DEFAULT_CALIBRATION): Spo2Result {
  if (samples.length < 90) return { spo2: null, ratio: null, quality: 0, message: 'Dados insuficientes.' };
  const fs = estimateFs(samples.map((s) => ({ t: s.t, red: s.r })));
  const r = samples.map((s) => s.r);
  const g = samples.map((s) => s.g);
  const dcR = mean(r), dcG = mean(g);
  if (dcR < 25 || dcG < 1.5) return { spo2: null, ratio: null, quality: 0, message: 'Sinal fraco. Cubra lente e flash.' };
  const acR = rms(bandpass(r, fs));
  const acG = rms(bandpass(g, fs));
  if (acR < 0.05 || acG < 0.01) return { spo2: null, ratio: null, quality: 0, message: 'Pulso não detectado.' };
  const ratio = (acR / dcR) / (acG / dcG);
  const raw = cal.a - cal.b * ratio;
  const quality = Math.max(0, Math.min(1, 1 - Math.abs(ratio - 0.8) / 1.5));
  if (!isFinite(raw)) return { spo2: null, ratio, quality: 0, message: 'Não foi possível estimar.' };
  const spo2 = Math.round(Math.max(70, Math.min(100, raw)));
  return { spo2, ratio, quality, message: 'Estimativa; não substitui um oxímetro certificado.' };
}
