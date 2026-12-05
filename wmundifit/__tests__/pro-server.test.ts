import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { Server } from 'http';
import { createApp } from '../server/index';
import { requestEvaluation, MemoryQueue } from '../src/pro/api';

const prof = {
  name: 'Carlos Lima', kind: 'educador_fisico', council: 'CREF', councilNumber: '998877', councilState: 'SP',
  city: 'Campinas', state: 'SP', modes: ['presencial', 'online'], firstEvaluationCents: 8000, contactEmail: 'c@exemplo.com',
  acceptedTermVersion: '2026-12-05', acceptedValue: true,
};
let server: Server; let base: string;
const post = (p: string, body: unknown, h: Record<string, string> = {}) =>
  fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(body) });

beforeAll(async () => {
  const dataFile = join(mkdtempSync(join(tmpdir(), 'fit-')), 'd.json');
  server = createApp({ dataFile, adminKey: 'segredo' }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => { server.close(); });

describe('servidor', () => {
  it('fluxo cadastro, aprovação e busca', async () => {
    expect((await post('/professionals', { ...prof, name: '' })).status).toBe(400);
    const r = await post('/professionals', prof);
    expect(r.status).toBe(201);
    const { id, status } = await r.json();
    expect(status).toBe('pendente');
    expect(await (await fetch(`${base}/professionals?city=Campinas`)).json()).toEqual([]);
    expect((await post(`/admin/professionals/${id}/approve`, {})).status).toBe(401);
    expect((await post(`/admin/professionals/${id}/approve`, {}, { 'x-admin-key': 'segredo' })).status).toBe(200);
    const list = await (await fetch(`${base}/professionals?city=campinas&kind=educador_fisico&mode=online`)).json();
    expect(list).toHaveLength(1);
    expect(list[0].contactEmail).toBeUndefined();
    expect((await fetch(`${base}/professionals?kind=medico`)).status).toBe(200);
  });
  it('avaliação e limite de corpo', async () => {
    expect((await post('/evaluations', { studentName: 'Bia', city: 'Campinas', kind: 'medico', mode: 'online' })).status).toBe(201);
    expect((await post('/evaluations', { studentName: 'Bia' })).status).toBe(400);
    expect((await post('/professionals', { ...prof, bio: 'x'.repeat(30000) })).status).toBe(413);
  });
  it('sem ADMIN_KEY retorna 503', async () => {
    const s = createApp({ dataFile: join(mkdtempSync(join(tmpdir(), 'fit-')), 'd.json') }).listen(0);
    await new Promise((r) => s.once('listening', r));
    const res = await fetch(`http://127.0.0.1:${(s.address() as { port: number }).port}/admin/professionals/x/approve`, { method: 'POST' });
    expect(res.status).toBe(503);
    s.close();
  });
  it('cliente enfileira sem URL', async () => {
    const q = new MemoryQueue();
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(await requestEvaluation({ studentName: 'Bia', city: 'X', kind: 'medico', mode: 'online' }, q)).toEqual({ queued: true });
    expect(q.all()).toHaveLength(1);
  });
});
