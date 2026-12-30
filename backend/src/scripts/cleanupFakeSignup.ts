// Limpeza de cadastros falsos (playbook item 13). Anonimiza, nunca apaga: a auditoria com o IP fica como prova.
// Uso (so mostra o que faria):   npx tsx src/scripts/cleanupFakeSignup.ts --ip 203.0.113.7 [--horas 72]
//      Para executar de verdade:  ... --apply
// Por conta: cancela a assinatura no Asaas, remove cobrancas nao pagas, apaga o cliente no Asaas,
// desativa os usuarios, anonimiza e-mail/telefone e marca a assinatura como FALHOU (libera o CPF/CNPJ para um cadastro de verdade).
import { prisma } from '../lib/prisma'
import { call } from '../services/platformBillingService'
import { writeAudit } from '../services/auditService'

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined }
const apply = process.argv.includes('--apply')

async function asaasCleanup(customerId: string | null, subscriptionId: string | null, log: string[]) {
  if (subscriptionId) { try { await call(`/subscriptions/${subscriptionId}`, { method: 'DELETE' }); log.push('assinatura Asaas cancelada') } catch (e) { log.push(`assinatura Asaas: ${(e as Error).message}`) } }
  if (customerId) {
    for (const status of ['PENDING', 'OVERDUE']) {
      try {
        const list = await call(`/payments?customer=${customerId}&status=${status}&limit=100`)
        for (const p of list?.data || []) { try { await call(`/payments/${p.id}`, { method: 'DELETE' }); log.push(`cobrança ${p.id} removida`) } catch (e) { log.push(`cobrança ${p.id}: ${(e as Error).message}`) } }
      } catch (e) { log.push(`lista ${status}: ${(e as Error).message}`) }
    }
    try { await call(`/customers/${customerId}`, { method: 'DELETE' }); log.push('cliente Asaas apagado') } catch (e) { log.push(`cliente Asaas: ${(e as Error).message}`) }
  }
}

async function main() {
  const ip = arg('ip')
  if (!ip) { console.error('Informe --ip <endereço>.'); process.exit(1) }
  const since = new Date(Date.now() - Number(arg('horas') || 72) * 3_600_000)
  const rows = await prisma.auditLog.findMany({ where: { module: 'signup', action: { in: ['TRIAL_STARTED', 'DEMO_STARTED'] }, ipAddress: ip, createdAt: { gte: since } }, select: { clinicId: true, createdAt: true } })
  const clinicIds = [...new Set(rows.map(r => r.clinicId))]
  console.log(`${clinicIds.length} conta(s) criada(s) pelo IP ${ip} desde ${since.toISOString()}. ${apply ? 'EXECUTANDO' : 'Simulação (use --apply para executar)'}.`)
  for (const clinicId of clinicIds) {
    const [clinic, sub] = await Promise.all([
      prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, name: true, email: true, tenantId: true } }),
      prisma.platformSubscription.findUnique({ where: { clinicId } }),
    ])
    if (!clinic) continue
    const paid = sub && ['ATIVA', 'ATRASADA'].includes(sub.status) && Number(sub.cyclesPaid) > 0
    console.log(`- ${clinic.name} <${clinic.email}> status=${sub?.status || '—'} ${paid ? '(JÁ PAGOU: pulando)' : ''}`)
    if (!apply || paid) continue
    const log: string[] = []
    await asaasCleanup(sub?.asaasCustomerId || null, sub?.asaasSubscriptionId || null, log)
    const users = await prisma.user.findMany({ where: { clinicId }, select: { id: true } })
    await prisma.$transaction([
      ...users.map(u => prisma.user.update({ where: { id: u.id }, data: { isActive: false, email: `removido-${u.id}@invalid.local`, phone: null } })),
      prisma.clinic.update({ where: { id: clinicId }, data: { email: `removido-${clinicId}@invalid.local`, phone: '' } }),
      ...(sub ? [prisma.platformSubscription.update({ where: { clinicId }, data: { status: 'FALHOU', lastEvent: 'LIMPEZA_ANTIROBO', asaasCustomerId: null, asaasSubscriptionId: null, canceledAt: new Date() } })] : []),
    ])
    await writeAudit({ clinicId, tenantId: clinic.tenantId, module: 'signup', action: 'CLEANUP', entityType: 'Clinic', entityId: clinicId, summary: 'Conta de cadastro falso anonimizada', metadata: { log }, ipAddress: ip })
    console.log(`  ok: ${log.join('; ') || 'sem ações no Asaas'}`)
  }
  await prisma.$disconnect()
}
main().catch(e => { console.error(e); process.exit(1) })
