// Antirrobô (playbook WMundi, item 13): conta nova não vira cliente nem cobrança no Asaas antes de confirmar o e-mail.
// Sem tabela nova: a pendência é a flag EMAIL_CONFIRM. Contas antigas não têm a flag e não são afetadas.
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma'
import { dispatchRevah } from './revahProviderService'

const KEY = 'EMAIL_CONFIRM'
// segredo próprio: este link não vale como login nem como bilhete de entrada
const secret = () => {
  const s = process.env.JWT_SECRET
  if (!s) throw new Error('JWT_SECRET não configurado')
  return `${s}:email-confirm`
}
const publicApi = () => String(process.env.PUBLIC_API_URL || 'https://api.dentalpos.com.br').replace(/\/$/, '')

export const EMAIL_PENDING_MESSAGE = 'Antes de cadastrar pagamento, confirme seu e-mail: abra o link que enviamos para ele (veja também o spam).'
export const confirmToken = (clinicId: string) => jwt.sign({ c: clinicId }, secret(), { expiresIn: '7d' })
export function readConfirmToken(token: unknown) {
  try { return (jwt.verify(String(token || ''), secret()) as { c?: string }).c || null } catch { return null }
}

async function send(clinicId: string, email: string) {
  const apiKey = process.env.RESEND_API_KEY || ''
  if (!apiKey) throw new Error('RESEND_API_KEY não configurada')
  await dispatchRevah('EMAIL', email, [
    'Olá,', '',
    'Para confirmar este e-mail e poder cadastrar o pagamento quando quiser, abra o link:',
    `${publicApi()}/api/auth/confirm-email?t=${confirmToken(clinicId)}`, '',
    'O link vale por 7 dias. Se você não criou uma conta, ignore esta mensagem.',
  ].join('\n'), { apiKey, from: 'CompletoDonto <contato@dentalpos.com.br>', subject: 'Confirme seu e-mail — CompletoDonto' })
}

export async function startEmailConfirmation(clinicId: string, tenantId: string, email: string) {
  const metadata = { email, sentAt: new Date().toISOString() }
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: KEY } }, update: {},
    create: { clinicId, tenantId, key: KEY, enabled: true, rolloutStage: 'GA', metadata: metadata as never },
  })
  await send(clinicId, email).catch((e) => console.error('E-mail de confirmação:', e instanceof Error ? e.message : e))
}

// true = ainda não confirmou. Ao barrar, reenvia o link (no máximo 1 a cada 5 minutos).
export async function emailPending(clinicId: string) {
  const flag = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: KEY } } })
  if (!flag?.enabled) return false
  const meta = (flag.metadata || {}) as { email?: string; sentAt?: string }
  if (meta.email && Date.now() - Date.parse(meta.sentAt || '0') > 5 * 60_000) {
    await send(clinicId, meta.email).catch(() => undefined)
    await prisma.tenantFeatureFlag.update({ where: { id: flag.id }, data: { metadata: { ...meta, sentAt: new Date().toISOString() } as never } })
  }
  return true
}

export async function markEmailConfirmed(clinicId: string) {
  await prisma.tenantFeatureFlag.updateMany({ where: { clinicId, key: KEY }, data: { enabled: false } })
}
