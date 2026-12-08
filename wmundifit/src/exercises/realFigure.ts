/**
 * Boneco "anatomia muscular": gera, a partir das mesmas poses do boneco simples,
 * formas de músculos com fibras, tendões, sombras e destaque do músculo trabalhado.
 * Função pura (sem React): devolve uma lista de primitivas de desenho.
 */
import { MUSCLE_COLOR, MUSCLE_SEGMENTS, type SegmentId } from './muscles';
import type { MuscleId, Point, Pose } from './types';

export type BodySex = 'masculino' | 'feminino';

export type Prim =
  | { t: 'grad'; id: string; x1: number; y1: number; x2: number; y2: number; stops: [number, string][] }
  | { t: 'clip'; id: string; d: string }
  | { t: 'path'; d: string; fill?: string; stroke?: string; sw?: number; op?: number; clip?: string; dash?: string };

type V = [number, number];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k];
const len = (a: V) => Math.hypot(a[0], a[1]) || 1e-6;
const norm = (a: V): V => mul(a, 1 / len(a));
const lerp = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const f = (n: number) => Math.round(n * 100) / 100;
const deg = (a: V) => (Math.atan2(a[1], a[0]) * 180) / Math.PI;

/** Curva suave fechada passando pelos pontos (Catmull-Rom -> Bézier). */
function smoothClosed(pts: V[]): string {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6));
    const c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
}
function smoothOpen(pts: V[]): string {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6));
    const c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Elipse (com rotação) como caminho: assim o recorte (clip) funciona igual no navegador e no aparelho. */
function ellPath(cx: number, cy: number, rx: number, ry: number, rotDeg = 0): string {
  const r = (rotDeg * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r), k = 0.5523;
  const P = (x: number, y: number) => `${f(cx + x * co - y * si)} ${f(cy + x * si + y * co)}`;
  return `M${P(rx, 0)} C${P(rx, ry * k)} ${P(rx * k, ry)} ${P(0, ry)} C${P(-rx * k, ry)} ${P(-rx, ry * k)} ${P(-rx, 0)} C${P(-rx, -ry * k)} ${P(-rx * k, -ry)} ${P(0, -ry)} C${P(rx * k, -ry)} ${P(rx, -ry * k)} ${P(rx, 0)} Z`;
}
type EllArg = { cx: number; cy: number; rx: number; ry: number; rot?: number; fill?: string; stroke?: string; sw?: number; op?: number; clip?: string };
const ell = (e: EllArg): Prim => ({ t: 'path', d: ellPath(e.cx, e.cy, e.rx, e.ry, e.rot ?? 0), fill: e.fill, stroke: e.stroke, sw: e.sw, op: e.op, clip: e.clip });

/** Paleta de músculo (tons de anatomia: vermelho-terra, com luzes e sombras). */
const C = {
  dark: '#7A2A19', mid: '#C45A3A', base: '#DC7852', light: '#F7A67C', hi: '#FFD3B2',
  tendon: '#EBDCC8', tendonDk: '#B9A58C', skin: '#E8B796', skinDk: '#B98160', hairM: '#3B2A22', hairF: '#6B3A22',
  line: 'rgba(52,10,4,0.75)', fiber: 'rgba(70,14,6,0.32)',
};
const FAR = { dark: '#4A160D', mid: '#8A3622', base: '#A24D34', light: '#C37857', hi: '#D79A7C' };

interface Dims { arm: number; leg: number; chest: number; waist: number; hip: number; bust: number; glute: number }
const DIMS: Record<BodySex, Dims> = {
  masculino: { arm: 1.38, leg: 1.28, chest: 1.3, waist: 1.0, hip: 1.0, bust: 0, glute: 1 },
  feminino: { arm: 1.08, leg: 1.18, chest: 1.0, waist: 0.82, hip: 1.25, bust: 1, glute: 1.3 },
};

type Colored = Map<SegmentId, { m: MuscleId; main: boolean }[]>;

interface Ctx { out: Prim[]; id: number; pre: string; face: V; frontal: boolean; cx: number; sex: BodySex; d: Dims; colored: Colored; primary: MuscleId[]; secondary: MuscleId[] }
const nid = (c: Ctx, p: string) => `${c.pre}${p}${c.id++}`;

