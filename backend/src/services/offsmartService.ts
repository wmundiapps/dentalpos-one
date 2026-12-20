import { randomBytes, randomUUID } from 'crypto'
import { prisma } from '../lib/prisma'
import { sendMail, unscheduledPatients, brtDay, type Clinic } from './followUpService'

// Offsmart: clube de descontos do CompletoDonto. Cupom de até R$ 100,00, válido por 6 meses.
export const OFFSMART_KEY = 'OFFSMART'
export const MAX_AMOUNT = 100
export const VALID_MONTHS = 6
export const RAVEL_CLINIC_ID = 'cmu2rt54z0001nta95jn2544c'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DAY = 86400000

export type OffsmartSettings = { enabled: boolean; amount: number; autoEmail: boolean; lastAuto: string | null; optOut: string[] }

const defaultOn = (clinicId: string) => String(process.env.OFFSMART_DEFAULT_ON_CLINIC_IDS ?? RAVEL_CLINIC_ID).split(',').map(s => s.trim()).includes(clinicId)
export const clampAmount = (v: unknown) => Math.min(MAX_AMOUNT, Math.max(1, Math.round((Number(v) || 50) * 100) / 100))

export async function loadSettings(clinicId: string): Promise<OffsmartSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: OFFSMART_KEY } } })
  const m = (row?.metadata || {}) as Partial<OffsmartSettings>
  return {
    enabled: row ? row.enabled : defaultOn(clinicId),
    amount: clampAmount(m.amount ?? 50),
    autoEmail: m.autoEmail !== false,
    lastAuto: m.lastAuto || null,
    optOut: Array.isArray(m.optOut) ? m.optOut.map(String) : [],
  }
}

export async function saveSettings(clinicId: string, tenantId: string, s: OffsmartSettings) {
  const { enabled, ...meta } = s
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: OFFSMART_KEY } },
    update: { enabled, metadata: meta as never },
    create: { clinicId, tenantId, key: OFFSMART_KEY, enabled, rolloutStage: 'GA', metadata: meta as never },
  })
}

const newCode = () => `OFF-${randomBytes(4).toString('hex').toUpperCase().slice(0, 6)}`
const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x }
export const dmy = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
const money = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const firstName = (n: string) => (n.trim().split(/\s+/)[0] || '').replace(/^./, c => c.toUpperCase()).toLowerCase().replace(/^./, c => c.toUpperCase())

export function whatsappPhone(phone: string | null) {
  const d = String(phone || '').replace(/\D/g, '')
  if (d.length === 10 || d.length === 11) return `55${d}`
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  return ''
}

export function whatsappText(clinicName: string, patientName: string, v: { code: string; amount: number; expiresAt: Date }) {
  return `Olá, ${firstName(patientName)}! Aqui é da ${clinicName}. Muito obrigado pela confiança e pela convivência! 🎄 Desejamos um Feliz Natal e um próspero Ano Novo!\n\nComo agradecimento, você ganhou ${money(v.amount)} de desconto em NOVOS procedimentos na clínica (Offsmart, código ${v.code}, válido até ${dmy(v.expiresAt)}). É só apresentar o código na recepção.\n\nPara não receber mais mensagens como esta, responda SAIR.`
}

function emailContent(clinicName: string, patientName: string, v: { code: string; amount: number; expiresAt: Date }, reason: string) {
  const intro = reason === 'TRATAMENTO_FINALIZADO' ? 'Parabéns por concluir o seu tratamento conosco! Foi um prazer cuidar do seu sorriso.' : reason === 'SEM_VOLTAR_6M' ? 'Sentimos a sua falta por aqui! Esperamos que você esteja bem.' : 'Muito obrigado pela confiança e pela convivência! Desejamos um Feliz Natal e um próspero Ano Novo!'
  return {
    subject: `Um presente da ${clinicName}: ${money(v.amount)} de desconto`,
    body: `Olá, ${firstName(patientName)}!\n\n${intro}\n\nComo agradecimento, você ganhou ${money(v.amount)} de desconto em NOVOS procedimentos na ${clinicName}.\n\nSeu código Offsmart: ${v.code}\nVálido até ${dmy(v.expiresAt)}. Basta apresentá-lo na recepção.\n\nOffsmart, o clube de descontos do CompletoDonto.\n\nPara não receber mais mensagens como esta, responda este e-mail com SAIR.`,
  }
}

