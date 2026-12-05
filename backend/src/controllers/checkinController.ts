import { Request, Response } from 'express'
import { createHash } from 'crypto'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma'
import { writeAudit } from '../services/auditService'

// Autoatendimento de chegada (tablet na recepção). Link fixo sem login, só com permissão de marcar chegada de quem tem consulta hoje.
// O rosto é comparado só com pacientes que deram consentimento; fora isso o paciente pode digitar o CPF e confirmar.
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
const secret = () => `${process.env.JWT_SECRET || ''}:checkin-tablet`
const MATCH_MAX = 0.45
const MATCH_GAP = 0.07
const BRT = -180

const validVector = (v: unknown): v is number[] => Array.isArray(v) && v.length === 128 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10)
const dist = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d } return Math.sqrt(s) }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
const firstName = (full: string) => cap(full.trim().split(/\s+/)[0] || 'Paciente')
const hhmm = (d: Date) => { const b = new Date(d.getTime() + BRT * 60000); return `${String(b.getUTCHours()).padStart(2, '0')}:${String(b.getUTCMinutes()).padStart(2, '0')}` }
const dayRange = () => {
  const local = new Date(Date.now() + BRT * 60000)
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - BRT * 60000)
  return { from: start, to: new Date(start.getTime() + 86_400_000) }
}

// Limite simples por link: segura quem tentar adivinhar CPFs ou travar o servidor.
const hits = new Map<string, { n: number; reset: number }>()
const allow = (key: string, max: number) => {
  const now = Date.now(); const h = hits.get(key)
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + 60_000 }); return true }
  h.n += 1; return h.n <= max
}

async function linkOf(req: Request) {
  const t = String(req.body?.t || '')
  if (t.length < 20 || t.length > 100) return null
  const link = await prisma.tvPanelLink.findUnique({ where: { tokenHash: hash(t) } })
  return link && link.kind === 'CHECKIN' ? link : null
}

const OPEN = ['SCHEDULED', 'CONFIRMED', 'NO_SHOW']

async function todays(link: { clinicId: string; tenantId: string }, patientId: string) {
  const { from, to } = dayRange()
  const rows = await prisma.appointment.findMany({
    where: { clinicId: link.clinicId, tenantId: link.tenantId, patientId, scheduledAt: { gte: from, lt: to }, status: { not: 'CANCELLED' } },
    orderBy: { scheduledAt: 'asc' },
    select: { id: true, status: true, scheduledAt: true, doctor: { select: { user: { select: { firstName: true, lastName: true } } } } },
  })
  return rows
}

async function arrive(link: { clinicId: string; tenantId: string }, appt: { id: string; status: string; scheduledAt: Date }, how: string) {
  await prisma.$transaction([
    prisma.appointment.update({ where: { id: appt.id }, data: { status: 'WAITING' } }),
    prisma.appointmentHistory.create({ data: { clinicId: link.clinicId, tenantId: link.tenantId, appointmentId: appt.id, action: 'UPDATED', reason: `Autoatendimento: chegada ${how}`, previousScheduledAt: appt.scheduledAt, newScheduledAt: appt.scheduledAt, previousStatus: appt.status, newStatus: 'WAITING' } }),
  ])
}

// Decide o que o tablet mostra para o paciente já identificado.
async function outcome(link: { clinicId: string; tenantId: string }, patient: { id: string; fullName: string }, how: 'por rosto' | 'por CPF') {
  const appts = await todays(link, patient.id)
  const name = firstName(patient.fullName)
  const open = appts.filter((a) => OPEN.includes(a.status))
  if (open.length === 0) {
    const waiting = appts.some((a) => a.status === 'WAITING')
    return { status: appts.length === 0 ? 'NO_APPT' : waiting ? 'ALREADY' : 'DONE_ALREADY', firstName: name }
  }
  const view = (a: (typeof open)[number]) => ({ id: a.id, time: hhmm(a.scheduledAt), doctor: `${a.doctor?.user?.firstName || ''} ${a.doctor?.user?.lastName || ''}`.trim() })
  // Por rosto e com uma única consulta: já marca a chegada. Por CPF sempre pede confirmação ("é você?").
  if (how === 'por rosto' && open.length === 1) {
    await arrive(link, open[0], how)
    return { status: 'ARRIVED', firstName: name, appointment: view(open[0]) }
  }
  const ticket = jwt.sign({ k: 'checkin', l: link.clinicId, p: patient.id }, secret(), { expiresIn: '3m' })
  return { status: 'CHOOSE', firstName: name, appointments: open.map(view), ticket }
}

