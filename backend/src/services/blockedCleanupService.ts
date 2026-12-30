import { prisma } from '../lib/prisma'
import { call } from './platformBillingService'
import { writeAudit } from './auditService'

// Limpeza de contas bloqueadas por abuso (item 13 do playbook do ClubeFaz).
// A conta marcada como bloqueada NÃO é apagada: fica desativada (a auditoria com o IP continua como prova),
// mas nada dela permanece no meio de pagamento: assinatura cancelada, cobranças em aberto removidas e cliente excluído no Asaas.
// Só vale para contas com a marca ACCOUNT_BLOCKED; clínica que apenas cancelou ou ficou inativa não entra aqui (dívida real nunca some).
export const BLOCKED_KEY = 'ACCOUNT_BLOCKED'

export async function blockClinic(clinicId: string, reason: string, actorId?: string, ip?: string) {
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true } })
  if (!clinic) throw new Error('Clínica não encontrada.')
  await prisma.clinic.update({ where: { id: clinicId }, data: { isActive: false } })
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: BLOCKED_KEY } }, update: { enabled: true, metadata: { reason } as never },
    create: { clinicId, tenantId: clinic.tenantId, key: BLOCKED_KEY, enabled: true, rolloutStage: 'GA', metadata: { reason } as never },
  })
  await writeAudit({ clinicId, tenantId: clinic.tenantId, actorId, module: 'CADASTRO', action: 'account.blocked', entityType: 'Clinic', entityId: clinicId, summary: `Conta bloqueada: ${reason}`, ipAddress: ip })
}

async function ignoreMissing(fn: () => Promise<unknown>) {
  try { await fn() } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (!/n[aã]o encontrad|not found|404|j[aá] (removid|exclu)/i.test(message)) throw error
  }
}

export async function runBlockedCleanup() {
  const flags = await prisma.tenantFeatureFlag.findMany({ where: { key: BLOCKED_KEY, enabled: true }, select: { clinicId: true, tenantId: true }, take: 100 })
  let cleaned = 0
  for (const flag of flags) {
    const sub = await prisma.platformSubscription.findUnique({ where: { clinicId: flag.clinicId } })
    if (!sub || (!sub.asaasCustomerId && !sub.asaasSubscriptionId && sub.status === 'CANCELADA')) continue
    try {
      if (sub.asaasSubscriptionId) await ignoreMissing(() => call(`/subscriptions/${sub.asaasSubscriptionId}`, { method: 'DELETE' }))
      if (sub.asaasCustomerId) {
        for (const status of ['PENDING', 'OVERDUE']) {
          const list = await call(`/payments?customer=${encodeURIComponent(sub.asaasCustomerId)}&status=${status}&limit=100`).catch(() => ({ data: [] }))
          for (const p of list?.data || []) await ignoreMissing(() => call(`/payments/${p.id}`, { method: 'DELETE' }))
        }
        await ignoreMissing(() => call(`/customers/${sub.asaasCustomerId}`, { method: 'DELETE' }))
      }
      await prisma.platformSubscription.update({ where: { id: sub.id }, data: { status: 'CANCELADA', asaasCustomerId: null, asaasSubscriptionId: null, canceledAt: sub.canceledAt || new Date(), lastEvent: 'LIMPEZA_CONTA_BLOQUEADA', updatedAt: new Date() } })
      await writeAudit({ clinicId: flag.clinicId, tenantId: flag.tenantId, module: 'CADASTRO', action: 'account.cleanup', entityType: 'PlatformSubscription', entityId: sub.id, summary: 'Conta bloqueada: assinatura cancelada e cliente removido do Asaas' })
      cleaned++
    } catch (error) {
      console.error('Limpeza de conta bloqueada:', flag.clinicId, error instanceof Error ? error.message : 'erro')
    }
  }
  return { cleaned }
}
