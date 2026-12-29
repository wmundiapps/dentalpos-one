import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import type { AuthRequest } from '../middleware/auth'
import * as svc from '../services/autoBookingService'

const fail = (res: Response, e: unknown, msg: string) => { console.error(msg, e); return res.status(500).json({ error: msg }) }

// Públicas (sem login)
export async function info(req: Request, res: Response) {
  try {
    const clinicId = String(req.params.clinicId || '')
    const clinic = await prisma.clinic.findFirst({ where: { id: clinicId, isActive: true }, select: { id: true, tenantId: true, name: true, displayName: true } })
    if (!clinic) return res.status(404).json({ error: 'Clínica não encontrada.' })
    const s = await svc.loadSettings(clinicId)
    if (!s.enabled) return res.json({ enabled: false, clinic: { name: clinic.displayName || clinic.name }, message: svc.CONTACT_CLINIC })
    const doctor = await prisma.doctor.findFirst({ where: { clinicId, tenantId: clinic.tenantId, isActive: true, ...(s.doctorId ? { id: s.doctorId } : {}) }, orderBy: { createdAt: 'asc' }, select: { id: true } })
    const days = doctor ? await svc.daysWithSlots(clinicId, clinic.tenantId, doctor.id, s, false) : []
    return res.json({ enabled: true, clinic: { name: clinic.displayName || clinic.name }, notice: 'Este agendamento é SOMENTE para a consulta de avaliação. Se houver procedimento a fazer, entre em contato com a clínica.', days })
  } catch (e) { return fail(res, e, 'Erro ao carregar horários.') }
}

export async function bookFirst(req: Request, res: Response) {
  try {
    const r = await svc.bookFirst(String(req.params.clinicId || ''), { fullName: req.body?.fullName, phone: req.body?.phone, dateISO: String(req.body?.dateISO || ''), time: String(req.body?.time || '') })
    if (!r.ok) return res.status(r.status).json({ error: r.error })
    return res.status(201).json({ id: r.id, at: r.at.toISOString(), message: 'Consulta confirmada! Você receberá a confirmação pelo WhatsApp.' })
  } catch (e) { return fail(res, e, 'Não foi possível agendar agora.') }
}

export async function rescheduleInfo(req: Request, res: Response) {
  try {
    const id = svc.readToken(String(req.params.token || ''))
    if (!id) return res.status(410).json({ eligible: false, message: `Este link expirou. ${svc.CONTACT_CLINIC}` })
    const r = await svc.rescheduleSlots(id)
    if (!r.ok) return res.json({ eligible: false, message: r.reason })
    return res.json({ eligible: true, patientName: r.patientName, procedure: r.procedure, days: r.days, notice: 'Você pode reagendar online uma única vez.' })
  } catch (e) { return fail(res, e, 'Erro ao carregar horários.') }
}

export async function rescheduleDo(req: Request, res: Response) {
  try {
    const id = svc.readToken(String(req.params.token || ''))
    if (!id) return res.status(410).json({ error: `Este link expirou. ${svc.CONTACT_CLINIC}` })
    const r = await svc.doReschedule(id, String(req.body?.dateISO || ''), String(req.body?.time || ''))
    if (!r.ok) return res.status(r.status).json({ error: r.error })
    return res.json({ at: r.at.toISOString(), message: 'Consulta reagendada e confirmada!' })
  } catch (e) { return fail(res, e, 'Não foi possível reagendar agora.') }
}

// Autenticadas (configuração)
export async function getSettings(req: AuthRequest, res: Response) {
  try { return res.json(await svc.loadSettings(req.user!.clinicId)) } catch (e) { return fail(res, e, 'Erro ao carregar.') }
}
export async function putSettings(req: AuthRequest, res: Response) {
  try {
    const b = req.body || {}
    const out = await svc.saveSettings(req.user!.clinicId, req.user!.tenantId, {
      enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
      doctorId: b.doctorId === undefined ? undefined : String(b.doctorId || '') || null,
      times: Array.isArray(b.times) ? b.times.map(String) : undefined,
      daysAhead: b.daysAhead === undefined ? undefined : Number(b.daysAhead),
      durationMinutes: b.durationMinutes === undefined ? undefined : Number(b.durationMinutes),
      rescheduleDays: b.rescheduleDays === undefined ? undefined : Number(b.rescheduleDays),
      returnIntervalDays: b.returnIntervalDays === undefined ? undefined : Number(b.returnIntervalDays),
    })
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao salvar.') }
}

// Portal do paciente (usuário = primeiro nome, senha = CPF)
import * as portal from '../services/patientPortalService'
const tok = (req: Request) => String(req.headers.authorization || '').replace(/^Bearer /i, '')
export async function portalLogin(req: Request, res: Response) {
  try {
    const r = await portal.login(String(req.params.clinicId || ''), String(req.body?.user || ''), String(req.body?.password || ''), String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim())
    if (!r.ok) return res.status(r.status).json({ error: r.error })
    return res.json({ token: r.token, firstName: r.firstName })
  } catch (e) { return fail(res, e, 'Não foi possível entrar agora.') }
}
export async function portalView(req: Request, res: Response) {
  try { const r = await portal.view(tok(req)); if (!r.ok) return res.status(r.status).json({ error: r.error }); const { ok: _o, ...rest } = r; void _o; return res.json(rest) } catch (e) { return fail(res, e, 'Erro ao carregar.') }
}
export async function portalReschedule(req: Request, res: Response) {
  try {
    const r = await portal.reschedule(tok(req), String(req.body?.dateISO || ''), String(req.body?.time || ''))
    if (!r.ok) return res.status(r.status).json({ error: r.error })
    return res.json({ at: r.at.toISOString(), message: 'Consulta remarcada e confirmada!' })
  } catch (e) { return fail(res, e, 'Não foi possível remarcar agora.') }
}
