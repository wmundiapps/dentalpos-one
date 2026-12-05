import type { Mode, ProfessionalInput, ProfessionalKind } from './types';

export interface QueueItem { path: string; body: unknown }
export interface Queue {
  push(item: QueueItem): void | Promise<void>;
  all(): QueueItem[] | Promise<QueueItem[]>;
}

export class MemoryQueue implements Queue {
  private items: QueueItem[] = [];
  push(item: QueueItem) { this.items.push(item); }
  all() { return [...this.items]; }
}

export const defaultQueue: Queue = new MemoryQueue();

export interface EvaluationRequest {
  studentName: string;
  city: string;
  kind: ProfessionalKind;
  mode: Mode;
  professionalId?: string;
}

export interface PublicProfessional {
  id: string; name: string; kind: ProfessionalKind; council: string;
  city: string; state: string; modes: Mode[]; firstEvaluationCents: number; bio?: string;
}

export type ApiResult<T = unknown> = { queued: true } | { queued: false; ok: boolean; status: number; data: T };

function baseUrl(): string | undefined {
  return process.env.EXPO_PUBLIC_API_URL || undefined;
}

async function send<T>(path: string, body: unknown, queue: Queue, f: typeof fetch): Promise<ApiResult<T>> {
  const base = baseUrl();
  if (!base) { await queue.push({ path, body }); return { queued: true }; }
  try {
    const r = await f(base.replace(/\/$/, '') + path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = (await r.json().catch(() => ({}))) as T;
    return { queued: false, ok: r.ok, status: r.status, data };
  } catch {
    await queue.push({ path, body });
    return { queued: true };
  }
}

export function submitProfessional(input: ProfessionalInput, queue: Queue = defaultQueue, f: typeof fetch = fetch) {
  return send('/professionals', input, queue, f);
}

/** Só envia nome, cidade e tipo de profissional (nenhum dado de saúde). */
export function requestEvaluation(req: EvaluationRequest, queue: Queue = defaultQueue, f: typeof fetch = fetch) {
  const body = { studentName: req.studentName, city: req.city, kind: req.kind, mode: req.mode, professionalId: req.professionalId };
  return send('/evaluations', body, queue, f);
}

export async function searchProfessionals(
  q: { city?: string; kind?: ProfessionalKind; mode?: Mode } = {}, f: typeof fetch = fetch,
): Promise<PublicProfessional[]> {
  const base = baseUrl();
  if (!base) return [];
  const p = new URLSearchParams();
  if (q.city) p.set('city', q.city);
  if (q.kind) p.set('kind', q.kind);
  if (q.mode) p.set('mode', q.mode);
  try {
    const r = await f(`${base.replace(/\/$/, '')}/professionals?${p}`);
    if (!r.ok) return [];
    return (await r.json()) as PublicProfessional[];
  } catch { return []; }
}
