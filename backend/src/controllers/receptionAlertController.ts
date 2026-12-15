import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { writeAudit } from '../services/auditService'
import { ALERT_KINDS, activeAlerts, createAlert } from '../services/receptionAlertService'

const fail = (res: Response, e: unknown, msg: string) => (console.error(msg, e instanceof Error ? e.message : e), res.status(500).json({ error: msg }))

export async function forPatient(req: AuthRequest, res: Response) {
  const alerts = await activeAlerts(req.user!.clinicId, String(req.params.id))
  return res.json({ kinds: ALERT_KINDS, alerts })
}

export async function create(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const patient = await prisma.patient.findFirst({ where: { id: String(req.params.id), clinicId: u.clinicId, tenantId: u.tenantId } })
    if (!patient) return res.status(404).json({ error: 'Paciente não encontrado.' })
    const note = String(req.body?.note || '')
    if (!note.trim()) return res.status(400).json({ error: 'Informe o motivo do alerta.' })
    const me = await prisma.user.findUnique({ where: { id: u.id }, select: { firstName: true, lastName: true } }).catch(() => null)
    const name = [me?.firstName, me?.lastName].filter(Boolean).join(' ') || u.email || 'Usuário'
    const a = await createAlert({ clinicId: u.clinicId, tenantId: u.tenantId, patientId: patient.id, kind: String(req.body?.kind || 'OUTRO'), note, blockBooking: req.body?.blockBooking !== false, userId: u.id, userName: name })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'agenda', action: 'RECEPTION_ALERT_CREATE', entityType: 'Patient', entityId: patient.id, summary: `Alerta da recepção (${ALERT_KINDS[a.kind]}): ${patient.fullName}${a.blockBooking ? ' — agendamento bloqueado' : ''}.` }).catch(() => undefined)
    return res.status(201).json({ alert: a })
  } catch (e) { return fail(res, e, 'Não foi possível salvar o alerta.') }
}

export async function resolve(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const a = await prisma.patientReceptionAlert.findFirst({ where: { id: String(req.params.id), clinicId: u.clinicId, active: true } })
    if (!a) return res.status(404).json({ error: 'Alerta não encontrado.' })
    await prisma.patientReceptionAlert.update({ where: { id: a.id }, data: { active: false, resolvedAt: new Date(), resolvedById: u.id, resolvedNote: String(req.body?.note || '').slice(0, 300) || null } })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'agenda', action: 'RECEPTION_ALERT_RESOLVE', entityType: 'Patient', entityId: a.patientId, summary: 'Alerta da recepção encerrado.' }).catch(() => undefined)
    return res.json({ ok: true })
  } catch (e) { return fail(res, e, 'Não foi possível encerrar o alerta.') }
}

// Lista de todos os pacientes com alerta ativo (recepção consulta).
export async function list(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const alerts = await prisma.patientReceptionAlert.findMany({ where: { clinicId: u.clinicId, active: true }, orderBy: { createdAt: 'desc' }, take: 300 }).catch(() => [])
    const ids = [...new Set(alerts.map(a => a.patientId))]
    const patients = ids.length ? await prisma.patient.findMany({ where: { id: { in: ids }, clinicId: u.clinicId }, select: { id: true, fullName: true, phone: true } }) : []
    const byId = new Map(patients.map(p => [p.id, p]))
    return res.json({ kinds: ALERT_KINDS, alerts: alerts.map(a => ({ ...a, patientName: byId.get(a.patientId)?.fullName || '', phone: byId.get(a.patientId)?.phone || '' })) })
  } catch (e) { return fail(res, e, 'Erro ao listar os alertas.') }
}
