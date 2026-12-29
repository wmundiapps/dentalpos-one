import { importedOriginsToSkip } from './importedHold'
import { prisma } from '../lib/prisma'
import { dispatchRevah } from './revahProviderService'
import { getDemoAccess } from './demoAccessService'
import { sendManagerDigest } from '../controllers/pendingAlertController'
import { notifyPartners } from './stockPartnerService'
import { sendCashClose } from './dailyCashService'
import { sendMissingPunchAlerts } from './hrTimeAlertService'
import { buildJourney, journeyBody, journeyWindow, patientAlerts } from './patientJourneyService'
import { processOffsmart } from './offsmartService'
import { processBudgetFollowUps } from './budgetFollowUpService'
import { sendGrowthDigest } from './growthService'
import { sendDailyRoutine } from './dailyRoutineService'
import { processWinback } from './winbackService'
import { processMarket } from './marketService'
import { processNatalLeads } from './natalLeadsService'
import { processOrcamentoAviso } from './orcamentoAvisoService'
import { processEmailsMensais } from './emailsMensaisService'
import { processFeatureTrials, processStartOffer } from './featureTrialService'

// Acompanhamento de pacientes sem agendar e de pacientes devendo:
// - lista semanal por e-mail (segunda-feira) e nos painéis da recepção e clínico;
// - resumo diário de pacientes devendo por e-mail ao responsável;
// - aviso diário ao paciente devedor, sem valor: pede só que entre em contato com a clínica.
// Configuração na flag da clínica (sem tabela nova); o controle de "uma vez por dia" fica na própria flag.
export const FLAG_KEY = 'FOLLOWUP_DIGEST'
export const NOTICE_MARKER = '[PENDENCIA]'
const DAY = 86400000
const SENDER = 'CompletoDonto <contato@dentalpos.com.br>'
const WEEKLY_HOUR_BRT = 8
const DAILY_HOUR_BRT = 8
const JOURNEY_HOUR_BRT = 8
const NOTICE_HOUR_BRT = 9
const NOTICE_MAX_PER_RUN = 100
let running = false

export const brtDay = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10)
const brtHour = (d: Date) => new Date(d.getTime() - 3 * 3600000).getUTCHours()
const brtWeekday = (d: Date) => new Date(d.getTime() - 3 * 3600000).getUTCDay() // 0 = domingo, 1 = segunda
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type FollowUpSettings = {
  weeklyList: boolean
  dailyDebtors: boolean
  dailyJourney: boolean
  debtorNotice: boolean
  skipImported: boolean
  emails: string[]
  lastWeekly: string | null
  lastDaily: string | null
  lastJourney: string | null
  lastFinance?: string | null
  lastPayables?: string | null
  lastLab?: string | null
  lastFiscal?: string | null
  financeEvery3Days?: boolean
}

export async function loadSettings(clinicId: string): Promise<FollowUpSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: FLAG_KEY } } })
  const m = (row?.metadata || {}) as Partial<FollowUpSettings>
  return {
    weeklyList: m.weeklyList !== false,
    dailyDebtors: m.dailyDebtors !== false,
    dailyJourney: m.dailyJourney !== false,
    debtorNotice: m.debtorNotice !== false,
    skipImported: m.skipImported !== false,
    emails: Array.isArray(m.emails) ? m.emails.map((e) => String(e).trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)).slice(0, 10) : [],
    lastWeekly: m.lastWeekly || null,
    lastDaily: m.lastDaily || null,
    lastJourney: m.lastJourney || null,
    lastFinance: m.lastFinance || null,
    lastPayables: m.lastPayables || null,
    lastLab: m.lastLab || null,
    lastFiscal: m.lastFiscal || null,
    financeEvery3Days: m.financeEvery3Days !== false,
  }
}

export async function saveSettings(clinicId: string, tenantId: string, s: FollowUpSettings) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: FLAG_KEY } },
    update: { enabled: true, metadata: s as never },
    create: { clinicId, tenantId, key: FLAG_KEY, enabled: true, rolloutStage: 'GA', metadata: s as never },
  })
}

// Clínicas contratadas (as de demonstração não recebem envios automáticos).
export type Clinic = { id: string; tenantId: string; name: string; phone: string; email: string }

export async function paidClinics(): Promise<Clinic[]> {
  const clinics = await prisma.clinic.findMany({ where: { isActive: true, NOT: { plan: { startsWith: 'DEMO' } } }, select: { id: true, tenantId: true, name: true, displayName: true, phone: true, email: true }, take: 500 })
  const out: Clinic[] = []
  for (const c of clinics) {
    try { if ((await getDemoAccess(c.id)).isDemo) continue } catch { continue }
    out.push({ id: c.id, tenantId: c.tenantId, name: c.displayName || c.name, phone: c.phone, email: c.email })
  }
  return out
}