/** Gradiente perpendicular ao eixo, para dar volume (claro no centro, escuro nas bordas). */
function volumeGrad(c: Ctx, a: V, b: V, hw: number, far: boolean, bias = 0.0): string {
  const id = nid(c, 'g');
  const ax = norm(sub(b, a));
  const n: V = [ax[1], -ax[0]];
  const mid = lerp(a, b, 0.5);
  const p1 = add(mid, mul(n, -hw)), p2 = add(mid, mul(n, hw));
  const P = far ? FAR : C;
  c.out.push({ t: 'grad', id, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stops: [[0, P.dark], [0.22 + bias, P.mid], [0.5 + bias, P.light], [0.74, P.base], [1, P.dark]] });
  return id;
}

/** Contorno de um membro: perfil de meia-largura ao longo do eixo (com bojo do músculo). */
function limbOutline(a: V, b: V, prof: [number, number][], capA = 0.55, capB = 0.5): { pts: V[]; left: V[]; right: V[]; axis: V; n: V } {
  const ax = norm(sub(b, a));
  const n: V = [ax[1], -ax[0]];
  const L = len(sub(b, a));
  const left: V[] = [], right: V[] = [];
  for (const [t, hw] of prof) {
    const p = lerp(a, b, t);
    left.push(add(p, mul(n, hw)));
    right.push(add(p, mul(n, -hw)));
  }
  const h0 = prof[0][1], h1 = prof[prof.length - 1][1];
  const start: V = sub(a, mul(ax, h0 * capA));
  const end: V = add(b, mul(ax, h1 * capB));
  const pts: V[] = [start, ...left, end, ...right.slice().reverse()];
  void L;
  return { pts, left, right, axis: ax, n };
}

function fibers(c: Ctx, o: { left: V[]; right: V[] }, clip: string, count = 5, op = 0.32) {
  for (let i = 1; i <= count; i++) {
    const k = i / (count + 1);
    const line = o.left.map((l, j) => lerp(l, o.right[j], k));
    c.out.push({ t: 'path', d: smoothOpen(line), stroke: `rgba(70,14,6,${op})`, sw: 0.32, clip });
  }
}

function worked(m: { m: MuscleId; main: boolean }[] | undefined): { color: string; op: number }[] {
  return (m ?? []).map((x) => ({ color: MUSCLE_COLOR[x.m], op: x.main ? 0.78 : 0.5 }));
}

interface Belly { role: 'front' | 'back'; off: number; w: number; t0: number; t1: number; muscles: MuscleId[]; peak?: number }
interface LimbSpec { from: V; to: V; prof: [number, number][]; far: boolean; bellies: Belly[]; seg: SegmentId }

function profAt(prof: [number, number][], t: number): number {
  if (t <= prof[0][0]) return prof[0][1];
  for (let i = 1; i < prof.length; i++) {
    if (t <= prof[i][0]) {
      const [t0, w0] = prof[i - 1], [t1, w1] = prof[i];
      return w0 + (w1 - w0) * ((t - t0) / (t1 - t0 || 1));
    }
  }
  return prof[prof.length - 1][1];
}

