/**
 * Processamento PPG (fotopletismografia) feito 100% no aparelho.
 * Nenhum vídeo ou frame sai do celular; só números passam por aqui.
 */

export interface PpgSample {
  /** instante em segundos */
  t: number;
  /** média do canal vermelho do quadro */
  red: number;
}

export interface BpmResult {
  bpm: number | null;
  /** 0 a 1 */
  quality: number;
  peaks: number[];
  filtered: number[];
  status: 'ok' | 'sinal-fraco' | 'poucos-batimentos' | 'movimento';
  message: string;
}

export const BAND_LOW_HZ = 0.7;
export const BAND_HIGH_HZ = 4.0;
export const MIN_QUALITY = 0.5;

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

function lowpass(fc: number, fs: number): Biquad {
  const w = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  return {
    b0: (1 - cos) / 2 / a0,
    b1: (1 - cos) / a0,
    b2: (1 - cos) / 2 / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

function highpass(fc: number, fs: number): Biquad {
  const w = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  return {
    b0: (1 + cos) / 2 / a0,
    b1: -(1 + cos) / a0,
    b2: (1 + cos) / 2 / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

function run(x: number[], f: Biquad): number[] {
  const y = new Array<number>(x.length).fill(0);
  let x1 = x[0] ?? 0, x2 = x1, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const yi = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    y[i] = yi;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = yi;
  }
  return y;
}

/** Filtro aplicado para frente e para trás (fase zero). */
function zeroPhase(x: number[], f: Biquad): number[] {
  const fwd = run(x, f);
  const rev = run(fwd.slice().reverse(), f).reverse();
  return rev;
}

export function estimateFs(samples: PpgSample[]): number {
  if (samples.length < 2) return 30;
  const span = samples[samples.length - 1].t - samples[0].t;
  return span > 0 ? (samples.length - 1) / span : 30;
}

/** Passa-banda 0,7 a 4 Hz (42 a 240 bpm). */
export function bandpass(signal: number[], fs: number): number[] {
  const mean = signal.reduce((a, b) => a + b, 0) / (signal.length || 1);
  const centered = signal.map((v) => v - mean);
  const hp = zeroPhase(centered, highpass(BAND_LOW_HZ, fs));
  return zeroPhase(hp, lowpass(Math.min(BAND_HIGH_HZ, fs / 2.5), fs));
}

/** Período dominante (em amostras) por autocorrelação, entre 0,25 s e 1,5 s. */
export function dominantPeriod(sig: number[], fs: number): number {
  const n = sig.length;
  const lo = Math.max(2, Math.floor(fs * 0.25)), hi = Math.min(Math.ceil(fs * 1.5), n - 2);
  const ac: number[] = [];
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let acc = 0;
    for (let i = 0; i + lag < n; i++) acc += sig[i] * sig[i + lag];
    ac.push(acc / (n - lag));
  }
  const max = Math.max(...ac);
  // menor lag que seja pico local com pelo menos 70% do máximo
  for (let k = 1; k < ac.length - 1; k++) {
    if (ac[k] > ac[k - 1] && ac[k] >= ac[k + 1] && ac[k] >= 0.7 * max) return lo - 1 + k;
  }
  return lo;
}

export function detectPeaks(sig: number[], fs: number): number[] {
  const n = sig.length;
  if (n < 3) return [];
  const mean = sig.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(sig.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const minDist = Math.max(Math.floor(fs * 0.3), Math.floor(dominantPeriod(sig, fs) * 0.65));
  const thr = mean + 0.2 * sd;
  const peaks: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    if (sig[i] > sig[i - 1] && sig[i] >= sig[i + 1] && sig[i] > thr) {
      const last = peaks[peaks.length - 1];
      if (last === undefined || i - last >= minDist) peaks.push(i);
      else if (sig[i] > sig[last]) peaks[peaks.length - 1] = i;
    }
  }
  return peaks;
}

function median(a: number[]): number {
  const s = a.slice().sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function computeBpm(samples: PpgSample[]): BpmResult {
  const empty = (status: BpmResult['status'], message: string): BpmResult => ({
    bpm: null, quality: 0, peaks: [], filtered: [], status, message,
  });
  if (samples.length < 60) return empty('poucos-batimentos', 'Dados insuficientes. Mantenha o dedo parado.');

  const fs = estimateFs(samples);
  const raw = samples.map((s) => s.red);
  const dc = raw.reduce((a, b) => a + b, 0) / raw.length;
  // dedo fora da lente: vermelho baixo
  if (dc < 100) return empty('sinal-fraco', 'Cubra totalmente a lente e o flash com o dedo.');

  const filtered = bandpass(raw, fs);
  const peaks = detectPeaks(filtered, fs);
  if (peaks.length < 5) return { ...empty('poucos-batimentos', 'Poucos batimentos detectados. Reinicie a medição.'), filtered };

  const ibis: number[] = [];
  for (let i = 1; i < peaks.length; i++) ibis.push((peaks[i] - peaks[i - 1]) / fs);
  const med = median(ibis);
  const good = ibis.filter((v) => Math.abs(v - med) / med < 0.25);
  const goodFrac = good.length / ibis.length;
  const mean = good.reduce((a, b) => a + b, 0) / (good.length || 1);
  const sd = Math.sqrt(good.reduce((a, b) => a + (b - mean) ** 2, 0) / (good.length || 1));
  const cv = mean > 0 ? sd / mean : 1;
  const quality = Math.max(0, Math.min(1, goodFrac * (1 - Math.min(1, cv * 4))));
  const bpm = Math.round(60 / (good.length ? mean : med));

  if (quality < MIN_QUALITY) {
    return { bpm: null, quality, peaks, filtered, status: 'movimento', message: 'Sinal ruim ou dedo se mexeu. Reiniciando a medição.' };
  }
  return { bpm, quality, peaks, filtered, status: 'ok', message: 'Medição concluída.' };
}

export function qualityLabel(q: number): 'Boa' | 'Razoável' | 'Ruim' {
  return q >= 0.75 ? 'Boa' : q >= MIN_QUALITY ? 'Razoável' : 'Ruim';
}