// Proprietário e gestor: administradores + usuários com perfil Gestor, mais os e-mails extras configurados em Acompanhamento.
export async function managerEmails(clinicId: string, tenantId: string, s: FollowUpSettings): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { clinicId, tenantId, isActive: true, OR: [{ role: 'ADMIN' }, { accessProfiles: { some: { profile: { code: 'GESTOR', isActive: true } } } }] },
    select: { email: true }, take: 12,
  })
  return [...new Set([...s.emails, ...users.map((u) => String(u.email || '').trim().toLowerCase())].filter((e) => EMAIL_RE.test(e)))].slice(0, 15)
}

export async function ownerEmails(clinicId: string, tenantId: string, s: FollowUpSettings): Promise<string[]> {
  if (s.emails.length) return s.emails
  const admins = await prisma.user.findMany({ where: { clinicId, tenantId, isActive: true, role: 'ADMIN' }, select: { email: true }, take: 5 })
  return [...new Set(admins.map((a) => a.email.toLowerCase()).filter((e) => EMAIL_RE.test(e)))]
}

// Todos os usuários ativos da clínica (decisão do Robson em 13/12/2026: a lista semanal de pacientes sem agendar vai para todos), mais os e-mails extras.
export async function allUserEmails(clinicId: string, tenantId: string, s: FollowUpSettings): Promise<string[]> {
  const users = await prisma.user.findMany({ where: { clinicId, tenantId, isActive: true }, select: { email: true }, take: 60 })
  return [...new Set([...s.emails, ...users.map((u) => String(u.email || '').trim().toLowerCase())].filter((e) => EMAIL_RE.test(e) && !e.endsWith('.invalid')))].slice(0, 60)
}

// ---------------- pacientes sem agendar ----------------
export type UnscheduledKind = 'FALTOU' | 'CANCELOU' | 'SEM_RETORNO'
export type UnscheduledPatient = { id: string; name: string; phone: string; email: string | null; kind: UnscheduledKind; lastVisit: string; daysAway: number }
export const KIND_LABEL: Record<UnscheduledKind, string> = { FALTOU: 'Faltaram e não remarcaram', CANCELOU: 'Cancelaram e não remarcaram', SEM_RETORNO: 'Atendidos sem próxima consulta marcada' }

// Último contato de cada paciente (consulta realizada, falta ou cancelamento) e nenhuma consulta futura marcada.
export async function unscheduledPatients(clinicId: string, tenantId: string, opts: { now?: Date; minDays?: number; maxMonths?: number } = {}): Promise<UnscheduledPatient[]> {
  const now = opts.now || new Date()
  const from = new Date(now.getTime() - (opts.maxMonths ?? 24) * 30 * DAY)
  const until = new Date(now.getTime() - (opts.minDays ?? 3) * DAY)
  const rows = await prisma.$queryRaw<Array<{ id: string; fullName: string; phone: string | null; email: string | null; last: Date; status: string }>>`
    SELECT p."id", p."fullName", p."phone", p."email", l."last", l."status"
    FROM (
      SELECT DISTINCT ON (a."patientId") a."patientId", a."scheduledAt" AS "last", a."status"
      FROM "Appointment" a
      WHERE a."clinicId" = ${clinicId} AND a."tenantId" = ${tenantId} AND a."scheduledAt" <= ${now} AND a."status" IN ('COMPLETED', 'NO_SHOW', 'CANCELLED')
      ORDER BY a."patientId", a."scheduledAt" DESC
    ) l
    JOIN "Patient" p ON p."id" = l."patientId"
    WHERE p."clinicId" = ${clinicId} AND p."tenantId" = ${tenantId} AND p."isActive" = true AND COALESCE(p."status", 'Ativo') <> 'Inativo'
      AND l."last" <= ${until} AND l."last" >= ${from}
      AND NOT EXISTS (SELECT 1 FROM "Appointment" f WHERE f."patientId" = p."id" AND f."scheduledAt" > ${now} AND f."status" NOT IN ('CANCELLED', 'NO_SHOW'))
    ORDER BY l."last" DESC
    LIMIT 1500`
  const kindOf = (s: string): UnscheduledKind => (s === 'NO_SHOW' ? 'FALTOU' : s === 'CANCELLED' ? 'CANCELOU' : 'SEM_RETORNO')
  return rows.map((r) => ({ id: r.id, name: r.fullName, phone: r.phone || '', email: r.email, kind: kindOf(r.status), lastVisit: r.last.toISOString(), daysAway: Math.floor((now.getTime() - r.last.getTime()) / DAY) }))
}