/** Um ventre muscular: fuso com gradiente próprio, fibras convergindo nos tendões e brilho. */
function belly(c: Ctx, s: LimbSpec, bl: Belly, side: number) {
  const ax = norm(sub(s.to, s.from));
  const n: V = [ax[1], -ax[0]];
  const N = 11;
  const left: V[] = [], right: V[] = [], mid: V[] = [];
  const peak = bl.peak ?? 0.5;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const t = bl.t0 + (bl.t1 - bl.t0) * u;
    const hw = profAt(s.prof, t);
    // forma de fuso: pontas finas, ventre no "peak"
    const sh = u < peak ? Math.sin((u / peak) * Math.PI / 2) : Math.cos(((u - peak) / (1 - peak)) * Math.PI / 2);
    const half = Math.max(0.16, Math.pow(sh, 0.45)) * hw * bl.w;
    const ctr = add(lerp(s.from, s.to, t), mul(n, side * bl.off * hw));
    left.push(add(ctr, mul(n, half)));
    right.push(add(ctr, mul(n, -half)));
    mid.push(ctr);
  }
  const d = smoothClosed([...left, ...right.slice().reverse()]);
  const clipId = nid(c, 'c');
  c.out.push({ t: 'clip', id: clipId, d });
  const P = s.far ? FAR : C;
  const hwMax = Math.max(...left.map((l, i) => len(sub(l, right[i])))) / 2;
  const g = volumeGrad(c, mid[0], mid[N - 1], hwMax, s.far, 0.02);
  c.out.push({ t: 'path', d, fill: `url(#${g})` });
  fibers(c, { left, right }, clipId, 8, s.far ? 0.4 : 0.34);
  // brilho do ventre
  const hl = mid.slice(2, N - 2).map((q, i) => add(q, mul(n, side * 0.0 + hwMax * 0.18 * (i % 2 ? 1 : 1))));
  c.out.push({ t: 'path', d: smoothOpen(hl), stroke: P.hi, sw: 0.8, op: s.far ? 0.14 : 0.3, clip: clipId });
  // músculo trabalhado
  const st = bl.muscles.map((m) => muscleState(c, m)).filter(Boolean).sort((x, y) => y!.op - x!.op)[0];
  if (st) {
    c.out.push({ t: 'path', d, fill: st.color, op: st.op * 0.55, clip: clipId });
    c.out.push({ t: 'path', d, stroke: st.color, sw: 1.3, op: 0.9 });
  }
  // tendões saindo das pontas
  const tA = sub(mid[0], mul(ax, len(sub(s.to, s.from)) * 0.07));
  const tB = add(mid[N - 1], mul(ax, len(sub(s.to, s.from)) * 0.07));
  c.out.push({ t: 'path', d: `M${f(tA[0])} ${f(tA[1])} L${f(mid[0][0])} ${f(mid[0][1])}`, stroke: C.tendon, sw: 0.9, op: s.far ? 0.6 : 0.95 });
  c.out.push({ t: 'path', d: `M${f(mid[N - 1][0])} ${f(mid[N - 1][1])} L${f(tB[0])} ${f(tB[1])}`, stroke: C.tendon, sw: 0.9, op: s.far ? 0.6 : 0.95 });
  c.out.push({ t: 'path', d, stroke: 'rgba(40,6,2,0.8)', sw: 0.4 });
}

function drawLimb(c: Ctx, s: LimbSpec) {
  const o = limbOutline(s.from, s.to, s.prof);
  const d = smoothClosed(o.pts);
  // base escura: as frestas entre os ventres
  c.out.push({ t: 'path', d, fill: s.far ? '#5A2216' : '#8A3624' });
  const sideSign = (o.n[0] * c.face[0] + o.n[1] * c.face[1]) >= 0 ? 1 : -1;
  const cx = (s.from[0] + s.to[0]) / 2;
  const order = c.frontal ? [...s.bellies].sort((x, y) => (x.role === 'back' ? -1 : 1) - (y.role === 'back' ? -1 : 1)) : s.bellies;
  for (const bl of order) {
    if (c.frontal) {
      // de frente: o ventre anterior ocupa o centro; o outro aparece como ventre lateral por baixo
      const outward = cx < c.cx ? -1 : 1;
      if (bl.role === 'back') belly(c, s, { ...bl, off: 0.55, w: 0.55 }, outward * (o.n[0] >= 0 ? 1 : -1));
      else belly(c, s, { ...bl, off: 0.0, w: Math.min(0.92, bl.w + 0.3) }, 1);
    } else belly(c, s, bl, bl.role === 'back' ? -sideSign : sideSign);
  }
  c.out.push({ t: 'path', d, stroke: C.line, sw: 0.45 });
}

