import { Request, Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import * as svc from '../services/emailMarketingService'

const ctx = (req: AuthRequest) => ({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id })
function fail(res: Response, error: unknown, fallback: string) {
  const st = (error as { status?: number }).status
  if (st) return res.status(st).json({ error: (error as Error).message })
  console.error(fallback, error)
  return res.status(500).json({ error: fallback })
}
const id = (req: Request) => String(req.params.id)

export const list = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listCampaigns(ctx(req))) } catch (e) { return fail(res, e, 'Erro ao listar campanhas.') } }
export const create = async (req: AuthRequest, res: Response) => { try { return res.status(201).json(await svc.createCampaign(ctx(req), req.body)) } catch (e) { return fail(res, e, 'Erro ao criar a campanha.') } }
export const update = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.updateCampaign(ctx(req), id(req), req.body)) } catch (e) { return fail(res, e, 'Erro ao salvar a campanha.') } }
export const show = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.getCampaign(ctx(req), id(req))) } catch (e) { return fail(res, e, 'Erro ao abrir a campanha.') } }
export const remove = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.deleteCampaign(ctx(req), id(req))) } catch (e) { return fail(res, e, 'Erro ao excluir a campanha.') } }
export const audience = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.previewAudience(ctx(req), req.body || {})) } catch (e) { return fail(res, e, 'Erro ao calcular o público.') } }
export const test = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.sendTest(ctx(req), id(req), String(req.body?.to || ''))) } catch (e) { return fail(res, e, 'Erro ao enviar o teste.') } }
export const start = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.startCampaign(ctx(req), id(req))
    await writeAudit({ ...ctx(req), module: 'marketing', action: 'EMAIL_CAMPAIGN_START', entityType: 'EmailCampaign', entityId: id(req), summary: `Disparo de e-mail iniciado: ${out.name} (${out.total} destinatários).` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao iniciar o envio.') }
}
const setTo = (to: 'PAUSED' | 'SENDING' | 'CANCELLED') => async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.setStatus(ctx(req), id(req), to)
    await writeAudit({ ...ctx(req), module: 'marketing', action: `EMAIL_CAMPAIGN_${to}`, entityType: 'EmailCampaign', entityId: id(req), summary: `Campanha de e-mail ${out.name}: ${to}.` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao atualizar a campanha.') }
}
export const pause = setTo('PAUSED')
export const resume = setTo('SENDING')
export const cancel = setTo('CANCELLED')
export const optouts = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listOptOuts(ctx(req))) } catch (e) { return fail(res, e, 'Erro ao listar descadastros.') } }
export const addOptout = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.addOptOut(ctx(req), String(req.body?.email || ''))) } catch (e) { return fail(res, e, 'Erro ao registrar descadastro.') } }
export const removeOptout = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.removeOptOut(ctx(req), id(req))) } catch (e) { return fail(res, e, 'Erro ao remover descadastro.') } }

// ---- público (link do e-mail) ----
const page = (title: string, body: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:Arial,sans-serif;background:#f4f6f8;margin:0;display:grid;place-items:center;min-height:100vh"><div style="background:#fff;border-radius:12px;padding:32px;max-width:420px;text-align:center"><h2 style="margin-top:0">${title}</h2>${body}</div></body></html>`
export function unsubscribePage(req: Request, res: Response) {
  const email = svc.verifyUnsubscribe(String(req.query.c || ''), String(req.query.e || ''), String(req.query.s || ''))
  res.set('Content-Type', 'text/html; charset=utf-8').set('Cache-Control', 'no-store')
  if (!email) return res.status(400).send(page('Link inválido', '<p>Este link de cancelamento não é válido ou está incompleto.</p>'))
  const masked = email.replace(/^(.).*(@.*)$/, '$1***$2')
  return res.send(page('Cancelar recebimento', `<p>Deseja parar de receber e-mails da clínica em <b>${masked}</b>?</p><form method="post" action="${req.originalUrl.replace(/"/g, '')}"><button style="background:#1565C0;color:#fff;border:0;border-radius:8px;padding:12px 22px;font-size:15px;cursor:pointer">Sim, cancelar o recebimento</button></form>`))
}
export async function unsubscribeConfirm(req: Request, res: Response) {
  const email = svc.verifyUnsubscribe(String(req.query.c || ''), String(req.query.e || ''), String(req.query.s || ''))
  res.set('Content-Type', 'text/html; charset=utf-8').set('Cache-Control', 'no-store')
  if (!email) return res.status(400).send(page('Link inválido', '<p>Este link de cancelamento não é válido ou está incompleto.</p>'))
  try { await svc.optOut(String(req.query.c), email, 'LINK') } catch (e) { console.error('Descadastro:', e); return res.status(500).send(page('Não foi possível agora', '<p>Tente de novo em alguns minutos.</p>')) }
  return res.send(page('Pronto', '<p>Você não receberá mais e-mails desta clínica.</p>'))
}
export const settingsGet = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.getSettings(ctx(req))) } catch (e) { return fail(res, e, 'Erro ao carregar os ajustes.') } }
export const settingsSave = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.saveSettings(ctx(req), req.body || {})) } catch (e) { return fail(res, e, 'Erro ao salvar os ajustes.') } }
export const schedule = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.scheduleCampaign(ctx(req), id(req), String(req.body?.at || ''))
    await writeAudit({ ...ctx(req), module: 'marketing', action: 'EMAIL_CAMPAIGN_SCHEDULE', entityType: 'EmailCampaign', entityId: id(req), summary: `Campanha de e-mail agendada: ${out.name}.` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao agendar a campanha.') }
}
export const unschedule = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.unscheduleCampaign(ctx(req), id(req))) } catch (e) { return fail(res, e, 'Erro ao desagendar.') } }
