import { prisma } from '../lib/prisma'
import { paidClinics } from './followUpService'
import { sendOne } from './absenceRecallService'
import type { RevahChannel } from './revahProviderService'

// Campanhas automáticas (28/12/2026, pedido do Robson; fase 3): rodam sozinhas no cron diário, a partir das 9h de Brasília,
// para a BASE (pacientes sem consulta marcada, opcionalmente que nunca fizeram o procedimento) e para LEADS NOVOS (cadastrados
// nos últimos 90 dias que nunca agendaram). Sem tabela: configuração na flag AUTO_CAMPAIGNS; o controle de repetição usa as
// próprias mensagens enviadas (RevahMessage com a marca [CAMP:<id>]). Vem desligada; a clínica liga cada campanha.
export const FLAG = 'AUTO_CAMPAIGNS'
const DAY = 86400000
export type Campaign = {
  id: string; name: string; enabled: boolean; audience: 'BASE' | 'LEADS'; procedure: string; subject: string; message: string
  channels: RevahChannel[]; cooldownDays: number; minDaysSinceVisit: number; dailyLimit: number
}

const FOOT = '\n\nSe não quiser receber este tipo de contato, é só responder SAIR.'
export const DEFAULTS: Campaign[] = [
  { id: 'leads-primeira-consulta', name: 'Leads novos: primeira consulta', enabled: false, audience: 'LEADS', procedure: '',
    subject: 'Vamos agendar a sua consulta?', channels: ['EMAIL'], cooldownDays: 30, minDaysSinceVisit: 0, dailyLimit: 10,
    message: 'Olá, {nome}! Aqui é da {clinica}. Você se cadastrou e ainda não marcou a sua consulta de avaliação. Escolha o melhor horário: {link}\n\nA consulta é só a avaliação; se houver procedimento, combinamos com você depois.' },
  { id: 'base-clareamento', name: 'Base: clareamento', enabled: false, audience: 'BASE', procedure: 'clareamento',
    subject: 'Sorriso mais claro: que tal avaliar o clareamento?', channels: ['EMAIL'], cooldownDays: 90, minDaysSinceVisit: 90, dailyLimit: 10,
    message: 'Olá, {nome}! Aqui é da {clinica}. Estamos avaliando pacientes para clareamento dental. Se tiver interesse, agende uma consulta de avaliação: {link}' },
]

const brtDay = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10)
const brtHour = (d: Date) => (d.getUTCHours() + 21) % 24
const base = () => (String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br').replace(/\/$/, '')
export const marker = (id: string) => `[CAMP:${id}]`

const clean = (c: Partial<Campaign>, fallback: Campaign): Campaign => ({
  id: String(c.id || fallback.id).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || fallback.id,
  name: String(c.name ?? fallback.name).slice(0, 80),
  enabled: c.enabled === true,
  audience: c.audience === 'LEADS' ? 'LEADS' : c.audience === 'BASE' ? 'BASE' : fallback.audience,
  procedure: String(c.procedure ?? fallback.procedure).slice(0, 60),
  subject: String(c.subject ?? fallback.subject).slice(0, 120),
  message: String(c.message ?? fallback.message).slice(0, 1500),
  channels: (Array.isArray(c.channels) ? c.channels : fallback.channels).filter((x): x is RevahChannel => x === 'EMAIL' || x === 'WHATSAPP'),
  cooldownDays: Math.min(365, Math.max(7, Math.round(Number(c.cooldownDays ?? fallback.cooldownDays) || 30))),
  minDaysSinceVisit: Math.min(1095, Math.max(0, Math.round(Number(c.minDaysSinceVisit ?? fallback.minDaysSinceVisit) || 0))),
  dailyLimit: Math.min(200, Math.max(1, Math.round(Number(c.dailyLimit ?? fallback.dailyLimit) || 10))),
})

export async function loadCampaigns(clinicId: string): Promise<Campaign[]> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: FLAG } } }).catch(() => null)
  const saved = ((row?.metadata as { campaigns?: Partial<Campaign>[] } | null)?.campaigns || [])
  if (!saved.length) return DEFAULTS
  return saved.map((c, i) => clean(c, DEFAULTS[i] || DEFAULTS[0]))
}

export async function saveCampaigns(clinicId: string, tenantId: string, list: Partial<Campaign>[]) {
  const campaigns = list.slice(0, 12).map((c, i) => clean(c, DEFAULTS[i] || DEFAULTS[0]))
  const ids = new Set<string>()
  for (const c of campaigns) { while (ids.has(c.id)) c.id = `${c.id}-${ids.size}`; ids.add(c.id) }
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: FLAG } },
    update: { enabled: true, metadata: { campaigns } as never },
    create: { clinicId, tenantId, key: FLAG, enabled: true, rolloutStage: 'GA', metadata: { campaigns } as never },
  })
  return campaigns
}