function drawHand(c: Ctx, ha: V, el: V, far: boolean) {
  const ax = norm(sub(ha, el));
  const p = add(ha, mul(ax, 1.9));
  c.out.push(ell({ cx: p[0], cy: p[1], rx: 2.7, ry: 1.7, rot: deg(ax), fill: far ? '#9C8873' : C.tendon, stroke: C.line, sw: 0.4 }));
  const q = add(ha, mul(ax, 3.6));
  c.out.push(ell({ cx: q[0], cy: q[1], rx: 1.4, ry: 1.0, rot: deg(ax), fill: far ? '#8A7761' : C.tendonDk, op: 0.9 }));
}
function drawFoot(c: Ctx, kn: V, ft: V, far: boolean, face: V) {
  const ax = norm(sub(ft, kn));
  let dir: V = [ax[1], -ax[0]];
  if (dir[0] * face[0] + dir[1] * face[1] < 0) dir = mul(dir, -1);
  const p = add(add(ft, mul(dir, 2.6)), mul(ax, 0.5));
  c.out.push(ell({ cx: p[0], cy: p[1], rx: 4.6, ry: 1.9, rot: deg(dir), fill: far ? '#9C8873' : C.tendon, stroke: C.line, sw: 0.4 }));
  const h = add(ft, mul(dir, -0.4));
  c.out.push(ell({ cx: h[0], cy: h[1], rx: 1.9, ry: 2.0, rot: deg(dir), fill: far ? '#8A7761' : C.tendonDk, op: 0.85 }));
}

/** Zona do tronco (faixa entre duas alturas do eixo, num dos lados). */
function zone(neck: V, hip: V, n: V, t0: number, t1: number, side: -1 | 0 | 1, big = 30): string {
  const a = lerp(neck, hip, t0), b = lerp(neck, hip, t1);
  const inner = side === 0 ? -big : 0;
  const outer = side === -1 ? 0 : big;
  const sgn = side === -1 ? -1 : 1;
  const lo = side === -1 ? -big : inner, hi = side === -1 ? 0 : outer;
  void sgn;
  const m = lerp(a, b, 0.5);
  const p = [add(a, mul(n, lo)), add(a, mul(n, (lo + hi) / 2)), add(a, mul(n, hi)), add(m, mul(n, hi)), add(b, mul(n, hi)), add(b, mul(n, (lo + hi) / 2)), add(b, mul(n, lo)), add(m, mul(n, lo))];
  const q = p.map((v, i) => (i === 1 || i === 5 ? lerp(v, m, 0.18) : v));
  return smoothClosed(q);
}

const CHEST: MuscleId[] = ['peitoral'];
const ABS: MuscleId[] = ['abdomen', 'core-profundo', 'flexores-quadril'];
const BACK: MuscleId[] = ['dorsal', 'romboides'];
const LOW: MuscleId[] = ['lombar'];

function muscleState(c: Ctx, m: MuscleId): { color: string; op: number } | null {
  if (c.primary.includes(m)) return { color: MUSCLE_COLOR[m], op: 0.78 };
  if (c.secondary.includes(m)) return { color: MUSCLE_COLOR[m], op: 0.5 };
  return null;
}

