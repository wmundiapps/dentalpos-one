import { describe, it, expect, vi, beforeEach } from 'vitest';
// @ts-ignore
import * as fn from '../netlify/functions/analisar-exame.js';
const handler = (fn as any).handler ?? (fn as any).default.handler;
const ev = (b: any) => ({ httpMethod: 'POST', body: JSON.stringify(b) });
const ok = { consent: true, mediaType: 'image/jpeg', data: 'A'.repeat(500) };

describe('função de leitura de exames', () => {
  beforeEach(() => { delete process.env.ANTHROPIC_API_KEY; vi.restoreAllMocks(); });
  it('sem chave: 503', async () => { expect((await handler(ev(ok))).statusCode).toBe(503); });
  it('exige consentimento e arquivo válido', async () => {
    process.env.ANTHROPIC_API_KEY = 'x';
    expect((await handler(ev({ ...ok, consent: false }))).statusCode).toBe(400);
    expect((await handler(ev({ ...ok, mediaType: 'text/html' }))).statusCode).toBe(400);
    expect((await handler(ev({ ...ok, data: 'A'.repeat(6_000_000) }))).statusCode).toBe(400);
  });
  it('filtra restrições e valores inválidos da resposta', async () => {
    process.env.ANTHROPIC_API_KEY = 'x';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ content: [{ text: 'ok {"legivel":true,"titulo":"Check-up","valores":{"glicemiaJejum":131,"ldl":"alto","ecg":"alterado","x":1},"restricoes":["sem-impacto","tomar-remedio"],"orientacoes":["Converse com seu médico."],"resumo":"r"} fim' }] }) })));
    const r = await handler(ev(ok)); const j = JSON.parse(r.body);
    expect(r.statusCode).toBe(200);
    expect(j.restricoes).toEqual(['sem-impacto']);
    expect(j.valores).toEqual({ glicemiaJejum: 131, ecg: 'alterado' });
  });
  it('não vaza erro do serviço', async () => {
    process.env.ANTHROPIC_API_KEY = 'x';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, text: async () => 'segredo' })));
    const r = await handler(ev(ok)); expect(r.statusCode).toBe(502); expect(r.body).not.toContain('segredo');
  });
});
