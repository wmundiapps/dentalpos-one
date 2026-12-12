import { MUSCLE_COLOR } from './muscles';
import type { MuscleId } from './types';

/**
 * Atlas anatômico: corpo humano inteiro (frente e costas), cada músculo como uma peça própria.
 * Desenho original em vetor, no estilo dos atlas de anatomia. Coordenadas 0–100 x 0–210,
 * lado esquerdo da imagem; o direito é o espelho.
 */
export type View = 'frente' | 'costas';
export type Sex = 'masculino' | 'feminino';
export type Level = 'main' | 'aux';

export type APrim =
  | { t: 'grad'; id: string; x1: number; y1: number; x2: number; y2: number; stops: [number, string][] }
  | { t: 'clip'; id: string; d: string }
  | { t: 'path'; d: string; fill?: string; stroke?: string; sw?: number; op?: number; clip?: string; pulse?: boolean };

type P = [number, number];
type Grp = 'up' | 'mid' | 'low';
interface M { m: MuscleId | null; pts: P[]; grp: Grp; fib?: number; skin?: boolean; tendon?: boolean; open?: boolean }

const FRONT: M[] = [
  // trapézio (inclinação do pescoço ao ombro)
  { m: 'trapezio', grp: 'up', fib: 35, pts: [[48, 25], [43, 26], [37, 29], [30, 33], [33, 36], [39, 34], [44, 31], [48, 30]] },
  // peitoral
  { m: 'peitoral', grp: 'up', fib: -62, pts: [[49.5, 35], [43, 34], [36, 36], [31, 40], [30, 46], [33, 52], [39, 56], [46, 56], [49.5, 52]] },
  // deltoide
  { m: 'deltoide', grp: 'up', fib: 8, pts: [[31, 34], [25, 34], [20, 38], [17, 46], [17, 55], [20, 60], [24, 55], [27, 46], [31, 40]] },
  // bíceps
  { m: 'biceps', grp: 'up', fib: 4, pts: [[22, 55], [18, 59], [15, 67], [15, 76], [18, 80], [21, 76], [23, 67], [24, 59]] },
  { m: null, grp: 'up', fib: 6, pts: [[16, 62], [13, 68], [13, 77], [15.5, 79], [15, 70]] },
  // antebraço
  { m: 'antebraco', grp: 'up', fib: -6, pts: [[19, 82], [14, 84], [10, 92], [8.5, 104], [9.5, 114], [12.5, 114], [15, 104], [18, 93]] },
  // abdômen (reto abdominal) em blocos
  ...[[58, 67], [68.5, 78], [79, 89]].flatMap(([y0, y1]) => [
    { m: 'abdomen' as MuscleId, grp: 'mid' as Grp, pts: [[49.4, y0], [45, y0 + 0.4], [43.4, y0 + 2.5], [43.4, y1 - 2.5], [45, y1 - 0.4], [49.4, y1]] as P[] },
  ]),
  { m: 'abdomen', grp: 'mid', pts: [[49.4, 90.5], [45, 90.8], [43.8, 94], [44.5, 100], [49.4, 103]] },
  // oblíquos
  { m: 'obliquos', grp: 'mid', fib: 24, pts: [[41.6, 57], [36, 57], [32.5, 64], [32, 76], [34, 90], [38, 98], [42.6, 99], [42.6, 82], [42.2, 68]] },
  // core profundo: faixa baixa do abdômen
  { m: 'core-profundo', grp: 'mid', fib: 90, pts: [[49.4, 103.5], [43, 100.5], [39, 103], [40, 108], [49.4, 109]] },
  // flexores do quadril
  { m: 'flexores-quadril', grp: 'low', fib: -40, pts: [[39, 103], [34, 106], [33.5, 114], [37, 120], [42, 114], [43.6, 106]] },
  // abdutores (tensor da fáscia lata)
  { m: 'abdutores', grp: 'low', fib: 10, pts: [[33.2, 105], [29.4, 111], [29, 122], [32.5, 128], [35, 118], [34.5, 109]] },
  // quadríceps: reto femoral, vasto lateral e medial
  { m: 'quadriceps', grp: 'low', fib: 2, pts: [[42, 114], [38, 118], [37.5, 132], [38.5, 146], [41.5, 149], [44, 134], [44.5, 120]] },
  { m: 'quadriceps', grp: 'low', fib: 8, pts: [[36.5, 118], [32.5, 124], [31.5, 136], [33.5, 147], [37, 150], [37.4, 132]] },
  { m: 'quadriceps', grp: 'low', fib: -8, pts: [[44.8, 122], [46.6, 134], [46, 146], [42.8, 152], [40.8, 150], [44.2, 136]] },
  // adutores (parte interna da coxa)
  { m: 'adutores', grp: 'low', fib: -10, pts: [[49.6, 108], [45.6, 111], [45, 122], [47, 134], [49.6, 138]] },
  // joelho (tendão)
  { m: null, tendon: true, grp: 'low', pts: [[39.4, 151], [37.5, 154], [39.5, 158], [43.5, 158], [45, 154], [43, 151]] },
  // panturrilha vista de frente (ventres laterais) e canela
  { m: 'panturrilha', grp: 'low', fib: 6, pts: [[36.5, 156], [33, 162], [33, 172], [36, 178], [38.6, 170], [38.6, 160]] },
  { m: 'panturrilha', grp: 'low', fib: -6, pts: [[44.4, 158], [46.6, 164], [46, 173], [43, 177], [41.4, 170], [41.8, 161]] },
  { m: null, grp: 'low', fib: 4, pts: [[39.8, 160], [38.8, 172], [40.4, 186], [42, 172], [42, 162]] },
  // pé
  { m: null, skin: true, grp: 'low', pts: [[37, 190], [35, 197], [34, 203], [38, 206], [44, 205], [46, 199], [44, 190]] },
];