/** Tronco de perfil (vista lateral). */
function drawTorsoSide(c: Ctx, p: Pose, face: V) {
  const neck = p.neck as V, hip = p.hip as V;
  const L = len(sub(hip, neck));
  const axis = norm(sub(hip, neck));
  const n: V = face;
  const d = c.d;
  const bust = c.sex === 'feminino' ? 1 : 0;
  // meia-espessura frente/costas ao longo do tronco (t = 0 pescoço .. 1 quadril)
  const frontProf: [number, number][] = [[0, 0.12], [0.12, 0.2 * d.chest + 0.04 * bust], [0.24, 0.26 * d.chest + 0.08 * bust], [0.42, 0.2 * d.waist + 0.01], [0.7, 0.18 * d.waist], [1, 0.21 * d.hip]];
  const backProf: [number, number][] = [[0, 0.14], [0.12, 0.23 * d.chest], [0.3, 0.25 * d.chest], [0.55, 0.17], [0.78, 0.2 * d.glute], [1, 0.25 * d.glute]];
  const fr = frontProf.map(([t, w]) => add(lerp(neck, hip, t), mul(n, w * L)));
  const bk = backProf.map(([t, w]) => add(lerp(neck, hip, t), mul(n, -w * L)));
  const top = add(lerp(neck, hip, -0.05), mul(axis, 0));
  const pts: V[] = [top, ...fr, add(hip, mul(axis, L * 0.1)), ...bk.slice().reverse()];
  const dd = smoothClosed(pts);
  const clipId = nid(c, 'c');
  c.out.push({ t: 'clip', id: clipId, d: dd });
  const g = volumeGrad(c, neck, hip, L * 0.22, false, 0.04);
  c.out.push({ t: 'path', d: dd, fill: `url(#${g})` });
  // fibras do dorso e do abdômen
  const l1 = fr.map((q, i) => lerp(q, bk[i], 0.3));
  const l2 = fr.map((q, i) => lerp(q, bk[i], 0.7));
  c.out.push({ t: 'path', d: smoothOpen(l1), stroke: C.fiber, sw: 0.35, clip: clipId });
  c.out.push({ t: 'path', d: smoothOpen(l2), stroke: C.fiber, sw: 0.35, clip: clipId });
  // tendão central do abdômen (linha branca) e divisões
  const front = (t: number, k: number) => add(lerp(neck, hip, t), mul(n, L * (k)));
  for (const t of [0.5, 0.6, 0.7]) {
    c.out.push({ t: 'path', d: `M${f(front(t, 0.0)[0])} ${f(front(t, 0.0)[1])} L${f(front(t, 0.2)[0])} ${f(front(t, 0.2)[1])}`, stroke: C.tendon, sw: 0.7, clip: clipId, op: 0.9 });
  }
  // contorno do peitoral
  const pec = [front(0.14, 0.1), front(0.24, 0.16 * d.chest + 0.04 * bust), front(0.34, 0.1)];
  c.out.push({ t: 'path', d: smoothOpen(pec), stroke: 'rgba(60,10,4,0.7)', sw: 0.5, clip: clipId });
  // trapézio / escápula (costas)
  const back = (t: number, k: number) => add(lerp(neck, hip, t), mul(n, -L * k));
  c.out.push({ t: 'path', d: smoothOpen([back(0.02, 0.1), back(0.14, 0.17), back(0.3, 0.1)]), stroke: C.tendon, sw: 0.7, clip: clipId, op: 0.8 });
  c.out.push({ t: 'path', d: smoothOpen([back(0.2, 0.02), back(0.4, 0.08), back(0.62, 0.05)]), stroke: C.tendon, sw: 0.5, clip: clipId, op: 0.6 });
  // glúteo
  const gl = add(lerp(neck, hip, 0.98), mul(n, -L * 0.1));
  c.out.push(ell({ cx: gl[0], cy: gl[1], rx: L * 0.2 * d.glute, ry: L * 0.17 * d.glute, rot: deg(axis), fill: C.base, op: 0.55, clip: clipId }));
  c.out.push({ t: 'path', d: smoothOpen([back(0.84, 0.2), back(0.94, 0.12), back(1.04, 0.06)]), stroke: 'rgba(60,10,4,0.55)', sw: 0.45, clip: clipId });
  // seio (feminino)
  if (bust) {
    const b = front(0.26, 0.16);
    c.out.push(ell({ cx: b[0], cy: b[1], rx: L * 0.1, ry: L * 0.13, rot: deg(axis), fill: C.hi, op: 0.2, clip: clipId }));
  }
  // destaque dos músculos trabalhados
  const hl = (list: MuscleId[], t0: number, t1: number, side: -1 | 0 | 1) => {
    for (const m of list) {
      const st = muscleState(c, m);
      if (!st) continue;
      c.out.push({ t: 'path', d: zone(neck, hip, n, t0, t1, side), fill: st.color, op: st.op * 0.65, clip: clipId });
    }
  };
  hl(CHEST, 0.08, 0.4, 1);
  hl(ABS, 0.4, 1, 1);
  hl(BACK, 0.1, 0.6, -1);
  hl(LOW, 0.55, 1, -1);
  hl(['obliquos'], 0.42, 0.92, 0);
  hl(['trapezio'], -0.05, 0.22, -1);
  const gst = muscleState(c, 'gluteos');
  if (gst) c.out.push(ell({ cx: gl[0], cy: gl[1], rx: L * 0.2 * d.glute, ry: L * 0.17 * d.glute, rot: deg(axis), fill: gst.color, op: gst.op * 0.7, clip: clipId }));
  c.out.push({ t: 'path', d: dd, stroke: C.line, sw: 0.5 });
}

