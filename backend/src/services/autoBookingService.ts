import crypto from 'crypto'
import { prisma } from '../lib/prisma'
import { formatPersonName } from '../lib/personName'
import { getHold } from './financialHoldService'
import { activeAlerts } from './receptionAlertService'
import { fitsWorkSchedule, isAgendaBlocked, isRecurringBreakBlocked, listAgendaBlocks, listRecurringBreaks } from './agendaAvailabilityService'

// Agendamento automático (28/12/2026, pedido do Robson): (1) primeira consulta nos horários fixos todos os dias (só consulta;
// procedimento se combina com a clínica); (2) reagendamento de quem faltou, com a MESMA regra da agenda e no máximo 1 por paciente.
// Sem tabela nova: configuração na flag AUTO_BOOKING; o reagendamento fica no AppointmentHistory (action AUTO_RESCHEDULE).
export const FLAG = 'AUTO_BOOKING'
export const DEFAULT_TIMES = ['08:30', '11:45', '13:50', '17:45']
const DAY = 86400000
export type AutoSettings = { enabled: boolean; doctorId: string | null; times: string[]; daysAhead: number; durationMinutes: number; rescheduleDays: number; maxReschedules: number; returnIntervalDays: number }

const okTime = (v: unknown) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''))
export const parseLocal = (dateISO: string, time: string) => { const d = new Date(`${dateISO}T${time}:00-03:00`); return Number.isNaN(d.getTime()) ? null : d }
const brtDay = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10)

export async function loadSettings(clinicId: string): Promise<AutoSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: FLAG } } }).catch(() => null)
  const m = (row?.metadata || {}) as Partial<AutoSettings>
  const times = Array.isArray(m.times) ? Array.from(new Set(m.times.filter(okTime).map(String))).sort() : []
  return {
    enabled: row?.enabled === true,
    doctorId: m.doctorId ? String(m.doctorId) : null,
    times: times.length ? times : DEFAULT_TIMES,
    daysAhead: Math.min(90, Math.max(1, Math.round(Number(m.daysAhead) || 30))),
    durationMinutes: Math.min(120, Math.max(15, Math.round(Number(m.durationMinutes) || 30))),
    rescheduleDays: Math.min(60, Math.max(1, Math.round(Number(m.rescheduleDays) || 7))),
    maxReschedules: 1,
    returnIntervalDays: Math.min(90, Math.max(1, Math.round(Number(m.returnIntervalDays) || 15))),
  }
}

export async function saveSettings(clinicId: string, tenantId: string, input: Partial<AutoSettings>) {
  const cur = await loadSettings(clinicId)
  const metadata = {
    doctorId: input.doctorId === undefined ? cur.doctorId : input.doctorId || null,
    times: input.times ? input.times.filter(okTime) : cur.times,
    daysAhead: input.daysAhead ?? cur.daysAhead,
    durationMinutes: input.durationMinutes ?? cur.durationMinutes,
    rescheduleDays: input.rescheduleDays ?? cur.rescheduleDays,
    returnIntervalDays: input.returnIntervalDays ?? cur.returnIntervalDays,
  }
  const enabled = input.enabled === undefined ? cur.enabled : input.enabled
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: FLAG } },
    update: { enabled, metadata },
    create: { clinicId, tenantId, key: FLAG, enabled, rolloutStage: 'GA', metadata },
  })
  return loadSettings(clinicId)
}

async function pickDoctor(clinicId: string, tenantId: string, settings: AutoSettings, preferredId?: string | null) {
  const id = preferredId || settings.doctorId
  if (id) { const d = await prisma.doctor.findFirst({ where: { id, clinicId, tenantId, isActive: true } }); if (d) return d }
  return prisma.doctor.findFirst({ where: { clinicId, tenantId, isActive: true }, orderBy: { createdAt: 'asc' } })
}