export function groupUnscheduled(list: UnscheduledPatient[]) {
  const order: UnscheduledKind[] = ['FALTOU', 'CANCELOU', 'SEM_RETORNO']
  return order.map((kind) => ({ kind, label: KIND_LABEL[kind], total: list.filter((p) => p.kind === kind).length, patients: list.filter((p) => p.kind === kind) }))
}

// ---------------- pacientes devendo ----------------
export type Debtor = { patientId: string; name: string; phone: string; email: string | null; total: number; count: number; oldestISO: string; daysOverdue: number }

export async function debtors(clinicId: string, tenantId: string, now = new Date()): Promise<Debtor[]> {
  const skip = await importedOriginsToSkip(clinicId)
  const entries = await prisma.financialEntry.findMany({
    where: { clinicId, tenantId, type: 'INCOME', status: { notIn: ['PAID', 'CANCELLED'] }, patientId: { not: null }, dueDate: { lt: now }, ...(skip.length ? { origin: { notIn: skip } } : {}) },
    select: { patientId: true, amount: true, dueDate: true, patient: { select: { fullName: true, phone: true, email: true, isActive: true } } },
    take: 3000,
  })
  const today = brtDay(now)
  const byPatient = new Map<string, Debtor>()
  for (const e of entries) {
    if (!e.patientId || !e.patient || !e.patient.isActive) continue
    const dueISO = e.dueDate.toISOString().slice(0, 10)
    if (dueISO >= today) continue
    const days = Math.round((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${dueISO}T12:00:00Z`).getTime()) / DAY)
    const cur = byPatient.get(e.patientId) || { patientId: e.patientId, name: e.patient.fullName, phone: e.patient.phone || '', email: e.patient.email, total: 0, count: 0, oldestISO: dueISO, daysOverdue: 0 }
    cur.total += Number(e.amount)
    cur.count += 1
    if (dueISO < cur.oldestISO) cur.oldestISO = dueISO
    cur.daysOverdue = Math.max(cur.daysOverdue, days)
    byPatient.set(e.patientId, cur)
  }
  return [...byPatient.values()].sort((a, b) => b.daysOverdue - a.daysOverdue)
}

// ---------------- e-mails ----------------
export async function sendMail(to: string, subject: string, body: string): Promise<boolean> {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim()
  if (!apiKey) return false
  try {
    const r = await dispatchRevah('EMAIL', to, body, { apiKey, subject }, SENDER)
    return !r.simulated
  } catch (error) {
    console.error('Falha ao enviar e-mail de acompanhamento:', error)
    return false
  }
}

const panelLink = () => `${(String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br').replace(/\/$/, '')}/painel-atendimentos`

export function weeklyBody(clinicName: string, list: UnscheduledPatient[]) {
  const groups = groupUnscheduled(list)
  const lines = [`Resumo semanal da ${clinicName}: pacientes que ficaram sem agendar (${list.length}).`, '']
  for (const g of groups) {
    lines.push(`${g.label}: ${g.total}`)
    for (const p of g.patients.slice(0, 40)) lines.push(`• ${p.name}${p.phone ? ` — ${p.phone}` : ''} — último contato há ${p.daysAway} dia(s) (${dmy(p.lastVisit.slice(0, 10))})`)
    if (g.total > 40) lines.push(`… e mais ${g.total - 40} no painel.`)
    lines.push('')
  }
  lines.push(`Veja a lista completa e entre em contato pelo painel: ${panelLink()}`)
  return lines.join('\n')
}

export type RecentPayment = { name: string; phone: string; description: string; amount: number; paidAt: Date; method: string }

// Quem pagou nos últimos dias (recebimentos quitados).
export async function recentPayers(clinicId: string, tenantId: string, now = new Date(), days = 3): Promise<RecentPayment[]> {
  const rows = await prisma.financialEntry.findMany({
    where: { clinicId, tenantId, type: 'INCOME', status: 'PAID', origin: { not: 'REPASSE_INTERNO' }, paidAt: { gte: new Date(now.getTime() - days * DAY) } },
    select: { description: true, amount: true, paidAt: true, paymentMethod: true, patient: { select: { fullName: true, phone: true } } },
    orderBy: { paidAt: 'desc' }, take: 500,
  })
  return rows.map((r) => ({ name: r.patient?.fullName || '(sem paciente)', phone: r.patient?.phone || '', description: r.description, amount: Number(r.amount), paidAt: r.paidAt as Date, method: r.paymentMethod || '' }))
}

export function financeBody(clinicName: string, debt: Debtor[], paid: RecentPayment[]) {
  const totalDebt = debt.reduce((a, d) => a + d.total, 0)
  const totalPaid = paid.reduce((a, p) => a + p.amount, 0)
  const lines = [`Resumo financeiro de 3 em 3 dias — ${clinicName}`, '', `INADIMPLENTES: ${debt.length} paciente(s), ${brl(totalDebt)} em atraso.`]
  for (const d of debt.slice(0, 80)) lines.push(`• ${d.name}${d.phone ? ` — ${d.phone}` : ''} — ${brl(d.total)} (${d.count} lançamento(s), mais antigo vencido em ${dmy(d.oldestISO)}, há ${d.daysOverdue} dia(s))`)
  if (debt.length > 80) lines.push(`… e mais ${debt.length - 80} no Contas a Receber.`)
  lines.push('', `PAGADORES dos últimos 3 dias: ${paid.length} pagamento(s), ${brl(totalPaid)} recebidos.`)
  for (const p of paid.slice(0, 80)) lines.push(`• ${p.name}${p.phone ? ` — ${p.phone}` : ''} — ${brl(p.amount)} em ${dmy(p.paidAt.toISOString().slice(0, 10))}${p.method ? ` (${p.method})` : ''} — ${p.description}`)
  if (paid.length > 80) lines.push(`… e mais ${paid.length - 80} no Contas a Receber.`)
  return lines.join('\n')
}

// Lista de inadimplentes e de pagadores, de 3 em 3 dias, às 8h de Brasília (decisão do Robson em 13/12/2026).
export async function sendFinanceEvery3Days(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  const daysSince = s.lastFinance ? Math.round((new Date(`${brtDay(now)}T12:00:00Z`).getTime() - new Date(`${s.lastFinance}T12:00:00Z`).getTime()) / DAY) : 99
  if (!opts.force && (s.financeEvery3Days === false || brtHour(now) < 8 || daysSince < 3)) return { skipped: true }
  const to = await ownerEmails(c.id, c.tenantId, s)
  if (!to.length) return { skipped: true, reason: 'sem e-mail de destino' }
  const [debt, paid] = await Promise.all([debtors(c.id, c.tenantId, now), recentPayers(c.id, c.tenantId, now, 3)])
  const body = financeBody(c.name, debt, paid)
  let sent = 0
  for (const address of to) if (await sendMail(address, `Inadimplentes (${debt.length}) e pagadores (${paid.length}) — resumo de 3 em 3 dias`, body)) sent += 1
  if (sent && !opts.force) await saveSettings(c.id, c.tenantId, { ...s, lastFinance: brtDay(now) })
  return { skipped: false, debtors: debt.length, payers: paid.length, sent }
}

export function debtorsBody(clinicName: string, list: Debtor[]) {
  const total = list.reduce((a, d) => a + d.total, 0)
  const lines = [`Pacientes com pagamento em atraso na ${clinicName}: ${list.length} paciente(s), ${brl(total)} no total.`, '']
  for (const d of list.slice(0, 80)) lines.push(`• ${d.name}${d.phone ? ` — ${d.phone}` : ''} — ${brl(d.total)} (${d.count} lançamento(s), mais antigo vencido em ${dmy(d.oldestISO)}, há ${d.daysOverdue} dia(s))`)
  if (list.length > 80) lines.push(`… e mais ${list.length - 80} no Contas a Receber.`)
  lines.push('', 'Hoje cada paciente da lista que tem e-mail cadastrado recebeu um aviso pedindo que entre em contato com a clínica (sem citar valores).')
  return lines.join('\n')
}

export function noticeBody(clinicName: string, patientName: string, clinicPhone: string, clinicEmail: string) {
  const first = patientName.trim().split(/\s+/)[0] || 'paciente'
  const d = clinicPhone.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  const fmt = d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : clinicPhone
  const contact = fmt ? `pelo WhatsApp ou telefone ${fmt}` : clinicEmail ? `pelo e-mail ${clinicEmail}` : ''
  return `Olá, ${first}! A ${clinicName} gostaria de falar com você sobre um assunto do seu interesse. Por favor, retorne ${contact ? `${contact}` : "entrando em contato com a clínica"}, em horário comercial. Obrigado!\n\nSe você já entrou em contato conosco, desconsidere esta mensagem.`
}

export async function sendWeeklyList(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (!s.weeklyList || brtWeekday(now) !== 1 || brtHour(now) < WEEKLY_HOUR_BRT || s.lastWeekly === brtDay(now))) return { skipped: true }
  const to = await allUserEmails(c.id, c.tenantId, s)
  if (!to.length) return { skipped: true, reason: 'sem e-mail de destino' }
  const list = await unscheduledPatients(c.id, c.tenantId, { now })
  const body = weeklyBody(c.name, list)
  let sent = 0
  for (const address of to) if (await sendMail(address, `Pacientes sem agendar (${list.length}) — resumo semanal`, body)) sent += 1
  if (sent && !opts.force) await saveSettings(c.id, c.tenantId, { ...s, lastWeekly: brtDay(now) })
  return { skipped: false, patients: list.length, sent }
}

export async function sendDailyDebtors(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (!s.dailyDebtors || brtHour(now) < DAILY_HOUR_BRT || s.lastDaily === brtDay(now))) return { skipped: true }
  const list = await debtors(c.id, c.tenantId, now)
  const to = await ownerEmails(c.id, c.tenantId, s)
  let sent = 0
  if (list.length && to.length) {
    const body = debtorsBody(c.name, list)
    for (const address of to) if (await sendMail(address, `Pacientes devendo (${list.length}) — resumo diário`, body)) sent += 1
  }
  if (!opts.force) await saveSettings(c.id, c.tenantId, { ...s, lastDaily: brtDay(now) })
  return { skipped: false, patients: list.length, sent }
}

// Jornada dos pacientes: um e-mail por dia ao responsável com o movimento de cada paciente (orçamento, consulta, procedimento, financeiro, laboratório).
export async function sendDailyJourney(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (!s.dailyJourney || brtHour(now) < JOURNEY_HOUR_BRT || s.lastJourney === brtDay(now))) return { skipped: true }
  const { from, to } = journeyWindow(now)
  const { patients, truncated } = await buildJourney(c.id, c.tenantId, from, to, now)
  const to2 = await managerEmails(c.id, c.tenantId, s)
  let sent = 0
  if (patients.length && to2.length) {
    const body = journeyBody(c.name, from, to, patients, truncated)
    const alerts = patients.filter((p) => patientAlerts(p).length).length
    const subject = `Jornada dos pacientes — ${brtDay(from).slice(8, 10)}/${brtDay(from).slice(5, 7)}: ${patients.length} paciente(s)${alerts ? `, ${alerts} com atenção` : ''}`
    for (const address of to2) if (await sendMail(address, subject, body)) sent += 1
  }
  if (!opts.force) await saveSettings(c.id, c.tenantId, { ...s, lastJourney: brtDay(now) })
  return { skipped: false, patients: patients.length, sent }
}

// Um aviso por paciente por dia, sem valores, só pedindo contato com a clínica.
export async function sendDebtorNotices(c: Clinic, opts: { now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!s.debtorNotice || brtHour(now) < NOTICE_HOUR_BRT) return { skipped: true }
  const today = new Date(`${brtDay(now)}T00:00:00-03:00`)
  const doneToday = new Set((await prisma.revahMessage.findMany({ where: { clinicId: c.id, content: { startsWith: NOTICE_MARKER }, createdAt: { gte: today } }, select: { destination: true }, take: 2000 })).map((m) => m.destination.toLowerCase()))
  let sent = 0
  for (const d of await debtors(c.id, c.tenantId, now)) {
    if (sent >= NOTICE_MAX_PER_RUN) break
    if (!d.email || !EMAIL_RE.test(d.email) || doneToday.has(d.email.toLowerCase())) continue
    const body = noticeBody(c.name, d.name, c.phone, c.email)
    if (await sendMail(d.email, `Mensagem da ${c.name}: entre em contato conosco`, body)) {
      sent += 1
      await prisma.revahMessage.create({ data: { clinicId: c.id, tenantId: c.tenantId, senderId: null, channel: 'EMAIL', destination: d.email, content: `${NOTICE_MARKER} ${body}`, contactName: d.name, provider: 'RESEND', providerMessageId: `followup-${Date.now()}`, status: 'SENT', sentAt: new Date() } }).catch(() => undefined)
    }
  }
  return { skipped: false, sent }
}

// Contas a pagar: vencimentos de hoje + projeção dos próximos 5 dias (e o que já está vencido). Todo dia a partir das 8h de Brasília.
export async function sendDailyPayables(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (brtHour(now) < 8 || s.lastPayables === brtDay(now))) return { skipped: true }
  const today = brtDay(now)
  const addDay = (iso: string, n: number) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10)
  const last = addDay(today, 5)
  const rows = await prisma.financialEntry.findMany({
    where: { clinicId: c.id, tenantId: c.tenantId, type: 'EXPENSE', status: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { lte: new Date(`${last}T23:59:59Z`) } },
    select: { description: true, amount: true, dueDate: true, personName: true },
    orderBy: { dueDate: 'asc' }, take: 400,
  })
  const items = rows.map((r) => ({ iso: (r.dueDate as Date).toISOString().slice(0, 10), text: `${r.description}${r.personName ? ` (${r.personName})` : ''}`, amount: Number(r.amount) }))
  const sum = (l: typeof items) => l.reduce((a, i) => a + i.amount, 0)
  const overdue = items.filter((i) => i.iso < today)
  const todays = items.filter((i) => i.iso === today)
  const lines = [`Contas a pagar — ${c.name} — ${dmy(today)}`, '']
  lines.push(`VENCEM HOJE: ${todays.length} conta(s), ${brl(sum(todays))}`)
  for (const i of todays) lines.push(`• ${i.text} — ${brl(i.amount)}`)
  lines.push('', 'PRÓXIMOS 5 DIAS:')
  let ahead = 0
  for (let n = 1; n <= 5; n++) {
    const day = addDay(today, n)
    const list = items.filter((i) => i.iso === day)
    ahead += sum(list)
    lines.push(`${dmy(day)} — ${list.length ? `${list.length} conta(s), ${brl(sum(list))}` : 'nada a vencer'}`)
    for (const i of list) lines.push(`   • ${i.text} — ${brl(i.amount)}`)
  }
  lines.push('', `TOTAL previsto (hoje + 5 dias): ${brl(sum(todays) + ahead)}`)
  if (overdue.length) {
    lines.push('', `JÁ VENCIDAS E NÃO PAGAS: ${overdue.length} conta(s), ${brl(sum(overdue))}`)
    for (const i of overdue.slice(0, 40)) lines.push(`• ${dmy(i.iso)} — ${i.text} — ${brl(i.amount)}`)
  }
  lines.push('', 'Veja e dê baixa em: https://app.dentalpos.com.br/financeiro?tipo=Despesa')
  const to = await ownerEmails(c.id, c.tenantId, s)
  let sent = 0
  const subject = `Contas a pagar: ${todays.length} hoje (${brl(sum(todays))}) e ${brl(ahead)} nos próximos 5 dias`
  for (const address of to) if (await sendMail(address, subject, lines.join('\n'))) sent += 1
  if (!opts.force && (sent || !to.length)) await saveSettings(c.id, c.tenantId, { ...(await loadSettings(c.id)), lastPayables: today })
  return { skipped: false, sent }
}

// Laboratório: o que está lá agora e o que foi entregue nas últimas 24h. Todo dia a partir das 8h de Brasília.
export async function sendDailyLab(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (brtHour(now) < 8 || s.lastLab === brtDay(now))) return { skipped: true }
  const today = brtDay(now)
  const since = new Date(now.getTime() - DAY)
  const [pending, deliveredNow, oldPending, oldDelivered] = await Promise.all([
    prisma.labServiceOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, status: { in: ['SENT', 'RECEIVED'] } }, select: { protocol: true, patientName: true, laboratoryName: true, service: true, dentistName: true, status: true, stage: true, dueAt: true }, orderBy: { dueAt: 'asc' }, take: 200 }),
    prisma.labServiceOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, status: 'DELIVERED', deliveredAt: { gte: since } }, select: { protocol: true, patientName: true, laboratoryName: true, service: true, deliveredAt: true }, orderBy: { deliveredAt: 'desc' }, take: 100 }),
    prisma.labOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, deletedAt: null, NOT: { status: 'Entregue' } }, select: { trackingCode: true, patientName: true, workType: true, status: true, dueDate: true }, orderBy: { dueDate: 'asc' }, take: 200 }),
    prisma.labOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, deletedAt: null, status: 'Entregue', deliveredAt: { gte: since } }, select: { trackingCode: true, patientName: true, workType: true, deliveredAt: true }, orderBy: { deliveredAt: 'desc' }, take: 100 }),
  ])
  const day = (d: Date | null) => (d ? dmy(d.toISOString().slice(0, 10)) : 'sem data')
  const late = (d: Date | null) => (d && d.toISOString().slice(0, 10) < today ? ' — ATRASADO' : '')
  const inLab = pending.length + oldPending.length
  const done = deliveredNow.length + oldDelivered.length
  const lines = [`Laboratório — ${c.name} — ${dmy(today)}`, '', `NO LABORATÓRIO AGORA: ${inLab} serviço(s)`]
  for (const o of pending) lines.push(`• ${o.patientName} — ${o.service} (${o.laboratoryName}) — ${o.status === 'SENT' ? 'enviado, aguardando recebimento' : o.stage === 'FINISHED' ? 'pronto' : 'em produção'} — prazo ${day(o.dueAt)}${late(o.dueAt)}`)
  for (const o of oldPending) lines.push(`• ${o.patientName} — ${o.workType} (${o.status}) — prazo ${day(o.dueDate)}${late(o.dueDate)}`)
  lines.push('', `ENTREGUES nas últimas 24h: ${done} serviço(s)`)
  for (const o of deliveredNow) lines.push(`• ${o.patientName} — ${o.service} (${o.laboratoryName}) — entregue em ${day(o.deliveredAt)}`)
  for (const o of oldDelivered) lines.push(`• ${o.patientName} — ${o.workType} — entregue em ${day(o.deliveredAt)}`)
  lines.push('', 'Veja todos em: https://app.dentalpos.com.br/laboratorio')
  const to = await managerEmails(c.id, c.tenantId, s)
  let sent = 0
  for (const address of to) if (await sendMail(address, `Laboratório: ${inLab} em andamento, ${done} entregue(s) nas últimas 24h`, lines.join('\n'))) sent += 1
  if (!opts.force && (sent || !to.length)) await saveSettings(c.id, c.tenantId, { ...(await loadSettings(c.id)), lastLab: today })
  return { skipped: false, sent, inLab, done }
}