/** Tronco de frente (poses com os ombros abertos). */
function drawTorsoFront(c: Ctx, p: Pose) {
  const neck = p.neck as V, hip = p.hip as V;
  const shL = p.shL as V, shR = p.shR as V;
  const cx = (neck[0] + hip[0]) / 2;
  const sw = Math.abs(shR[0] - shL[0]);
  const L = len(sub(hip, neck));
  const d = c.d;
  const wW = sw * 0.34 * d.waist + 1.2;
  const hW = sw * 0.36 * d.hip + 1.6;
  const mid = lerp(neck, hip, 0.62);
  const pts: V[] = [
    [shL[0] - 2.2, shL[1] - 1.2], [lerp(shL, shR, 0.5)[0] - 0.01, neck[1] - 0.6], [shR[0] + 2.2, shR[1] - 1.2],
    [shR[0] + 1.2, shR[1] + L * 0.2], [mid[0] + wW, mid[1]], [hip[0] + hW, hip[1] + 1.2],
    [hip[0], hip[1] + 3.2],
    [hip[0] - hW, hip[1] + 1.2], [mid[0] - wW, mid[1]], [shL[0] - 1.2, shL[1] + L * 0.2],
  ];
  const dd = smoothClosed(pts);
  const clipId = nid(c, 'c');
  c.out.push({ t: 'clip', id: clipId, d: dd });
  const g = nid(c, 'g');
  c.out.push({ t: 'grad', id: g, x1: cx - sw, y1: 0, x2: cx + sw, y2: 0, stops: [[0, C.dark], [0.25, C.mid], [0.5, C.light], [0.75, C.mid], [1, C.dark]] });
  c.out.push({ t: 'path', d: dd, fill: `url(#${g})` });
  // peitorais
  const pecY = neck[1] + L * 0.2;
  for (const s of [-1, 1]) {
    const e: V = [cx + s * sw * 0.2, pecY];
    const st = muscleState(c, 'peitoral');
    c.out.push(ell({ cx: e[0], cy: e[1], rx: sw * 0.2, ry: L * 0.13 * d.chest, rot: s * -14, fill: st ? st.color : C.base, op: st ? st.op : 0.55, stroke: C.line, sw: 0.4, clip: clipId }));
    if (c.sex === 'feminino') c.out.push(ell({ cx: e[0] + s * 0.5, cy: e[1] + 1, rx: sw * 0.13, ry: L * 0.09, fill: C.hi, op: 0.22, clip: clipId }));
  }
  // linha alba + abdômen em blocos
  c.out.push({ t: 'path', d: `M${f(cx)} ${f(neck[1] + 1)} L${f(cx)} ${f(hip[1])}`, stroke: C.tendon, sw: 0.9, clip: clipId, op: 0.95 });
  const absSt = muscleState(c, 'abdomen') ?? muscleState(c, 'core-profundo');
  for (let r = 0; r < 3; r++) {
    const y = neck[1] + L * (0.42 + r * 0.17);
    for (const s of [-1, 1]) {
      c.out.push(ell({ cx: cx + s * sw * 0.1, cy: y + 1.2, rx: sw * 0.085, ry: L * 0.065, fill: absSt ? absSt.color : C.base, op: absSt ? absSt.op : 0.4, stroke: 'rgba(235,220,200,0.6)', sw: 0.5, clip: clipId }));
    }
    c.out.push({ t: 'path', d: `M${f(cx - sw * 0.2)} ${f(y - 2.6)} L${f(cx + sw * 0.2)} ${f(y - 2.6)}`, stroke: C.tendon, sw: 0.5, clip: clipId, op: 0.7 });
  }
  // oblíquos / serrátil
  const obl = muscleState(c, 'obliquos');
  for (const s of [-1, 1]) {
    c.out.push({ t: 'path', d: `M${f(cx + s * sw * 0.3)} ${f(neck[1] + L * 0.38)} Q${f(cx + s * sw * 0.42)} ${f(neck[1] + L * 0.6)} ${f(cx + s * sw * 0.3)} ${f(hip[1])}`, stroke: obl ? obl.color : C.tendonDk, sw: obl ? 3 : 0.6, op: obl ? 0.55 : 0.7, clip: clipId });
  }
  c.out.push({ t: 'path', d: dd, stroke: C.line, sw: 0.5 });
}