const BACK: M[] = [
  { m: 'trapezio', grp: 'up', fib: 40, pts: [[50, 24], [44, 26], [37, 30], [31, 34], [35, 41], [41, 50], [46, 62], [50, 70]] },
  { m: 'romboides', grp: 'up', fib: 70, pts: [[49.4, 48], [43.5, 47], [40.5, 51], [41, 58], [45, 62], [49.4, 64]] },
  { m: null, grp: 'up', fib: 20, pts: [[40.6, 44], [34, 46], [32, 53], [35, 59], [39.6, 56], [40.4, 50]] },
  { m: 'deltoide', grp: 'up', fib: 8, pts: [[31, 34], [25, 34], [20, 38], [17, 46], [17, 55], [20, 60], [24, 55], [27, 46], [31, 40]] },
  { m: 'triceps', grp: 'up', fib: 4, pts: [[22, 55], [18, 59], [15, 67], [15, 77], [18, 81], [21.5, 77], [23.5, 67], [24, 59]] },
  { m: 'antebraco', grp: 'up', fib: -6, pts: [[19, 83], [14, 85], [10, 93], [8.5, 104], [9.5, 114], [12.5, 114], [15, 104], [18, 94]] },
  // dorsal (grande dorsal)
  { m: 'dorsal', grp: 'mid', fib: -35, pts: [[46, 62], [40.5, 60], [34, 61], [32, 68], [34, 78], [39, 88], [44.5, 94], [46.4, 90], [46.4, 74]] },
  // lombar
  { m: 'lombar', grp: 'mid', fib: 90, pts: [[49.4, 80], [45.6, 80], [43.8, 88], [44.4, 96], [49.4, 100]] },
  { m: 'obliquos', grp: 'mid', fib: 20, pts: [[33.5, 80], [31.5, 88], [33.4, 96], [38, 97.6], [40.5, 93], [37.5, 86]] },
  // glúteos
  { m: 'gluteos', grp: 'low', fib: -28, pts: [[49.6, 99.5], [43, 98], [36.5, 100], [32, 107], [32, 116], [36, 122], [43, 123], [49.6, 118]] },
  { m: 'abdutores', grp: 'low', fib: -10, pts: [[41.5, 94.6], [35, 96], [31.4, 101], [32.6, 105], [37.6, 103], [42, 99]] },
  // posterior da coxa
  { m: 'posterior-coxa', grp: 'low', fib: 2, pts: [[47.4, 124], [42.5, 124], [38.6, 130], [38, 142], [40, 152], [44, 152], [46, 140]] },
  { m: 'posterior-coxa', grp: 'low', fib: -4, pts: [[37.6, 124], [33, 129], [32.6, 140], [35.4, 150], [39, 152], [38.2, 138]] },
  { m: 'adutores', grp: 'low', fib: -4, pts: [[49.8, 120], [47.8, 124], [47, 134], [48.4, 142], [49.8, 142]] },
  // panturrilha (gastrocnêmio medial e lateral) e sóleo
  { m: 'panturrilha', grp: 'low', fib: 4, pts: [[46.4, 156], [42.6, 158], [41, 167], [42.4, 176], [46, 177], [47.6, 166]] },
  { m: 'panturrilha', grp: 'low', fib: -4, pts: [[39, 156], [34.6, 160], [33.4, 169], [36, 177], [40, 176], [40.4, 165]] },
  { m: 'panturrilha', grp: 'low', fib: 4, pts: [[44.4, 178], [40.2, 178], [38.6, 184], [41, 190], [44.4, 190], [46, 184]] },
  { m: null, tendon: true, grp: 'low', pts: [[41.6, 190], [40.6, 196], [42.4, 197], [43.8, 191]] },
  { m: null, skin: true, grp: 'low', pts: [[39.6, 196], [37, 201], [37.4, 205], [44, 205.6], [46, 201], [43.6, 196]] },
];