// Notas fiscais e recibos que faltam, separados por empresa: NFS-e não emitidas, recibos (Receita Saúde) não lançados e
// recebimentos pagos que ainda não geraram documento fiscal. Todo dia a partir das 8h de Brasília (decisão do Robson, 13/12/2026).
export async function sendFiscalPending(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadSettings(c.id)
  if (!opts.force && (brtHour(now) < 8 || s.lastFiscal === brtDay(now))) return { skipped: true }
  const { entityLabel } = await import('./entityService')
  const docs = await prisma.fiscalDocument.findMany({
    where: { clinicId: c.id, tenantId: c.tenantId, status: { in: ['AGUARDANDO_EMISSAO', 'PROGRAMADO', 'AGUARDANDO_RECEITA_SAUDE', 'FALHA'] } },
    select: { financialEntryId: true, kind: true, status: true, payerName: true, amount: true, paymentDate: true, description: true },
    orderBy: { paymentDate: 'asc' }, take: 2000,
  })
  const since = new Date(now.getTime() - 180 * DAY)
  const paid = await prisma.financialEntry.findMany({
    where: { clinicId: c.id, tenantId: c.tenantId, type: 'INCOME', status: 'PAID', origin: { not: 'REPASSE_INTERNO' }, paidAt: { gte: since } },
    select: { id: true, issuerEntity: true, personName: true, amount: true, paidAt: true, description: true }, take: 3000,
  })
  const withDoc = new Set((await prisma.fiscalDocument.findMany({ where: { clinicId: c.id, financialEntryId: { in: paid.map((p) => p.id) } }, select: { financialEntryId: true } })).map((d) => d.financialEntryId))
  const noDoc = paid.filter((p) => !withDoc.has(p.id))
  const ids = docs.map((d) => d.financialEntryId).filter(Boolean) as string[]
  const entOf = new Map((await prisma.financialEntry.findMany({ where: { id: { in: ids } }, select: { id: true, issuerEntity: true } })).map((e) => [e.id, e.issuerEntity]))
  const day = (d: Date | null) => (d ? dmy(d.toISOString().slice(0, 10)) : 'sem data')
  const nfse = docs.filter((d) => d.kind === 'NFSE')
  const recibos = docs.filter((d) => d.kind !== 'NFSE')
  const group = <T,>(list: T[], ent: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of list) m.set(ent(x), [...(m.get(ent(x)) || []), x]); return m }
  const lines = [`Pendências fiscais — ${c.name} — ${dmy(brtDay(now))}`, '']
  const section = (title: string, list: typeof docs) => {
    lines.push(`${title}: ${list.length} documento(s), ${brl(list.reduce((a, d) => a + Number(d.amount), 0))}`)
    for (const [code, items] of group(list, (d) => (d.financialEntryId && entOf.get(d.financialEntryId)) || 'INSTITUTO_RAVEL')) {
      lines.push(`  ${entityLabel(code)} — ${items.length} (${brl(items.reduce((a, d) => a + Number(d.amount), 0))})`)
      for (const d of items.slice(0, 25)) lines.push(`   • ${d.payerName} — ${brl(Number(d.amount))} — pago em ${day(d.paymentDate)}${d.status === 'FALHA' ? ' — FALHOU' : ''}`)
      if (items.length > 25) lines.push(`   … e mais ${items.length - 25}.`)
    }
    lines.push('')
  }
  section('NOTAS FISCAIS (NFS-e) NÃO EMITIDAS', nfse)
  section('RECIBOS / RECEITA SAÚDE NÃO LANÇADOS', recibos)
  lines.push(`RECEBIMENTOS PAGOS SEM NOTA NEM RECIBO GERADO (últimos 180 dias): ${noDoc.length}, ${brl(noDoc.reduce((a, p) => a + Number(p.amount), 0))}`)
  for (const [code, items] of group(noDoc, (p) => p.issuerEntity || 'INSTITUTO_RAVEL')) {
    lines.push(`  ${entityLabel(code)} — ${items.length} (${brl(items.reduce((a, p) => a + Number(p.amount), 0))})`)
    for (const p of items.slice(0, 25)) lines.push(`   • ${p.personName} — ${brl(Number(p.amount))} — pago em ${day(p.paidAt)} — ${p.description}`)
    if (items.length > 25) lines.push(`   … e mais ${items.length - 25}.`)
  }
  lines.push('', 'Resolva em: https://app.dentalpos.com.br/comprovantes-fiscais')
  const rule = await prisma.fiscalRule.findUnique({ where: { clinicId: c.id }, select: { noticeEmails: true, adminEmail: true, accountantEmail: true } }).catch(() => null)
  const extra = [...String(rule?.noticeEmails || '').split(','), rule?.adminEmail || '', rule?.accountantEmail || ''].map((e) => e.trim().toLowerCase())
  const to = [...new Set([...(await ownerEmails(c.id, c.tenantId, s)), ...extra].filter((e) => EMAIL_RE.test(e)))].slice(0, 12)
  let sent = 0
  const total = nfse.length + recibos.length + noDoc.length
  for (const address of to) if (await sendMail(address, `Pendências fiscais: ${nfse.length} nota(s), ${recibos.length} recibo(s), ${noDoc.length} sem documento`, lines.join('\n'))) sent += 1
  if (!opts.force && (sent || !to.length)) await saveSettings(c.id, c.tenantId, { ...(await loadSettings(c.id)), lastFiscal: brtDay(now) })
  return { skipped: false, sent, total }
}

