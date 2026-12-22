import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { canSeePayables } from '../services/permissionService'
import { growthSnapshot, loadGrowth, saveGrowth, sendGrowthDigest } from '../services/growthService'
import { loadBudgetFollow, saveBudgetFollow, whatsappQueue, markWhatsappSent, stopBudgetFollow, processBudgetFollowUps } from '../services/budgetFollowUpService'
import { buildRoutine, sendDailyRoutine, routineRecipients } from '../services/dailyRoutineService'
import type { Clinic } from '../services/followUpService'
import { approveInboundBill, loadInbound, newToken, receiveInboundBill, saveInbound } from '../services/inboundBillService'

const fail = (res: Response, e: unknown, msg: string) => { console.error('Vendas:', e instanceof Error ? e.message : e); return res.status(500).json({ error: msg }) }
const clinicOf = async (req: AuthRequest): Promise<Clinic> => {
  const c = await prisma.clinic.findUniqueOrThrow({ where: { id: req.user!.clinicId }, select: { id: true, tenantId: true, name: true, displayName: true, phone: true, email: true } })
  return { id: c.id, tenantId: c.tenantId, name: c.displayName || c.name, phone: c.phone, email: c.email }
}

export async function growth(req: AuthRequest, res: Response) {
  try {
    const c = await clinicOf(req)
    return res.json({ settings: await loadGrowth(c.id), snapshot: await growthSnapshot(c), followUp: await loadBudgetFollow(c.id) })
  } catch (e) { return fail(res, e, 'Erro ao carregar o crescimento.') }
}

export async function saveGrowthSettings(req: AuthRequest, res: Response) {
  try {
    const c = await clinicOf(req); const b = req.body || {}
    const cur = await loadGrowth(c.id)
    const goal = b.monthlyGoal === undefined ? cur.monthlyGoal : Math.min(100000000, Math.max(0, Number(String(b.monthlyGoal).replace(',', '.')) || 0))
    const planBase = b.planBase === undefined ? cur.planBase : Math.max(0, Number(String(b.planBase).replace(/\./g, '').replace(',', '.')) || 0)
    const planOn = b.planOn === undefined ? cur.planOn : Boolean(b.planOn)
    const planStart = /^\d{4}-\d{2}$/.test(String(b.planStart || '')) ? String(b.planStart) : cur.planStart || new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7)
    await saveGrowth(c.id, c.tenantId, { ...cur, monthlyGoal: goal, digest: b.digest === undefined ? cur.digest : Boolean(b.digest), planOn, planBase, planStart })
    if (b.followUp) {
      const f = await loadBudgetFollow(c.id); const x = b.followUp
      await saveBudgetFollow(c.id, c.tenantId, { ...f, enabled: x.enabled === undefined ? f.enabled : Boolean(x.enabled), email: x.email === undefined ? f.email : Boolean(x.email), sms: x.sms === undefined ? f.sms : Boolean(x.sms), maxMessages: x.maxMessages === undefined ? f.maxMessages : Math.min(60, Math.max(2, Number(x.maxMessages) || f.maxMessages)) })
    }
    return res.json({ ok: true })
  } catch (e) { return fail(res, e, 'Erro ao salvar.') }
}

export async function sendGrowthNow(req: AuthRequest, res: Response) {
  try { return res.json({ sent: await sendGrowthDigest(await clinicOf(req), { force: true }) }) } catch (e) { return fail(res, e, 'Erro ao enviar.') }
}

export async function whatsappList(req: AuthRequest, res: Response) {
  try { return res.json({ rows: await whatsappQueue(await clinicOf(req)) }) } catch (e) { return fail(res, e, 'Erro ao montar a fila.') }
}
export async function whatsappDone(req: AuthRequest, res: Response) {
  try { return res.json({ ok: await markWhatsappSent(req.user!.clinicId, String(req.body?.budgetId || '')) }) } catch (e) { return fail(res, e, 'Erro.') }
}
export async function followStop(req: AuthRequest, res: Response) {
  try { return res.json({ ok: await stopBudgetFollow(req.user!.clinicId, String(req.body?.budgetId || ''), req.body?.stop !== false) }) } catch (e) { return fail(res, e, 'Erro.') }
}
export async function followRunNow(req: AuthRequest, res: Response) {
  try { return res.json(await processBudgetFollowUps(await clinicOf(req), new Date(), { force: true })) } catch (e) { return fail(res, e, 'Erro.') }
}

