export type Kind = 'bpm' | 'spo2' | 'pressao';
export interface Measurement {
  id?: number; kind: Kind; v1: number; v2?: number | null; v3?: number | null;
  quality?: number | null; context: string; note: string; source: string; at: number;
}
export type Range = 'dia' | 'semana' | 'mes';

export function bucketKey(ts: number, range: Range): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  if (range === 'dia') return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}h`;
  if (range === 'semana') return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function rangeStart(now: number, range: Range): number {
  const day = 86400000;
  return now - (range === 'dia' ? day : range === 'semana' ? 7 * day : 30 * day);
}

export interface Point { key: string; at: number; v1: number; v2: number | null; n: number }

/** Médias por bucket (hora no dia; dia na semana e no mês). */
export function series(list: Measurement[], kind: Kind, range: Range, now = Date.now()): Point[] {
  const from = rangeStart(now, range);
  const groups = new Map<string, Measurement[]>();
  for (const m of list) {
    if (m.kind !== kind || m.at < from || m.at > now + 60000) continue;
    const k = bucketKey(m.at, range);
    groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  return [...groups.entries()]
    .map(([key, ms]) => ({
      key, at: Math.min(...ms.map((m) => m.at)), n: ms.length,
      v1: Math.round(avg(ms.map((m) => m.v1)) * 10) / 10,
      v2: ms.some((m) => m.v2 != null) ? Math.round(avg(ms.filter((m) => m.v2 != null).map((m) => m.v2 as number)) * 10) / 10 : null,
    }))
    .sort((a, b) => a.at - b.at);
}

export function summary(list: Measurement[], kind: Kind, range: Range, now = Date.now()) {
  const from = rangeStart(now, range);
  const v = list.filter((m) => m.kind === kind && m.at >= from && m.at <= now + 60000).map((m) => m.v1);
  if (!v.length) return null;
  return { min: Math.min(...v), max: Math.max(...v), avg: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10, n: v.length };
}