// Chamado de hora em hora pela rotina agendada (cada tarefa só roda uma vez por dia/semana).
export async function processFollowUps(now = new Date()) {
  if (running) return
  running = true
  try {
    for (const c of await paidClinics()) {
      await sendWeeklyList(c, { now }).catch((e) => console.error('Lista semanal:', e))
      await sendDailyDebtors(c, { now }).catch((e) => console.error('Resumo de devedores:', e))
      await sendFinanceEvery3Days(c, { now }).catch((e) => console.error('Inadimplentes e pagadores:', e))
      await sendDailyPayables(c, { now }).catch((e) => console.error('Contas a pagar:', e))
      await sendFiscalPending(c, { now }).catch((e) => console.error('Pendências fiscais:', e))
      await sendDailyLab(c, { now }).catch((e) => console.error('Laboratório:', e))
      await processOffsmart(c, now).catch((e) => console.error('Offsmart:', e))
      await sendDailyJourney(c, { now }).catch((e) => console.error('Jornada dos pacientes:', e))
      await sendDebtorNotices(c, { now }).catch((e) => console.error('Aviso a devedores:', e))
      await sendManagerDigest(c.id, c.tenantId, now).catch((e) => console.error('Resumo de pendências ao gestor:', e))
      await notifyPartners(c, now).catch((e) => console.error('Aviso a parceiros de estoque:', e))
      await sendCashClose(c, { now }).catch((e) => console.error('Fechamento de caixa:', e))
      await sendMissingPunchAlerts(c, { now }).catch((e) => console.error('Aviso de ponto:', e))
      // Novos envios (22/12/2026), isolados: não alteram nenhum dos relatórios acima.
      await sendDailyRoutine(c, { now }).catch((e) => console.error('Rotina diária:', e))
      await sendGrowthDigest(c, { now }).catch((e) => console.error('Crescimento:', e))
      await processBudgetFollowUps(c, now).catch((e) => console.error('Régua de orçamentos:', e))
    }
    // Série de retorno (22/12/2026): contas com a oferta exclusiva; isolada dos relatórios acima.
    await processWinback(now).catch((e) => console.error('Série de retorno:', e))
    await processMarket(now).catch((e) => console.error('Mercado:', e))
    await processNatalLeads(now).catch((e) => console.error('Presente de Natal:', e))
    await processOrcamentoAviso(now).catch((e) => console.error('Aviso do orçamento:', e))
    await processEmailsMensais(now).catch((e) => console.error('E-mails mensais:', e))
    await processFeatureTrials(now).catch((e) => console.error('Rodízio de funções:', e))
    await processStartOffer().catch((e) => console.error('Oferta Start:', e))
  } finally { running = false }
}