export async function routine(req: AuthRequest, res: Response) {
  try {
    const c = await clinicOf(req)
    const r = await buildRoutine(c)
    const money = await canSeePayables(req.user!)
    return res.json({ date: r.date, sections: money ? r.sections : r.sections.filter((s) => !['FINANCEIRO', 'ADMINISTRACAO'].includes(s.code)), recipients: (await routineRecipients(c)).via })
  } catch (e) { return fail(res, e, 'Erro ao montar a rotina diária.') }
}
export async function routineSend(req: AuthRequest, res: Response) {
  try { return res.json({ sent: await sendDailyRoutine(await clinicOf(req), { force: true }) }) } catch (e) { return fail(res, e, 'Erro ao enviar.') }
}

// ---- Contas a pagar recebidas por e-mail ----
export async function inboundSettings(req: AuthRequest, res: Response) {
  try {
    const s = await loadInbound(req.user!.clinicId)
    const base = String(process.env.PUBLIC_API_URL || 'https://api.dentalpos.com.br').replace(/\/$/, '')
    return res.json({ enabled: s.enabled, address: s.address, webhookUrl: s.token ? `${base}/api/webhooks/inbound-bills?t=${s.token}` : '' })
  } catch (e) { return fail(res, e, 'Erro ao carregar.') }
}
export async function inboundSave(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!; const b = req.body || {}
    const cur = await loadInbound(clinicId)
    const token = cur.token && !b.rotate ? cur.token : newToken()
    await saveInbound(clinicId, tenantId, { enabled: b.enabled === undefined ? cur.enabled : Boolean(b.enabled), address: b.address === undefined ? cur.address : String(b.address).trim().toLowerCase().slice(0, 160), token })
    return inboundSettings(req, res)
  } catch (e) { return fail(res, e, 'Erro ao salvar.') }
}
export async function inboundList(req: AuthRequest, res: Response) {
  try {
    const status = String(req.query.status || 'PENDING')
    const rows = await prisma.inboundBill.findMany({ where: { clinicId: req.user!.clinicId, ...(status === 'ALL' ? {} : { status }) }, orderBy: { createdAt: 'desc' }, take: 100 })
    return res.json({ rows })
  } catch (e) { return fail(res, e, 'Erro ao listar.') }
}
export async function inboundApprove(req: AuthRequest, res: Response) {
  try { const e = await approveInboundBill(req.user!.clinicId, req.user!.tenantId, req.user!.id, String(req.params.id), req.body || {}); return res.json({ entryId: e.id }) }
  catch (e: any) { if (e?.status) return res.status(e.status).json({ error: e.message }); return fail(res, e, 'Erro ao lançar a conta.') }
}
export async function inboundDiscard(req: AuthRequest, res: Response) {
  try {
    const r = await prisma.inboundBill.updateMany({ where: { id: String(req.params.id), clinicId: req.user!.clinicId, status: 'PENDING' }, data: { status: 'DISCARDED', decidedAt: new Date(), decidedById: req.user!.id } })
    return res.json({ ok: r.count > 0 })
  } catch (e) { return fail(res, e, 'Erro ao descartar.') }
}
export async function inboundWebhook(req: any, res: Response) {
  try {
    const t = String(req.query.t || req.headers['x-inbound-token'] || '')
    const r = await receiveInboundBill(t, req.body)
    return res.status(r.status).json({ ok: r.ok, reason: r.reason })
  } catch (e) { console.error('Webhook de contas por e-mail:', e instanceof Error ? e.message : e); return res.status(500).json({ ok: false }) }
}