// Horários livres do dia para um profissional: só os horários fixos, no futuro, sem consulta marcada, sem bloqueio nem intervalo.
// `checkJourney` (reagendamento) também exige a jornada cadastrada do profissional; a primeira consulta vale todos os dias.
export async function freeTimes(clinicId: string, tenantId: string, doctorId: string, dateISO: string, times: string[], duration: number, checkJourney: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return []
  const dayStart = new Date(`${dateISO}T00:00:00-03:00`), dayEnd = new Date(`${dateISO}T23:59:59.999-03:00`)
  const [appts, blocks, breaks] = await Promise.all([
    prisma.appointment.findMany({ where: { clinicId, tenantId, doctorId, status: { not: 'CANCELLED' }, scheduledAt: { gte: new Date(dayStart.getTime() - 8 * 3600000), lte: dayEnd } }, select: { scheduledAt: true, durationMinutes: true } }),
    listAgendaBlocks(clinicId), listRecurringBreaks(clinicId),
  ])
  const free: string[] = []
  for (const t of times) {
    const start = parseLocal(dateISO, t)
    if (!start || start.getTime() <= Date.now() + 30 * 60000) continue
    const end = new Date(start.getTime() + duration * 60000)
    if (appts.some((a) => a.scheduledAt.getTime() < end.getTime() && a.scheduledAt.getTime() + a.durationMinutes * 60000 > start.getTime())) continue
    if (isAgendaBlocked(blocks, doctorId, start, end) || isRecurringBreakBlocked(breaks, doctorId, start, duration)) continue
    if (checkJourney && !(await fitsWorkSchedule(clinicId, tenantId, doctorId, start, duration))) continue
    free.push(t)
  }
  return free
}

export async function daysWithSlots(clinicId: string, tenantId: string, doctorId: string, settings: AutoSettings, checkJourney: boolean, from = new Date(), maxDays = settings.daysAhead) {
  const out: Array<{ dateISO: string; times: string[] }> = []
  for (let i = 0; i <= maxDays && out.length < 14; i++) {
    const dateISO = brtDay(new Date(from.getTime() + i * DAY))
    const times = await freeTimes(clinicId, tenantId, doctorId, dateISO, settings.times, settings.durationMinutes, checkJourney)
    if (times.length) out.push({ dateISO, times })
  }
  return out
}

const secret = () => `${process.env.JWT_SECRET || ''}:auto-reagendar`
export function rescheduleToken(appointmentId: string, days = 14) {
  const exp = Math.floor((Date.now() + days * DAY) / 1000)
  const body = `${appointmentId}.${exp}`
  return `${body}.${crypto.createHmac('sha256', secret()).update(body).digest('hex').slice(0, 32)}`
}
export function readToken(token: string): string | null {
  const [id, exp, sig] = String(token || '').split('.')
  if (!id || !exp || !sig || Number(exp) * 1000 < Date.now()) return null
  const good = crypto.createHmac('sha256', secret()).update(`${id}.${exp}`).digest('hex').slice(0, 32)
  const a = Buffer.from(sig), b = Buffer.from(good)
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? id : null
}
export function rescheduleLink(clinicId: string, appointmentId: string) {
  const base = String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br'
  return `${base.replace(/\/$/, '')}/reagendar?clinicId=${encodeURIComponent(clinicId)}&t=${encodeURIComponent(rescheduleToken(appointmentId))}`
}

export const CONTACT_CLINIC = 'Para marcar, entre em contato com a clínica pelo telefone ou WhatsApp.'

