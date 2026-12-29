import crypto from 'crypto'
import { prisma } from '../lib/prisma'
import { activeAlerts } from './receptionAlertService'
import { CONTACT_CLINIC, daysWithSlots, freeTimes, loadSettings, parseLocal } from './autoBookingService'

// Portal do paciente (28/12/2026, pedido do Robson): usuário = primeiro nome, senha = CPF. Nada é gravado: o login confere o
// cadastro do paciente (Patient.cpf). O paciente vê SÓ a própria consulta e horários livres (nunca nomes de outros pacientes) e
// só remarca nos horários autorizados, 1 vez, dentro do intervalo de retorno da clínica (15, 21, 30 dias...).
const DAY = 86400000
const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '')
const secret = () => `${process.env.JWT_SECRET || ''}:portal-paciente`

const fails = new Map<string, { n: number; until: number }>()
function throttled(key: string) { const f = fails.get(key); return Boolean(f && f.n >= 8 && f.until > Date.now()) }
function fail(key: string) { const f = fails.get(key); const n = f && f.until > Date.now() ? f.n + 1 : 1; fails.set(key, { n, until: Date.now() + 15 * 60000 }) }

function sign(patientId: string, clinicId: string) {
  const body = `${patientId}.${clinicId}.${Math.floor((Date.now() + 2 * 3600000) / 1000)}`
  return `${body}.${crypto.createHmac('sha256', secret()).update(body).digest('hex').slice(0, 32)}`
}
export function readSession(token: string): { patientId: string; clinicId: string } | null {
  const [patientId, clinicId, exp, sig] = String(token || '').split('.')
  if (!patientId || !clinicId || !exp || !sig || Number(exp) * 1000 < Date.now()) return null
  const good = crypto.createHmac('sha256', secret()).update(`${patientId}.${clinicId}.${exp}`).digest('hex').slice(0, 32)
  const a = Buffer.from(sig), b = Buffer.from(good)
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? { patientId, clinicId } : null
}

export async function login(clinicId: string, user: string, password: string, ip: string) {
  const key = `${clinicId}:${ip}`
  if (throttled(key)) return { ok: false as const, status: 429, error: 'Muitas tentativas. Tente de novo em 15 minutos.' }
  const cpf = String(password || '').replace(/\D/g, '')
  const wrong = { ok: false as const, status: 401, error: 'Usuário ou senha incorretos.' }
  if (cpf.length !== 11 || !norm(user)) { fail(key); return wrong }
  const clinic = await prisma.clinic.findFirst({ where: { id: clinicId, isActive: true }, select: { tenantId: true, name: true, displayName: true } })
  if (!clinic) return wrong
  const settings = await loadSettings(clinicId)
  if (!settings.enabled) return { ok: false as const, status: 409, error: 'O portal não está disponível. ' + CONTACT_CLINIC }
  const rows = await prisma.patient.findMany({ where: { clinicId, tenantId: clinic.tenantId, isActive: true, cpf: { not: null } }, select: { id: true, fullName: true, cpf: true } })
  const hit = rows.find((r) => String(r.cpf).replace(/\D/g, '') === cpf && norm(r.fullName.trim().split(/\s+/)[0] || '') === norm(user))
  if (!hit) { fail(key); return wrong }
  return { ok: true as const, token: sign(hit.id, clinicId), firstName: hit.fullName.trim().split(/\s+/)[0] }
}

function intervalOf(notes: string | null, def: number) {
  const m = /INTERVALO=(\d{1,2})/i.exec(notes || '')
  return m ? Math.min(90, Math.max(1, Number(m[1]))) : def
}

async function nextAppointment(clinicId: string, patientId: string) {
  return prisma.appointment.findFirst({ where: { clinicId, patientId, scheduledAt: { gt: new Date() }, status: { in: ['SCHEDULED', 'CONFIRMED'] } }, orderBy: { scheduledAt: 'asc' } })
}

