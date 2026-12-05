import { computeBpm, BpmResult, PpgSample, qualityLabel } from '../core/ppg';

export interface FrameSampleRGB { t: number; r: number; g: number; b: number }
export type Phase = 'posicione' | 'medindo' | 'concluido';

export interface SessionState {
  phase: Phase;
  progress: number; // 0..1
  message: string;
  wave: number[]; // últimos pontos, normalizados -1..1
  result: BpmResult | null;
  quality: number;
  restarts: number;
}

export const DURATION_S = 30;
const FINGER_MIN_RED = 100;
const MOTION_JUMP = 18; // salto da média do vermelho entre janelas de 1 s

/** Máquina de estados da medição: sem câmera, testável com sinais simulados. */
export class MeasureSession {
  private samples: FrameSampleRGB[] = [];
  private t0 = 0;
  private restarts = 0;
  private state: SessionState = this.fresh('Cubra a lente traseira e o flash com a ponta do dedo.');

  constructor(private duration = DURATION_S) {}

  private fresh(message: string): SessionState {
    return { phase: 'posicione', progress: 0, message, wave: [], result: null, quality: 0, restarts: this.restarts };
  }

  getState() { return this.state; }
  getSamples() { return this.samples; }

  reset(message = 'Cubra a lente traseira e o flash com a ponta do dedo.') {
    this.samples = [];
    this.state = this.fresh(message);
  }

  private restart(message: string) {
    this.restarts++;
    this.reset(message);
  }

  feed(s: FrameSampleRGB): SessionState {
    if (this.state.phase === 'concluido') return this.state;
    if (s.r < FINGER_MIN_RED || s.r < s.g * 1.3) {
      if (this.state.phase === 'medindo') this.restart('Dedo fora da lente. Recomeçando: cubra lente e flash.');
      return this.state;
    }
    if (this.samples.length === 0) this.t0 = s.t;
    this.samples.push(s);
    const elapsed = s.t - this.t0;

    // movimento: compara a média do último segundo com a do segundo anterior
    if (elapsed > 3) {
      const m = (a: number, b: number) => {
        const w = this.samples.filter((x) => x.t - this.t0 >= a && x.t - this.t0 < b);
        return w.length ? w.reduce((p, q) => p + q.r, 0) / w.length : NaN;
      };
      const d = Math.abs(m(elapsed - 1, elapsed + 1) - m(elapsed - 2, elapsed - 1));
      if (d > MOTION_JUMP) {
        this.restart('Dedo se mexeu. Fique parado e recomece.');
        return this.state;
      }
    }

    const recent = this.samples.slice(-120).map((x) => x.r);
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    const dev = recent.map((v) => v - mean);
    const amp = Math.max(1e-6, ...dev.map(Math.abs));
    const wave = dev.map((v) => v / amp);

    if (elapsed >= this.duration) {
      const ppg: PpgSample[] = this.samples.map((x) => ({ t: x.t, red: x.r }));
      const result = computeBpm(ppg);
      if (result.bpm === null) {
        this.restart(result.message);
        return this.state;
      }
      this.state = { phase: 'concluido', progress: 1, message: `Qualidade do sinal: ${qualityLabel(result.quality)}`, wave, result, quality: result.quality, restarts: this.restarts };
      return this.state;
    }
    this.state = { phase: 'medindo', progress: elapsed / this.duration, message: 'Medindo… mantenha o dedo parado.', wave, result: null, quality: 0, restarts: this.restarts };
    return this.state;
  }
}
