import { promises as fs } from 'fs';
import { randomUUID } from 'crypto';
import type { Mode, ProfessionalInput, ProfessionalKind } from '../src/pro/types';

export interface ProfessionalRecord extends ProfessionalInput { id: string; status: 'pendente' | 'aprovado'; createdAt: string }
export interface EvaluationRecord { id: string; studentName: string; city: string; kind: ProfessionalKind; mode: Mode; professionalId?: string; createdAt: string }
interface Db { professionals: ProfessionalRecord[]; evaluations: EvaluationRecord[] }

export class Store {
  constructor(private file: string) {}
  private async load(): Promise<Db> {
    try { return JSON.parse(await fs.readFile(this.file, 'utf8')); }
    catch { return { professionals: [], evaluations: [] }; }
  }
  private async save(db: Db) {
    const tmp = this.file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(db, null, 2));
    await fs.rename(tmp, this.file);
  }
  private chain: Promise<unknown> = Promise.resolve();
  private tx<T>(fn: (db: Db) => T): Promise<T> {
    const run = this.chain.then(async () => { const db = await this.load(); const r = fn(db); await this.save(db); return r; });
    this.chain = run.catch(() => undefined);
    return run;
  }
  addProfessional(input: ProfessionalInput) {
    return this.tx((db) => {
      const rec: ProfessionalRecord = { ...input, id: randomUUID(), status: 'pendente', createdAt: new Date().toISOString() };
      db.professionals.push(rec); return rec;
    });
  }
  approve(id: string) {
    return this.tx((db) => { const p = db.professionals.find((x) => x.id === id); if (p) p.status = 'aprovado'; return p; });
  }
  addEvaluation(e: Omit<EvaluationRecord, 'id' | 'createdAt'>) {
    return this.tx((db) => { const r = { ...e, id: randomUUID(), createdAt: new Date().toISOString() }; db.evaluations.push(r); return r; });
  }
  async listApproved(f: { city?: string; kind?: string; mode?: string }) {
    const db = await this.load();
    const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    return db.professionals.filter((p) => p.status === 'aprovado'
      && (!f.city || norm(p.city) === norm(f.city))
      && (!f.kind || p.kind === f.kind)
      && (!f.mode || (p.modes as string[]).includes(f.mode)));
  }
}