const UNDER: Record<View, { pts: P[]; grp: Grp }[]> = {
  frente: [
    { grp: 'up', pts: [[50, 24], [38, 28], [28, 33], [24, 36], [20, 38], [16, 48], [14, 62], [14, 84], [10, 94], [8, 106], [8, 116], [13, 116], [16, 100], [20, 88], [24, 70], [28, 56], [31, 70], [33, 90], [35, 100], [50, 102]] },
    { grp: 'low', pts: [[50, 100], [36, 100], [30, 106], [28, 122], [31, 140], [33, 152], [33, 170], [36, 180], [38, 192], [44, 192], [46, 178], [47, 160], [47, 148], [50, 138]] },
  ],
  costas: [
    { grp: 'up', pts: [[50, 24], [38, 28], [28, 33], [24, 36], [20, 38], [16, 48], [14, 62], [14, 84], [10, 94], [8, 106], [8, 116], [13, 116], [16, 100], [20, 88], [24, 70], [28, 56], [31, 70], [33, 90], [35, 100], [50, 102]] },
    { grp: 'low', pts: [[50, 98], [36, 98], [30, 104], [30, 122], [32, 142], [33, 156], [33, 172], [37, 182], [38, 194], [44, 194], [47, 180], [47, 160], [47, 148], [50, 140]] },
  ],
};

const f = (n: number) => Math.round(n * 100) / 100;
function smoothClosed(pts: P[]): string {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
}

/** Fatores de largura por região e sexo (o feminino tem ombros e cintura mais estreitos e quadril mais largo). */
const K: Record<Sex, Record<Grp, number>> = {
  masculino: { up: 1, mid: 1, low: 1 },
  feminino: { up: 0.9, mid: 0.86, low: 1.07 },
};

