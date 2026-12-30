import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma'

// Confirmação do e-mail (item 13 do playbook): nada vai ao meio de pagamento (Asaas) antes dela. Sem tabela: flag EMAIL_CONFIRMED por clínica.
const CONFIRM_KEY = 'EMAIL_CONFIRMED'
const secret = () => String(process.env.JWT_SECRET || '')
const apiBase = () => (String(process.env.PUBLIC_API_URL || '').trim() || 'https://api.completodonto.com.br').replace(/\/$/, '')

export async function isEmailConfirmed(clinicId: string) {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: CONFIRM_KEY } }, select: { enabled: true } }).catch(() => null)
  return row?.enabled === true
}

export function confirmLink(clinicId: string, email: string) {
  const t = jwt.sign({ k: 'emc', c: clinicId, e: email.toLowerCase() }, secret(), { expiresIn: '30d' })
  return `${apiBase()}/api/billing/confirm-email?t=${encodeURIComponent(t)}`
}

// Confere o link e marca a clínica como confirmada (só vale se o e-mail ainda é o mesmo da clínica).
export async function confirmEmail(token: string): Promise<boolean> {
  try {
    const p = jwt.verify(String(token || ''), secret()) as { k?: string; c?: string; e?: string }
    if (p.k !== 'emc' || !p.c || !p.e) return false
    const clinic = await prisma.clinic.findUnique({ where: { id: p.c }, select: { id: true, tenantId: true, email: true } })
    if (!clinic || String(clinic.email || '').toLowerCase() !== p.e) return false
    await prisma.tenantFeatureFlag.upsert({
      where: { clinicId_key: { clinicId: clinic.id, key: CONFIRM_KEY } },
      update: { enabled: true, metadata: { at: new Date().toISOString() } as never },
      create: { clinicId: clinic.id, tenantId: clinic.tenantId, key: CONFIRM_KEY, enabled: true, rolloutStage: 'GA', metadata: { at: new Date().toISOString() } as never },
    })
    return true
  } catch { return false }
}