// Cria o cupom, a menos que o paciente já tenha um cupom ativo e dentro da validade.
export async function issueVoucher(clinicId: string, tenantId: string, patientId: string, amount: number, reason: string) {
  const now = new Date()
  const existing = await prisma.offsmartVoucher.findFirst({ where: { clinicId, patientId, status: 'ACTIVE', expiresAt: { gt: now } } })
  if (existing) return { voucher: existing, created: false }
  for (let i = 0; i < 5; i++) {
    try {
      const voucher = await prisma.offsmartVoucher.create({ data: { id: randomUUID(), clinicId, tenantId, patientId, code: newCode(), amount: clampAmount(amount), reason, expiresAt: addMonths(now, VALID_MONTHS) } })
      return { voucher, created: true }
    } catch (e) { if (i === 4) throw e }
  }
  throw new Error('Não foi possível gerar o código do cupom.')
}

export async function emailVoucher(c: { id: string; name: string }, patient: { fullName: string; email: string | null }, voucher: { id: string; code: string; amount: unknown; expiresAt: Date; reason: string }) {
  const to = String(patient.email || '').trim().toLowerCase()
  if (!EMAIL_RE.test(to) || to.endsWith('.invalid')) return false
  const { subject, body } = emailContent(c.name, patient.fullName, { code: voucher.code, amount: Number(voucher.amount), expiresAt: voucher.expiresAt }, voucher.reason)
  const ok = await sendMail(to, subject, body)
  if (ok) await prisma.offsmartVoucher.update({ where: { id: voucher.id }, data: { emailedAt: new Date(), emailTo: to } })
  return ok
}

// Envio único (Natal): cupom para todos os pacientes ativos; e-mail para quem tem e-mail; os demais seguem pela lista de WhatsApp.
export async function sendBlast(c: Clinic, reason = 'NATAL_2026') {
  const s = await loadSettings(c.id)
  if (!s.enabled) throw new Error('O Offsmart está desligado nesta clínica.')
  const patients = await prisma.patient.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, isActive: true, NOT: { status: 'Inativo' } }, select: { id: true, fullName: true, email: true } })
  const optOut = new Set(s.optOut)
  let created = 0, emailed = 0, failed = 0
  for (const p of patients) {
    if (optOut.has(p.id)) continue
    const { voucher, created: isNew } = await issueVoucher(c.id, c.tenantId, p.id, s.amount, reason)
    if (isNew) created++
    if (!voucher.emailedAt && p.email) {
      const ok = await emailVoucher(c, p, voucher).catch(() => false)
      if (ok) emailed++; else if (EMAIL_RE.test(String(p.email))) failed++
    }
  }
  return { patients: patients.length, created, emailed, failed }
}

// Rotina automática: pacientes que concluíram o tratamento ou estão há mais de 6 meses sem voltar (só quem tem e-mail), 1x por dia.
export async function processOffsmart(c: Clinic, now = new Date()) {
  const s = await loadSettings(c.id)
  if (!s.enabled || !s.autoEmail) return
  const today = brtDay(now)
  if (s.lastAuto === today || new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return
  const optOut = new Set(s.optOut)
  const recent = new Set((await prisma.offsmartVoucher.findMany({ where: { clinicId: c.id, issuedAt: { gt: new Date(now.getTime() - 180 * DAY) } }, select: { patientId: true } })).map(v => v.patientId))
  const away = (await unscheduledPatients(c.id, c.tenantId, { now, minDays: 180, maxMonths: 36 })).filter(p => p.email)
  const finished = await prisma.$queryRaw<Array<{ id: string; fullName: string; email: string | null }>>`
    SELECT p."id", p."fullName", p."email" FROM "Patient" p
    WHERE p."clinicId" = ${c.id} AND p."tenantId" = ${c.tenantId} AND p."isActive" = true AND p."email" IS NOT NULL
      AND EXISTS (SELECT 1 FROM "TreatmentItem" t WHERE t."patientId" = p."id" AND t."status" = 'COMPLETED' AND t."completedAt" >= ${new Date(now.getTime() - 30 * DAY)})
      AND NOT EXISTS (SELECT 1 FROM "TreatmentItem" t WHERE t."patientId" = p."id" AND t."status" = 'PLANNED')
    LIMIT 100`
  const queue: Array<{ id: string; fullName: string; email: string | null; reason: string }> = [...finished.map(p => ({ ...p, reason: 'TRATAMENTO_FINALIZADO' })), ...away.map(p => ({ id: p.id, fullName: p.name, email: p.email, reason: 'SEM_VOLTAR_6M' }))]
  let sent = 0
  for (const p of queue) {
    if (sent >= 50) break
    if (recent.has(p.id) || optOut.has(p.id)) continue
    recent.add(p.id)
    const { voucher } = await issueVoucher(c.id, c.tenantId, p.id, s.amount, p.reason)
    if (await emailVoucher(c, p, voucher).catch(() => false)) sent++
  }
  await saveSettings(c.id, c.tenantId, { ...s, lastAuto: today })
}