export async function byFace(req: Request, res: Response) {
  try {
    const link = await linkOf(req)
    if (!link) return res.status(401).json({ error: 'Link do tablet inválido ou revogado.' })
    if (!allow(`f:${link.id}`, 120)) return res.status(429).json({ error: 'Muitas leituras. Aguarde um instante.' })
    const vector = req.body?.descriptor
    if (!validVector(vector)) return res.status(400).json({ error: 'Captura do rosto inválida.' })
    const faces = await prisma.patientFace.findMany({ where: { clinicId: link.clinicId }, select: { patientId: true, samples: true }, take: 20000 })
    const scored = faces
      .map((f) => ({ patientId: f.patientId, distance: Math.min(...(f.samples as number[][]).filter(validVector).map((s) => dist(vector, s))) }))
      .filter((s) => Number.isFinite(s.distance)).sort((a, b) => a.distance - b.distance)
    const best = scored[0]
    // No autoatendimento só vale reconhecimento claro: na dúvida o paciente digita o CPF.
    if (!best || best.distance > MATCH_MAX || (scored[1] && scored[1].distance - best.distance < MATCH_GAP)) return res.json({ status: 'NONE' })
    const patient = await prisma.patient.findFirst({ where: { id: best.patientId, clinicId: link.clinicId }, select: { id: true, fullName: true } })
    if (!patient) return res.json({ status: 'NONE' })
    return res.json(await outcome(link, patient, 'por rosto'))
  } catch (e) {
    console.error('Erro no autoatendimento (rosto):', e)
    return res.status(500).json({ error: 'Erro ao identificar. Procure a recepção.' })
  }
}

export async function byCpf(req: Request, res: Response) {
  try {
    const link = await linkOf(req)
    if (!link) return res.status(401).json({ error: 'Link do tablet inválido ou revogado.' })
    if (!allow(`c:${link.id}`, 12)) return res.status(429).json({ error: 'Muitas tentativas. Procure a recepção.' })
    const digits = String(req.body?.cpf || '').replace(/\D/g, '')
    if (digits.length !== 11) return res.status(400).json({ error: 'Digite os 11 números do CPF.' })
    const rows = await prisma.$queryRaw<Array<{ id: string; fullName: string }>>`SELECT "id", "fullName" FROM "Patient" WHERE "clinicId" = ${link.clinicId} AND "cpf" IS NOT NULL AND regexp_replace("cpf", '[^0-9]', '', 'g') = ${digits} LIMIT 2`
    // Resposta igual para "CPF não cadastrado" e "sem consulta hoje": não revela quem é paciente.
    if (rows.length !== 1) return res.json({ status: 'NO_APPT', firstName: '' })
    return res.json(await outcome(link, rows[0], 'por CPF'))
  } catch (e) {
    console.error('Erro no autoatendimento (CPF):', e)
    return res.status(500).json({ error: 'Erro ao identificar. Procure a recepção.' })
  }
}

export async function confirm(req: Request, res: Response) {
  try {
    const link = await linkOf(req)
    if (!link) return res.status(401).json({ error: 'Link do tablet inválido ou revogado.' })
    if (!allow(`k:${link.id}`, 60)) return res.status(429).json({ error: 'Muitas tentativas. Procure a recepção.' })
    let claims: { k?: string; l?: string; p?: string }
    try { claims = jwt.verify(String(req.body?.ticket || ''), secret()) as typeof claims } catch { return res.status(401).json({ error: 'Tempo esgotado. Comece de novo.' }) }
    if (claims.k !== 'checkin' || claims.l !== link.clinicId || !claims.p) return res.status(401).json({ error: 'Tempo esgotado. Comece de novo.' })
    const appts = await todays(link, claims.p)
    const appt = appts.find((a) => a.id === String(req.body?.appointmentId || '') && OPEN.includes(a.status))
    if (!appt) return res.status(409).json({ error: 'Esta consulta não está mais disponível. Procure a recepção.' })
    await arrive(link, appt, 'confirmada no tablet')
    return res.json({ status: 'ARRIVED', appointment: { id: appt.id, time: hhmm(appt.scheduledAt), doctor: `${appt.doctor?.user?.firstName || ''} ${appt.doctor?.user?.lastName || ''}`.trim() } })
  } catch (e) {
    console.error('Erro no autoatendimento (confirmar):', e)
    return res.status(500).json({ error: 'Erro ao confirmar. Procure a recepção.' })
  }
}

