import { prisma } from '../lib/prisma'
import { call } from './platformBillingService'
import { writeAudit } from './auditService'

// Limpeza das contas falsas (item 13 do playbook do ClubeFaz): conta bloqueada por fraude tem a assinatura
// cancelada, as cobranças não pagas removidas e o cliente apagado no Asaas. A clínica NÃO é apagada do banco:
// a auditoria com o IP fica como prova. Nunca mexe em quem já pagou alguma mensalidade (esse dinheiro e esse histórico ficam).

const notFound = (error: unknown) => /nao encontrad|não encontrad|not found|404/i.test(error instanceof Error ? error.message : '')

// Bloqueia uma clínica por fraude: ninguém entra, a assinatura vira BLOQUEADA e a rotina abaixo limpa o Asaas.
export async function blockFraudClinic(clinicId: string, reason: string) {
  const sub = await prisma.platformSubscription.findUnique({ where: { clinicId } })
  if (sub && (sub.cyclesPaid > 0 || (Array.isArray(sub.paidPaymentIds) && sub.paidPaymentIds.length > 0))) {
    throw new Error('Esta clínica já pagou mensalidade: não bloqueie por aqui. Cancele pela assinatura.')
  }
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true } })
  if (!clinic) throw new Error('Clínica não encontrada.')
  await prisma.$transaction([
    prisma.clinic.update({ where: { id: clinicId }, data: { isActive: false } }),
    prisma.user.updateMany({ where: { clinicId }, data: { isActive: false } }),
    ...(sub ? [prisma.platformSubscription.update({ where: { id: sub.id }, data: { status: 'BLOQUEADA', lastEvent: `BLOQUEADA_FRAUDE: ${reason}`.slice(0, 200), canceledAt: new Date(), updatedAt: new Date() } })] : []),
  ])
  await writeAudit({ clinicId, tenantId: clinic.tenantId, module: 'subscription', action: 'trial.blocked_fraud', entityType: 'clinic', entityId: clinicId, summary: reason })
}

export async function runBlockedCleanup() {
  const subs = await prisma.platformSubscription.findMany({
    where: { status: 'BLOQUEADA', cyclesPaid: 0, OR: [{ asaasSubscriptionId: { not: null } }, { asaasCustomerId: { not: null } }] },
    take: 50,
  })
  let cleaned = 0
  for (const sub of subs) {
    if (Array.isArray(sub.paidPaymentIds) && sub.paidPaymentIds.length > 0) continue
    try {
      if (sub.asaasSubscriptionId) {
        await call(`/subscriptions/${sub.asaasSubscriptionId}`, { method: 'DELETE' }).catch(error => { if (!notFound(error)) throw error })
      }
      if (sub.asaasCustomerId) {
        for (const status of ['PENDING', 'OVERDUE']) {
          const list = await call(`/payments?customer=${encodeURIComponent(sub.asaasCustomerId)}&status=${status}&limit=100`)
          for (const p of (list?.data || []) as { id: string }[]) {
            await call(`/payments/${encodeURIComponent(p.id)}`, { method: 'DELETE' }).catch(error => { if (!notFound(error)) throw error })
          }
        }
        await call(`/customers/${sub.asaasCustomerId}`, { method: 'DELETE' }).catch(error => { if (!notFound(error)) throw error })
      }
      await prisma.platformSubscription.update({
        where: { id: sub.id },
        data: { asaasSubscriptionId: null, asaasCustomerId: null, cardTokenEnc: null, cardBrand: null, cardLast4: null, lastEvent: 'LIMPEZA_ANTIFRAUDE', updatedAt: new Date() },
      })
      cleaned += 1
    } catch (error) {
      // Tenta de novo na próxima rodada (de hora em hora).
      console.error('Limpeza antifraude da assinatura', sub.id, error instanceof Error ? error.message : 'erro')
    }
  }
  return cleaned
}