// Falta que ainda pode ser reagendada: status NO_SHOW dentro da janela, sem outra consulta futura e sem reagendamento automático anterior.
export async function rescheduleEligibility(appointmentId: string, now = new Date()) {
  const appt = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { patient: { select: { id: true, fullName: true, clinicId: true } } } })
  if (!appt) return { ok: false as const, reason: 'Consulta não encontrada.' }
  const settings = await loadSettings(appt.clinicId)
  if (!settings.enabled) return { ok: false as const, reason: `O reagendamento automático não está disponível. ${CONTACT_CLINIC}` }
  if (appt.status !== 'NO_SHOW') return { ok: false as const, reason: `Esta consulta não consta como falta. ${CONTACT_CLINIC}` }
  if (now.getTime() - appt.scheduledAt.getTime() > settings.rescheduleDays * DAY) return { ok: false as const, reason: `O prazo para reagendar online expirou. ${CONTACT_CLINIC}` }
  const used = await prisma.appointmentHistory.count({ where: { clinicId: appt.clinicId, action: 'AUTO_RESCHEDULE', appointment: { patientId: appt.patientId } } })
  if (used >= settings.maxReschedules) return { ok: false as const, reason: `O reagendamento online já foi usado. ${CONTACT_CLINIC}` }
  const future = await prisma.appointment.count({ where: { patientId: appt.patientId, scheduledAt: { gt: now }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } } })
  if (future > 0) return { ok: false as const, reason: 'Você já tem uma consulta marcada.' }
  const blocked = (await activeAlerts(appt.clinicId, appt.patientId)).some((a) => a.blockBooking)
  if (blocked) return { ok: false as const, reason: `Não foi possível concluir online. ${CONTACT_CLINIC}` }
  return { ok: true as const, appt, settings }
}

export async function rescheduleSlots(appointmentId: string, now = new Date()) {
  const e = await rescheduleEligibility(appointmentId, now)
  if (!e.ok) return e
  const doctor = await pickDoctor(e.appt.clinicId, e.appt.tenantId, e.settings, e.appt.doctorId)
  if (!doctor) return { ok: false as const, reason: CONTACT_CLINIC }
  const days = await daysWithSlots(e.appt.clinicId, e.appt.tenantId, doctor.id, e.settings, true, now)
  return { ok: true as const, patientName: e.appt.patient.fullName, days, procedure: e.appt.procedure }
}

export async function doReschedule(appointmentId: string, dateISO: string, time: string, now = new Date()) {
  const e = await rescheduleEligibility(appointmentId, now)
  if (!e.ok) return { ok: false as const, status: 409, error: e.reason }
  const doctor = await pickDoctor(e.appt.clinicId, e.appt.tenantId, e.settings, e.appt.doctorId)
  if (!doctor) return { ok: false as const, status: 409, error: CONTACT_CLINIC }
  const free = await freeTimes(e.appt.clinicId, e.appt.tenantId, doctor.id, dateISO, e.settings.times, e.appt.durationMinutes || e.settings.durationMinutes, true)
  if (!free.includes(time)) return { ok: false as const, status: 409, error: 'Este horário não está mais disponível. Escolha outro.' }
  const at = parseLocal(dateISO, time)!
  await prisma.$transaction(async (tx) => {
    await tx.appointment.update({ where: { id: e.appt.id }, data: { scheduledAt: at, doctorId: doctor.id, userId: doctor.userId, status: 'CONFIRMED', confirmation: 'CONFIRMED', source: 'ONLINE' } })
    await tx.appointmentHistory.create({ data: { clinicId: e.appt.clinicId, tenantId: e.appt.tenantId, appointmentId: e.appt.id, action: 'AUTO_RESCHEDULE', requestedBy: 'PATIENT', reason: 'Reagendamento automático depois de falta (1 por paciente).', previousScheduledAt: e.appt.scheduledAt, newScheduledAt: at, previousStatus: 'NO_SHOW', newStatus: 'CONFIRMED' } })
  })
  return { ok: true as const, at }
}