function drawShoulderCap(c: Ctx, sh: V, el: V, far: boolean) {
  const ax = norm(sub(el, sh));
  const cen = add(sh, mul(ax, 1.6));
  const rot = deg(ax) - 90;
  const st = muscleState(c, 'deltoide');
  c.out.push(ell({ cx: cen[0], cy: cen[1], rx: 3.2 * c.d.arm, ry: 5.2 * c.d.arm, rot, fill: far ? FAR.base : C.base, stroke: C.line, sw: 0.45 }));
  c.out.push(ell({ cx: cen[0] - 0.6, cy: cen[1] - 0.6, rx: 1.4 * c.d.arm, ry: 2.8 * c.d.arm, rot, fill: C.hi, op: far ? 0.12 : 0.3 }));
  if (st) c.out.push(ell({ cx: cen[0], cy: cen[1], rx: 3.2 * c.d.arm, ry: 5.2 * c.d.arm, rot, fill: st.color, op: st.op * 0.7, stroke: st.color, sw: 1.2 }));
}

function drawHead(c: Ctx, p: Pose, face: V) {
  const head = p.head as V, neck = p.neck as V;
  const ax = norm(sub(head, neck));
  // pescoço (esternocleidomastóideo)
  drawLimbSimple(c, neck, add(head, mul(ax, -3)), [[0, 2.7], [0.5, 2.1], [1, 2.2]]);
  const rot = deg(ax) - 90;
  c.out.push(ell({ cx: head[0], cy: head[1], rx: 5.3, ry: 6.7, rot, fill: C.skin, stroke: C.line, sw: 0.45 }));
  c.out.push(ell({ cx: head[0] + face[0] * 1.4, cy: head[1] + face[1] * 1.4, rx: 3.3, ry: 5, rot, fill: '#F6D2B8', op: 0.55 }));
  // nariz e orelha
  const nose = add(head, mul(face, 5.3));
  c.out.push(ell({ cx: nose[0], cy: nose[1] + 0.9, rx: 1.1, ry: 0.9, fill: C.skinDk, op: 0.9 }));
  const ear = add(add(head, mul(face, -1.2)), mul(ax, 0.6));
  c.out.push(ell({ cx: ear[0], cy: ear[1], rx: 1.1, ry: 1.5, rot, fill: C.skinDk, op: 0.85 }));
  // cabelo
  const hair = c.sex === 'feminino' ? C.hairF : C.hairM;
  const top = add(head, mul(ax, 3.2));
  c.out.push(ell({ cx: top[0] - face[0] * 0.9, cy: top[1] - face[1] * 0.9, rx: 5.5, ry: 3.9, rot, fill: hair, stroke: 'rgba(30,15,8,0.7)', sw: 0.3 }));
  if (c.sex === 'feminino') {
    const tail = add(add(head, mul(face, -5.2)), mul(ax, 1.2));
    c.out.push(ell({ cx: tail[0], cy: tail[1] + 2.8, rx: 1.9, ry: 4.6, rot: rot + 12 * (face[0] >= 0 ? 1 : -1), fill: hair, stroke: 'rgba(30,15,8,0.7)', sw: 0.3 }));
  }
}

function drawLimbSimple(c: Ctx, a: V, b: V, prof: [number, number][]) {
  const o = limbOutline(a, b, prof, 0.2, 0.2);
  const d = smoothClosed(o.pts);
  const clipId = nid(c, 'c');
  c.out.push({ t: 'clip', id: clipId, d });
  const g = volumeGrad(c, a, b, prof[0][1], false);
  c.out.push({ t: 'path', d, fill: `url(#${g})` });
  fibers(c, o, clipId, 3, 0.3);
  const st = muscleState(c, 'trapezio');
  if (st) c.out.push({ t: 'path', d, fill: st.color, op: st.op * 0.5, clip: clipId });
  c.out.push({ t: 'path', d, stroke: C.line, sw: 0.45 });
}