// Regra de remarcação do portal: 1 vez por paciente, só para até `intervalo` dias depois da data original, só nos horários autorizados.
export async function view(token: string, now = new Date()) {
  const ses = readSession(token)
  if (!ses) return { ok: false as const, status: 401, error: 'Sessão expirada. Entre novamente.' }
  const patient = await prisma.patient.findFirst({ where: { id: ses.patientId, clinicId: ses.clinicId }, select: { fullName: true, tenantId: true } })
  if (!patient) return { ok: false as const, status: 401, error: 'Sessão inválida.' }
  const settings = await loadSettings(ses.clinicId)
  const appt = await nextAppointment(ses.clinicId, ses.patientId)
  const base = { ok: true as const, firstName: patient.fullName.trim().split(/\s+/)[0] }
  if (!appt) return { ...base, appointment: null, canReschedule: false, message: `Você não tem consulta marcada. ${CONTACT_CLINIC}` }
  const interval = intervalOf(appt.notes, settings.returnIntervalDays)
  const rule = `Você pode remarcar UMA vez, para até ${interval} dias depois da data original, nos horários disponibilizados pela clínica. Se precisar com urgência, entre em contato com a clínica pelo telefone ou WhatsApp.`
  const used = await prisma.appointmentHistory.count({ where: { clinicId: ses.clinicId, action: 'AUTO_RESCHEDULE', appointment: { patientId: ses.patientId } } })
  const blocked = (await activeAlerts(ses.clinicId, ses.patientId)).some((a) => a.blockBooking)
  const appointment = { at: appt.scheduledAt.toISOString(), procedure: appt.procedure }
  if (blocked) return { ...base, appointment, canReschedule: false, rule, message: `Não foi possível remarcar online. ${CONTACT_CLINIC}` }
  if (used >= settings.maxReschedules) return { ...base, appointment, canReschedule: false, rule, message: `A remarcação online já foi usada. ${CONTACT_CLINIC}` }
  if (appt.scheduledAt.getTime() - now.getTime() < 24 * 3600000) return { ...base, appointment, canReschedule: false, rule, message: `Faltam menos de 24 horas para a consulta. Para remarcar, entre em contato com a clínica.` }
  const doctor = await prisma.doctor.findFirst({ where: { id: appt.doctorId, clinicId: ses.clinicId, isActive: true } })
  if (!doctor) return { ...base, appointment, canReschedule: false, rule, message: CONTACT_CLINIC }
  const all = await daysWithSlots(ses.clinicId, patient.tenantId, doctor.id, settings, true, now, interval + Math.ceil((appt.scheduledAt.getTime() - now.getTime()) / DAY))
  const limit = appt.scheduledAt.getTime() + interval * DAY
  const days = all.filter((d) => { const t = new Date(`${d.dateISO}T12:00:00-03:00`).getTime(); return t <= limit && t >= now.getTime() + DAY - 12 * 3600000 })
  return { ...base, appointment, canReschedule: days.length > 0, rule, days, message: days.length ? undefined : `Não há horários livres dentro do prazo. ${CONTACT_CLINIC}` }
}

export async function reschedule(token: string, dateISO: string, time: string, now = new Date()) {
  const v = await view(token, now)
  if (!v.ok) return v
  if (!v.canReschedule || !('days' in v) || !v.days) return { ok: false as const, status: 409, error: v.message || CONTACT_CLINIC }
  if (!v.days.some((d) => d.dateISO === dateISO && d.times.includes(time))) return { ok: false as const, status: 409, error: 'Este horário não está disponível. Escolha outro.' }
  const ses = readSession(token)!
  const appt = await nextAppointment(ses.clinicId, ses.patientId)
  if (!appt) return { ok: false as const, status: 409, error: CONTACT_CLINIC }
  const settings = await loadSettings(ses.clinicId)
  const free = await freeTimes(ses.clinicId, appt.tenantId, appt.doctorId, dateISO, settings.times, appt.durationMinutes, true)
  if (!free.includes(time)) return { ok: false as const, status: 409, error: 'Este horário acabou de ser ocupado. Escolha outro.' }
  const at = parseLocal(dateISO, time)!
  await prisma.$transaction(async (tx) => {
    await tx.appointment.update({ where: { id: appt.id }, data: { scheduledAt: at, status: 'CONFIRMED', confirmation: 'CONFIRMED' } })
    await tx.appointmentHistory.create({ data: { clinicId: ses.clinicId, tenantId: appt.tenantId, appointmentId: appt.id, action: 'AUTO_RESCHEDULE', requestedBy: 'PATIENT', reason: 'Remarcação pelo portal do paciente (1 por paciente).', previousScheduledAt: appt.scheduledAt, newScheduledAt: at, previousStatus: appt.status, newStatus: 'CONFIRMED' } })
  })
  return { ok: true as const, at }
}