type Cand = { id: string; fullName: string; email: string | null; phone: string }
export async function audience(clinicId: string, tenantId: string, c: Campaign, now = new Date()): Promise<Cand[]> {
  const kw = `%${c.procedure.trim().toLowerCase()}%`
  const hasKw = c.procedure.trim().length > 0
  if (c.audience === 'LEADS') {
    return prisma.$queryRaw<Cand[]>`
      SELECT p."id", p."fullName", p."email", p."phone" FROM "Patient" p
      WHERE p."clinicId" = ${clinicId} AND p."tenantId" = ${tenantId} AND p."isActive" = true AND COALESCE(p."status", 'Ativo') <> 'Inativo'
        AND p."createdAt" <= ${new Date(now.getTime() - DAY)} AND p."createdAt" >= ${new Date(now.getTime() - 90 * DAY)}
        AND NOT EXISTS (SELECT 1 FROM "Appointment" a WHERE a."patientId" = p."id" AND a."status" <> 'CANCELLED')
      ORDER BY p."createdAt" ASC LIMIT 500`
  }
  const cutoff = new Date(now.getTime() - c.minDaysSinceVisit * DAY)
  return prisma.$queryRaw<Cand[]>`
    SELECT p."id", p."fullName", p."email", p."phone" FROM "Patient" p
    WHERE p."clinicId" = ${clinicId} AND p."tenantId" = ${tenantId} AND p."isActive" = true AND COALESCE(p."status", 'Ativo') <> 'Inativo'
      AND EXISTS (SELECT 1 FROM "Appointment" a WHERE a."patientId" = p."id" AND a."status" = 'COMPLETED')
      AND NOT EXISTS (SELECT 1 FROM "Appointment" a WHERE a."patientId" = p."id" AND a."status" = 'COMPLETED' AND a."scheduledAt" > ${cutoff})
      AND NOT EXISTS (SELECT 1 FROM "Appointment" f WHERE f."patientId" = p."id" AND f."scheduledAt" > ${now} AND f."status" NOT IN ('CANCELLED', 'NO_SHOW'))
      AND (${!hasKw} OR NOT EXISTS (SELECT 1 FROM "Appointment" d WHERE d."patientId" = p."id" AND d."status" = 'COMPLETED' AND LOWER(d."procedure") LIKE ${kw}))
    ORDER BY p."fullName" ASC LIMIT 500`
}

export const render = (tpl: string, vars: { nome: string; clinica: string; link: string }) =>
  tpl.replace(/\{nome\}/g, vars.nome).replace(/\{clinica\}/g, vars.clinica).replace(/\{link\}/g, vars.link)

export async function runCampaign(clinicId: string, tenantId: string, c: Campaign, opts: { dryRun?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const clinic = await prisma.clinic.findFirst({ where: { id: clinicId }, select: { name: true, displayName: true } })
  const clinicName = clinic?.displayName || clinic?.name || 'clínica'
  const link = `${base()}/consulta?clinicId=${encodeURIComponent(clinicId)}`
  const mk = marker(c.id)
  const today = new Date(`${brtDay(now)}T00:00:00-03:00`)
  const sentToday = await prisma.revahMessage.count({ where: { clinicId, content: { startsWith: mk }, createdAt: { gte: today } } })
  let budget = Math.max(0, c.dailyLimit - sentToday)
  const recent = await prisma.revahMessage.findMany({ where: { clinicId, content: { startsWith: mk }, createdAt: { gte: new Date(now.getTime() - c.cooldownDays * DAY) }, status: 'SENT' }, select: { destination: true } })
  const already = new Set(recent.map((r) => r.destination.toLowerCase()))
  const opted = new Set((await prisma.emailOptOut.findMany({ where: { clinicId }, select: { email: true } })).map((o) => o.email.toLowerCase()))
  const out = { eligible: 0, sent: 0, failures: [] as string[] }
  for (const p of await audience(clinicId, tenantId, c, now)) {
    if (budget <= 0) break
    const targets: Array<{ channel: RevahChannel; to: string }> = []
    if (c.channels.includes('EMAIL') && p.email && !opted.has(p.email.toLowerCase())) targets.push({ channel: 'EMAIL', to: p.email })
    if (c.channels.includes('WHATSAPP') && p.phone) targets.push({ channel: 'WHATSAPP', to: p.phone })
    const fresh = targets.filter((t) => !already.has(t.to.toLowerCase()))
    if (!fresh.length) continue
    out.eligible += 1
    if (opts.dryRun) continue
    const text = `${mk} ${render(c.message, { nome: p.fullName.trim().split(/\s+/)[0] || 'paciente', clinica: clinicName, link })}${FOOT}`
    let any = false
    for (const t of fresh) {
      const r = await sendOne(clinicId, tenantId, t.channel, t.to, p.fullName, text, c.subject)
      if (r.ok) { any = true; already.add(t.to.toLowerCase()) } else if (out.failures.length < 5 && !out.failures.includes(r.reason)) out.failures.push(r.reason)
    }
    if (any) { out.sent += 1; budget -= 1 }
  }
  return out
}

let running = false
// Cron diário (a partir das 9h de Brasília). Cada clínica só roda as campanhas que ligou.
export async function processAutoCampaigns(now = new Date()) {
  if (running || brtHour(now) < 9) return { clinics: 0, sent: 0 }
  running = true
  let sent = 0, clinics = 0
  try {
    for (const clinic of await paidClinics()) {
      try {
        const list = (await loadCampaigns(clinic.id)).filter((c) => c.enabled)
        if (!list.length) continue
        clinics += 1
        for (const c of list) sent += (await runCampaign(clinic.id, clinic.tenantId, c, { now })).sent
      } catch (e) { console.error('Campanhas automáticas:', e instanceof Error ? e.message : e) }
    }
  } finally { running = false }
  return { clinics, sent }
}