export function buildRealFigure(pose: Pose, sex: BodySex, colored: Colored, primary: MuscleId[], secondary: MuscleId[], idPrefix = 'rf'): Prim[] {
  const neck = pose.neck as V, hip = pose.hip as V;
  const axis = norm(sub(hip, neck));
  const face: V = [axis[1], -axis[0]]; // para onde o peito aponta
  const frontal = Math.abs(pose.shL[0] - pose.shR[0]) >= 8;
  const c: Ctx = { out: [], id: 0, pre: idPrefix, face, frontal, cx: (neck[0] + hip[0]) / 2, sex, d: DIMS[sex], colored, primary, secondary };
  const d = c.d;

  const arm = (sh: Point, el: Point, ha: Point, far: boolean, side: 'esq' | 'dir') => {
    drawLimb(c, { from: sh as V, to: el as V, far, seg: side === 'esq' ? 'braco-esq' : 'braco-dir',
      prof: [[0, 2.8 * d.arm], [0.25, 3.0 * d.arm], [0.5, 3.2 * d.arm], [0.8, 2.5 * d.arm], [1, 2.0 * d.arm]],
      bellies: [
        { role: 'front', off: 0.42, w: 0.6, t0: 0.1, t1: 0.97, peak: 0.45, muscles: ['biceps'] },
        { role: 'back', off: 0.4, w: 0.64, t0: 0.04, t1: 0.95, peak: 0.4, muscles: ['triceps'] },
      ] });
    drawLimb(c, { from: el as V, to: ha as V, far, seg: side === 'esq' ? 'antebraco-esq' : 'antebraco-dir',
      prof: [[0, 2.1 * d.arm], [0.22, 2.6 * d.arm], [0.6, 1.9 * d.arm], [1, 1.4 * d.arm]],
      bellies: [
        { role: 'front', off: 0.42, w: 0.6, t0: 0.03, t1: 0.92, peak: 0.3, muscles: ['antebraco'] },
        { role: 'back', off: 0.42, w: 0.6, t0: 0.03, t1: 0.92, peak: 0.3, muscles: ['antebraco'] },
      ] });
    drawHand(c, ha as V, el as V, far);
  };
  const leg = (kn: Point, ft: Point, far: boolean, side: 'esq' | 'dir') => {
    drawLimb(c, { from: hip, to: kn as V, far, seg: side === 'esq' ? 'coxa-esq' : 'coxa-dir',
      prof: [[0, 4.6 * d.leg], [0.25, 5.1 * d.leg], [0.5, 4.6 * d.leg], [0.85, 3.3 * d.leg], [1, 2.9 * d.leg]],
      bellies: [
        { role: 'front', off: 0.4, w: 0.62, t0: 0.03, t1: 0.95, peak: 0.42, muscles: ['quadriceps', 'flexores-quadril', 'adutores'] },
        { role: 'back', off: 0.42, w: 0.6, t0: 0.05, t1: 0.97, peak: 0.45, muscles: ['posterior-coxa', 'abdutores'] },
      ] });
    drawLimb(c, { from: kn as V, to: ft as V, far, seg: side === 'esq' ? 'perna-esq' : 'perna-dir',
      prof: [[0, 2.9 * d.leg], [0.22, 3.4 * d.leg], [0.55, 2.5 * d.leg], [1, 1.7 * d.leg]],
      bellies: [
        { role: 'front', off: 0.6, w: 0.42, t0: 0.06, t1: 0.9, peak: 0.35, muscles: [] },
        { role: 'back', off: 0.3, w: 0.72, t0: 0.02, t1: 0.8, peak: 0.3, muscles: ['panturrilha'] },
      ] });
    drawFoot(c, kn as V, ft as V, far, face);
  };

  // ordem de desenho: membros distantes, tronco, membros próximos, cabeça
  arm(pose.shL, pose.elL, pose.haL, true, 'esq');
  leg(pose.knL, pose.ftL, true, 'esq');
  if (frontal) drawTorsoFront(c, pose); else drawTorsoSide(c, pose, face);
  leg(pose.knR, pose.ftR, false, 'dir');
  drawShoulderCap(c, pose.shL as V, pose.elL as V, true);
  drawHead(c, pose, face);
  arm(pose.shR, pose.elR, pose.haR, false, 'dir');
  drawShoulderCap(c, pose.shR as V, pose.elR as V, false);
  void MUSCLE_SEGMENTS;
  return c.out;
}
