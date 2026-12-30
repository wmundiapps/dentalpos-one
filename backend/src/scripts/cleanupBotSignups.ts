// Limpeza de contas criadas por robô (item 13 do playbook, versão DentalPos).
// Uso (só mostra, não altera):  npx tsx src/scripts/cleanupBotSignups.ts --ip=203.0.113.10
// Para aplicar:                 npx tsx src/scripts/cleanupBotSignups.ts --ip=203.0.113.10 --apply
// Opcional: --since=2026-12-01 (padrão: últimos 7 dias).
//
// O que faz em cada clínica criada pelo IP (ação de auditoria signup.register):
//  - cancela a assinatura e apaga o cliente no Asaas (se existirem);
//  - marca a assinatura como CANCELADA, desativa a clínica e os usuários (nada é apagado: a auditoria com o IP fica como prova).
// Clínicas com assinatura PAGA (cyclesPaid > 0) ficam de fora por segurança.
import { prisma } from '../lib/prisma'
import { call } from '../services/platformBillingService'

function arg(name: string) {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : ''
}

async function main() {
  const ip = arg('ip')
  const apply = process.argv.includes('--apply')
  if (!ip) {
    console.error('Informe o IP: --ip=1.2.3.4')
    process.exit(1)
  }
  const since = arg('since') ? new Date(arg('since')) : new Date(Date.now() - 7 * 24 * 60 * 60_000)

  const logs = await prisma.auditLog.findMany({
    where: { module: 'signup', action: 'signup.register', ipAddress: ip, createdAt: { gte: since } },
    select: { clinicId: true },
  })
  const clinicIds = [...new Set(logs.map(l => l.clinicId))]
  console.log(`${clinicIds.length} clínica(s) criadas pelo IP ${ip} desde ${since.toISOString()}.${apply ? '' : ' (simulação: nada será alterado)'}`)

  let done = 0
  for (const clinicId of clinicIds) {
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true, name: true, isActive: true } })
    const sub = await prisma.platformSubscription.findUnique({ where: { clinicId } })
    const admin = await prisma.user.findFirst({ where: { clinicId }, orderBy: { createdAt: 'asc' }, select: { email: true } })
    const paid = (sub?.cyclesPaid ?? 0) > 0
    console.log(`- ${clinic?.name ?? clinicId} | ${admin?.email ?? '?'} | assinatura: ${sub?.status ?? 'nenhuma'}${paid ? ' | PAGA: ignorada' : ''}`)
    if (!apply || paid || !clinic) continue

    try {
      if (sub?.asaasSubscriptionId) {
        await call(`/subscriptions/${sub.asaasSubscriptionId}`, { method: 'DELETE' }).catch(err => {
          if (!/404|not found|não encontrad|nao encontrad/i.test((err as Error).message)) throw err
        })
      }
      if (sub?.asaasCustomerId) {
        await call(`/customers/${sub.asaasCustomerId}`, { method: 'DELETE' }).catch(err => {
          if (!/404|not found|não encontrad|nao encontrad/i.test((err as Error).message)) throw err
        })
      }
      await prisma.$transaction([
        ...(sub ? [prisma.platformSubscription.update({ where: { id: sub.id }, data: { status: 'CANCELADA', canceledAt: new Date(), asaasSubscriptionId: null, asaasCustomerId: null, lastEvent: 'REMOVIDA_ROBO', updatedAt: new Date() } })] : []),
        prisma.clinic.update({ where: { id: clinicId }, data: { isActive: false } }),
        prisma.user.updateMany({ where: { clinicId }, data: { isActive: false } }),
        prisma.auditLog.create({ data: { clinicId, tenantId: clinic.tenantId, module: 'signup', action: 'signup.removed_bot', entityType: 'clinic', entityId: clinicId, summary: `Conta removida: cadastro automatizado (IP ${ip})`, ipAddress: ip } }),
      ])
      done++
    } catch (err) {
      console.error(`  falhou em ${clinicId}:`, err instanceof Error ? err.message : err)
    }
  }
  console.log(apply ? `${done} clínica(s) limpas.` : 'Nada alterado. Rode de novo com --apply para limpar.')
}

main().catch(err => { console.error(err); process.exit(1) }).finally(() => prisma.$disconnect())
