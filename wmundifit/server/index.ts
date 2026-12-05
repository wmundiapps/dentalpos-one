import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import { Store } from './store';
import { validateProfessional, KIND_COUNCIL } from '../src/pro/types';
import type { ProfessionalInput } from '../src/pro/types';

export interface AppOptions { dataFile?: string; adminKey?: string; rateLimit?: number }

export function createApp(opts: AppOptions = {}): Express {
  const store = new Store(opts.dataFile ?? process.env.DATA_FILE ?? './data.json');
  const limit = opts.rateLimit ?? 60;
  const hits = new Map<string, { n: number; reset: number }>();
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=15552000; includeSubDomains', 'Content-Security-Policy': "default-src 'none'", 'Cache-Control': 'no-store' });
    next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const now = Date.now(); const k = req.ip ?? 'x';
    let h = hits.get(k);
    if (!h || h.reset < now) { h = { n: 0, reset: now + 60_000 }; hits.set(k, h); }
    if (++h.n > limit) return res.status(429).json({ error: 'Muitas requisições. Tente novamente em instantes.' });
    next();
  });
  app.use(express.json({ limit: '20kb' }));

  app.post('/professionals', async (req, res) => {
    const errors = validateProfessional(req.body);
    if (errors.length) return res.status(400).json({ errors });
    const b = req.body as ProfessionalInput;
    const clean: ProfessionalInput = {
      name: b.name.trim(), kind: b.kind, council: b.council, councilNumber: b.councilNumber.trim(),
      councilState: b.councilState.toUpperCase(), city: b.city.trim(), state: b.state.toUpperCase(), modes: b.modes,
      firstEvaluationCents: b.firstEvaluationCents, bio: b.bio?.trim(), contactEmail: b.contactEmail.trim(),
      acceptedTermVersion: b.acceptedTermVersion, acceptedValue: true,
    };
    const rec = await store.addProfessional(clean);
    res.status(201).json({ id: rec.id, status: rec.status });
  });

  app.get('/professionals', async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const list = await store.listApproved({ city: q.city, kind: q.kind, mode: q.mode });
    res.json(list.map((p) => ({ id: p.id, name: p.name, kind: p.kind, council: p.council, city: p.city, state: p.state,
      modes: p.modes, firstEvaluationCents: p.firstEvaluationCents, bio: p.bio })));
  });

  app.post('/evaluations', async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    if (s(b.studentName).length < 2 || s(b.city).length < 2 || !(s(b.kind) in KIND_COUNCIL) || !['presencial', 'online'].includes(s(b.mode))) {
      return res.status(400).json({ errors: ['Informe nome, cidade, tipo de profissional e modalidade.'] });
    }
    const rec = await store.addEvaluation({ studentName: s(b.studentName), city: s(b.city), kind: s(b.kind) as never,
      mode: s(b.mode) as never, professionalId: s(b.professionalId) || undefined });
    res.status(201).json({ id: rec.id });
  });

  app.post('/admin/professionals/:id/approve', async (req, res) => {
    const key = opts.adminKey ?? process.env.ADMIN_KEY;
    if (!key) return res.status(503).json({ error: 'Administração não configurada.' });
    if (req.header('x-admin-key') !== key) return res.status(401).json({ error: 'Não autorizado.' });
    const p = await store.approve(String(req.params.id));
    if (!p) return res.status(404).json({ error: 'Profissional não encontrado.' });
    res.json({ id: p.id, status: p.status });
  });

  app.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.status === 413) return res.status(413).json({ error: 'Corpo da requisição grande demais.' });
    if (err.status === 400) return res.status(400).json({ error: 'JSON inválido.' });
    res.status(500).json({ error: 'Erro interno.' });
  });
  return app;
}

if (process.argv[1] && /server[\\/]index\.(ts|js)$/.test(process.argv[1])) {
  const port = Number(process.env.PORT ?? 3333);
  createApp().listen(port, () => console.log(`WMundi Fit server na porta ${port}`));
}