export type FirstInput = { fullName: string; phone: string; dateISO: string; time: string }
// Primeira consulta: cria o paciente (se não existir com o mesmo nome e telefone) e a consulta confirmada.
export async function bookFirst(clinicId: string, input: FirstInput) {
  const clinic = await prisma.clinic.findFirst({ where: { id: clinicId, isActive: true }, select: { id: true, tenantId: true } })
  if (!clinic) return { ok: false as const, status: 404, error: 'Clínica não encontrada.' }
  const settings = await loadSettings(clinicId)
  if (!settings.enabled) return { ok: false as const, status: 409, error: 'O agendamento automático não está disponível. ' + CONTACT_CLINIC }
  const name = String(input.fullName || '').replace(/\s+/g, ' ').trim()
  const digits = String(input.phone || '').replace(/\D/g, '')
  if (name.length < 3 || digits.length < 10) return { ok: false as const, status: 400, error: 'Informe o nome completo e o telefone com DDD.' }
  const doctor = await pickDoctor(clinicId, clinic.tenantId, settings)
  if (!doctor) return { ok: false as const, status: 409, error: CONTACT_CLINIC }
  const free = await freeTimes(clinicId, clinic.tenantId, doctor.id, input.dateISO, settings.times, settings.durationMinutes, false)
  if (!free.includes(input.time)) return { ok: false as const, status: 409, error: 'Este horário não está mais disponível. Escolha outro.' }
  const at = parseLocal(input.dateISO, input.time)!
  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
  const rows = await prisma.patient.findMany({ where: { clinicId, tenantId: clinic.tenantId, isActive: true }, select: { id: true, phone: true, fullName: true } })
  let patient = rows.find((r) => r.phone.replace(/\D/g, '') === digits && norm(r.fullName) === norm(name)) || null
  if (patient) {
    if ((await activeAlerts(clinicId, patient.id)).some((a) => a.blockBooking)) return { ok: false as const, status: 409, error: `Não foi possível concluir online. ${CONTACT_CLINIC}` }
    // Quem já é paciente não usa a "primeira consulta": evita ocupar o horário e esconder pendência.
    const had = await prisma.appointment.count({ where: { patientId: patient.id, status: { in: ['COMPLETED', 'IN_PROGRESS'] } } })
    if (had > 0) return { ok: false as const, status: 409, error: `Você já é paciente da clínica. ${CONTACT_CLINIC}` }
    const hold = await getHold(clinicId, clinic.tenantId, patient.id).catch(() => null)
    if (hold?.blocked) return { ok: false as const, status: 409, error: `Há uma pendência a regularizar. ${CONTACT_CLINIC}` }
    const future = await prisma.appointment.count({ where: { patientId: patient.id, scheduledAt: { gt: new Date() }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } } })
    if (future > 0) return { ok: false as const, status: 409, error: 'Você já tem uma consulta marcada.' }
  } else {
    const { nextRecordNumber } = await import('../controllers/patientController')
    for (let i = 0; !patient; i++) {
      try { patient = await prisma.patient.create({ data: { clinicId, tenantId: clinic.tenantId, fullName: formatPersonName(name), phone: String(input.phone).trim(), recordNumber: await nextRecordNumber(clinicId) }, select: { id: true, phone: true, fullName: true } }) }
      catch (e) { if ((e as { code?: string })?.code !== 'P2002' || i >= 4) throw e }
    }
  }
  const appt = await prisma.$transaction(async (tx) => {
    const created = await tx.appointment.create({ data: { clinicId, tenantId: clinic.tenantId, patientId: patient!.id, doctorId: doctor.id, userId: doctor.userId, procedure: 'Primeira consulta (avaliação)', nextProcedure: 'Definir após atendimento', source: 'ONLINE', scheduledAt: at, durationMinutes: settings.durationMinutes, status: 'CONFIRMED', confirmation: 'CONFIRMED', confirmChannel: 'WHATSAPP', notes: 'Agendamento automático: SOMENTE consulta. Procedimentos são combinados com a clínica.' } })
    await tx.appointmentHistory.create({ data: { clinicId, tenantId: clinic.tenantId, appointmentId: created.id, action: 'ONLINE_REQUEST', requestedBy: 'PATIENT', reason: 'Primeira consulta agendada automaticamente.', newScheduledAt: at, newStatus: 'CONFIRMED' } })
    const eve = new Date(at.getTime() - DAY); eve.setUTCHours(12, 0, 0, 0)
    const rem = [{ type: 'CONFIRMATION', scheduledFor: new Date() }, ...(eve.getTime() > Date.now() ? [{ type: 'ONE_DAY_BEFORE', scheduledFor: eve }] : [])]
    await tx.appointmentReminder.createMany({ data: rem.map((r) => ({ clinicId, tenantId: clinic.tenantId, appointmentId: created.id, type: r.type, channel: 'WHATSAPP', scheduledFor: r.scheduledFor })) })
    return created
  })
  return { ok: true as const, id: appt.id, at }
}