function hex(c: string): [number, number, number] { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mixc(a: string, b: string, k: number): string {
  const x = hex(a), y = hex(b);
  return '#' + [0, 1, 2].map((i) => Math.round(x[i] * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join('');
}

const NEUTRAL = { light: '#E39A8A', mid: '#B8524C', dark: '#5E1830' };
const SKIN = { light: '#FFD9B8', mid: '#F4A97E', dark: '#B9623F' };
const TENDON = { light: '#FFFFFF', mid: '#F3E7D3', dark: '#BFAE92' };
const OUT = '#2A0614';

export interface AnatomyOpts { view: View; sex: Sex; worked: Map<MuscleId, Level>; prefix?: string }

export function buildAnatomy(o: AnatomyOpts): APrim[] {
  const out: APrim[] = [];
  const pre = o.prefix ?? 'an';
  let n = 0;
  const k = K[o.sex];
  const list = o.view === 'frente' ? FRONT : BACK;
  const scale = (pts: P[], g: Grp, mirror: boolean): P[] => pts.map(([x, y]) => {
    const xx = 50 + (x - 50) * k[g];
    return [mirror ? 100 - xx : xx, y] as P;
  });

  // segundo plano do corpo: silhueta escura que une as peças
  for (const u of UNDER[o.view]) for (const mir of [false, true]) {
    out.push({ t: 'path', d: smoothClosed(scale(u.pts, u.grp, mir)), fill: '#3B0A1A', stroke: OUT, sw: 1.1 });
  }
  // cabeça, pescoço
  head(out, o, pre);

  for (const mus of list) {
    const lvl = mus.m ? o.worked.get(mus.m) : undefined;
    for (const mir of [false, true]) {
      const pts = scale(mus.pts, mus.grp, mir);
      const d = smoothClosed(pts);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const gid = `${pre}g${n}`, cid = `${pre}c${n}`; n++;
      const pal = mus.skin ? SKIN : mus.tendon ? TENDON : lvl ? vivid(mus.m!) : NEUTRAL;
      // luz vindo do alto à esquerda: dá volume e brilho
      const lx = mir ? 1 : 0;
      out.push({ t: 'grad', id: gid, x1: lx ? x1 : x0, y1: y0, x2: lx ? x0 : x1, y2: y1, stops: [[0, pal.light], [0.42, pal.mid], [1, pal.dark]] });
      out.push({ t: 'clip', id: cid, d });
      if (lvl) out.push({ t: 'path', d, stroke: pal.mid, sw: lvl === 'main' ? 3.6 : 2.4, op: lvl === 'main' ? 0.55 : 0.35, pulse: true });
      out.push({ t: 'path', d, fill: `url(#${gid})` });
      // fibras
      if (!mus.skin && !mus.tendon && mus.fib !== undefined) {
        const ang = ((mir ? -mus.fib : mus.fib) * Math.PI) / 180;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0);
        const dx = Math.sin(ang), dy = -Math.cos(ang); // direção das fibras
        const nx = -dy, ny = dx;
        let lines = '';
        for (let t = -R / 2; t <= R / 2; t += 1.5) {
          const px = cx + nx * t, py = cy + ny * t;
          lines += `M${f(px - dx * R)} ${f(py - dy * R)} L${f(px + dx * R)} ${f(py + dy * R)} `;
        }
        out.push({ t: 'path', d: lines, stroke: pal.dark, sw: 0.22, op: lvl ? 0.5 : 0.42, clip: cid });
      }
      // brilho (reflexo)
      if (!mus.skin && !mus.tendon) {
        const hx = mir ? x1 - (x1 - x0) * 0.3 : x0 + (x1 - x0) * 0.3;
        const a: P = [hx, y0 + (y1 - y0) * 0.2], b: P = [hx + (mir ? -1 : 1) * (x1 - x0) * 0.06, y0 + (y1 - y0) * 0.58];
        out.push({ t: 'path', d: `M${f(a[0])} ${f(a[1])} Q${f(a[0] + (mir ? -1 : 1) * (x1 - x0) * 0.12)} ${f((a[1] + b[1]) / 2)} ${f(b[0])} ${f(b[1])}`, stroke: '#FFFFFF', sw: 0.9, op: lvl ? 0.75 : 0.5 });
      }
      // contorno bem definido
      out.push({ t: 'path', d, stroke: lvl ? '#FFFFFF' : OUT, sw: lvl ? 0.75 : 0.65, op: 1 });
      if (lvl) out.push({ t: 'path', d, stroke: OUT, sw: 0.35, op: 0.9 });
    }
  }
  hands(out, o);
  return out;
}

function vivid(m: MuscleId) {
  const c = MUSCLE_COLOR[m];
  return { light: mixc(c, '#FFFFFF', 0.55), mid: mixc(c, '#FFFFFF', 0.08), dark: mixc(c, '#000000', 0.45) };
}

function head(out: APrim[], o: AnatomyOpts, pre: string) {
  const front = o.view === 'frente';
  const kf = o.sex === 'feminino' ? 0.94 : 1;
  const hx = (x: number) => 50 + (x - 50) * kf;
  const skinG = `${pre}hd`;
  out.push({ t: 'grad', id: skinG, x1: 42, y1: 4, x2: 60, y2: 26, stops: [[0, SKIN.light], [0.5, SKIN.mid], [1, SKIN.dark]] });
  // pescoço
  out.push({ t: 'path', d: smoothClosed([[hx(44), 22], [hx(43), 30], [hx(50), 32], [hx(57), 30], [hx(56), 22]]), fill: `url(#${skinG})`, stroke: OUT, sw: 0.7 });
  if (o.sex === 'feminino') {
    // cabelo comprido atrás da cabeça
    out.push({ t: 'path', d: smoothClosed([[39, 12], [37, 26], [38, 42], [44, 46], [50, 40], [56, 46], [62, 42], [63, 26], [61, 12]]), fill: '#2B1B3D', stroke: OUT, sw: 0.7 });
  }
  const hd: P[] = [[50, 3.5], [56.2, 5.5], [58.5, 12], [57, 18.5], [53.5, 23.5], [50, 25], [46.5, 23.5], [43, 18.5], [41.5, 12], [43.8, 5.5]];
  out.push({ t: 'path', d: smoothClosed(hd.map(([x, y]) => [hx(x), y] as P)), fill: `url(#${skinG})`, stroke: OUT, sw: 0.8 });
  const hair = o.sex === 'feminino' ? '#2B1B3D' : '#1B1424';
  if (front) {
    out.push({ t: 'path', d: smoothClosed([[hx(41.6), 10], [hx(42.4), 5], [50, 2.4], [hx(57.6), 5], [hx(58.4), 10], [hx(55), 7.4], [50, 6.6], [hx(45), 7.4]]), fill: hair, stroke: OUT, sw: 0.6 });
  } else {
    out.push({ t: 'path', d: smoothClosed([[hx(41.2), 12], [hx(41.8), 5], [50, 2.4], [hx(58.2), 5], [hx(58.8), 12], [hx(57), 18], [50, 15.6], [hx(43), 18]]), fill: hair, stroke: OUT, sw: 0.6 });
  }
}

function hands(out: APrim[], o: AnatomyOpts) {
  const kk = K[o.sex].up;
  const g = `${o.prefix ?? 'an'}hn`;
  const pts: P[] = [[9, 114], [6, 119], [5.4, 127], [7, 134], [10, 134.6], [12.4, 129], [13.6, 120], [12, 114.4]];
  for (const mir of [false, true]) {
    const q = pts.map(([x, y]) => { const xx = 50 + (x - 50) * kk; return [mir ? 100 - xx : xx, y] as P; });
    const gi = `${g}${mir ? 'r' : 'l'}`;
    const xs = q.map((p) => p[0]);
    out.push({ t: 'grad', id: gi, x1: mir ? Math.max(...xs) : Math.min(...xs), y1: 114, x2: mir ? Math.min(...xs) : Math.max(...xs), y2: 134, stops: [[0, SKIN.light], [0.5, SKIN.mid], [1, SKIN.dark]] });
    out.push({ t: 'path', d: smoothClosed(q), fill: `url(#${gi})`, stroke: OUT, sw: 0.7 });
  }
}

/** Escolhe a vista (frente ou costas) com mais músculos trabalhados. */
const BACK_ONLY: MuscleId[] = ['dorsal', 'romboides', 'lombar', 'gluteos', 'posterior-coxa', 'triceps'];
const FRONT_ONLY: MuscleId[] = ['peitoral', 'abdomen', 'biceps', 'quadriceps', 'flexores-quadril', 'core-profundo', 'adutores', 'obliquos'];
export function bestView(muscles: MuscleId[]): View {
  const b = muscles.filter((m) => BACK_ONLY.includes(m)).length;
  const fr = muscles.filter((m) => FRONT_ONLY.includes(m)).length;
  return b > fr ? 'costas' : 'frente';
}