// Cadastro do próprio rosto no tablet. Só para quem acerta CPF + data de nascimento e ainda NÃO tem rosto cadastrado
// (quem já tem precisa da recepção, para ninguém sobrescrever o rosto de outra pessoa).
export async function enrollCheck(req: Request, res: Response) {
  try {
    const link = await linkOf(req)
    if (!link) return res.status(401).json({ error: 'Link do tablet inválido ou revogado.' })
    if (!allow(`e:${link.id}`, 10)) return res.status(429).json({ error: 'Muitas tentativas. Procure a recepção.' })
    const digits = String(req.body?.cpf || '').replace(/\D/g, '')
    const birth = String(req.body?.birthDate || '').slice(0, 10)
    if (digits.length !== 11 || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return res.status(400).json({ error: 'Informe o CPF e a data de nascimento.' })
    const rows = await prisma.$queryRaw<Array<{ id: string; fullName: string; birthDate: Date | null }>>`SELECT "id", "fullName", "birthDate" FROM "Patient" WHERE "clinicId" = ${link.clinicId} AND "cpf" IS NOT NULL AND regexp_replace("cpf", '[^0-9]', '', 'g') = ${digits} LIMIT 2`
    const p = rows.length === 1 ? rows[0] : null
    // Mesma resposta para "não achei" e "data não confere": não revela quem é paciente.
    if (!p || !p.birthDate || new Date(p.birthDate).toISOString().slice(0, 10) !== birth) return res.json({ status: 'NO_MATCH' })
    const has = await prisma.patientFace.findUnique({ where: { clinicId_patientId: { clinicId: link.clinicId, patientId: p.id } }, select: { id: true } })
    if (has) return res.json({ status: 'ALREADY', firstName: firstName(p.fullName) })
    const ticket = jwt.sign({ k: 'enroll', l: link.clinicId, p: p.id }, secret(), { expiresIn: '10m' })
    return res.json({ status: 'OK', firstName: firstName(p.fullName), ticket })
  } catch (e) {
    console.error('Erro no cadastro de rosto (conferir):', e)
    return res.status(500).json({ error: 'Erro ao conferir. Procure a recepção.' })
  }
}

export async function enrollSave(req: Request, res: Response) {
  try {
    const link = await linkOf(req)
    if (!link) return res.status(401).json({ error: 'Link do tablet inválido ou revogado.' })
    if (!allow(`s:${link.id}`, 10)) return res.status(429).json({ error: 'Muitas tentativas. Procure a recepção.' })
    if (req.body?.consent !== true) return res.status(400).json({ error: 'É preciso aceitar a autorização para cadastrar o rosto.' })
    let claims: { k?: string; l?: string; p?: string }
    try { claims = jwt.verify(String(req.body?.ticket || ''), secret()) as typeof claims } catch { return res.status(401).json({ error: 'Tempo esgotado. Comece de novo.' }) }
    if (claims.k !== 'enroll' || claims.l !== link.clinicId || !claims.p) return res.status(401).json({ error: 'Tempo esgotado. Comece de novo.' })
    const samples = req.body?.samples
    if (!Array.isArray(samples) || samples.length < 1 || samples.length > 5 || !samples.every(validVector)) return res.status(400).json({ error: 'Captura do rosto inválida. Tente de novo.' })
    const exists = await prisma.patientFace.findUnique({ where: { clinicId_patientId: { clinicId: link.clinicId, patientId: claims.p } }, select: { id: true } })
    if (exists) return res.status(409).json({ error: 'Seu rosto já está cadastrado. Procure a recepção.' })
    await prisma.patientFace.create({ data: { clinicId: link.clinicId, tenantId: link.tenantId, patientId: claims.p, samples: samples as never, consentAt: new Date() } })
    await writeAudit({ clinicId: link.clinicId, tenantId: link.tenantId, module: 'patients', action: 'FACE_ENROLL_SELF', entityType: 'Patient', entityId: claims.p, summary: 'Paciente cadastrou o próprio rosto no tablet (CPF + data de nascimento conferidos, com consentimento).', ipAddress: req.ip }).catch(() => {})
    return res.status(201).json({ ok: true })
  } catch (e) {
    console.error('Erro no cadastro de rosto (salvar):', e)
    return res.status(500).json({ error: 'Erro ao salvar. Procure a recepção.' })
  }
}
