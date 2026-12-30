import { prisma } from '../lib/prisma'
import { blockFraudClinic } from '../services/signupCleanupService'

// Uso (só lista):      npx tsx src/scripts/blockSignupBots.ts --ip 203.0.113.9
// Uso (bloqueia):      npx tsx src/scripts/blockSignupBots.ts --ip 203.0.113.9 --apply [--hours 72]
// Acha as clínicas criadas pelo cadastro (ação trial.signup) a partir de um IP, bloqueia e deixa a rotina
// horária (runBlockedCleanup) cancelar a assinatura e apagar o cliente no Asaas. Quem já pagou fica de fora.
async function main() {
  const args = process.argv.slice(2)
  const get = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
  const ip = get('--ip')
  if (!ip) { console.error('Informe --ip <endereço>.'); process.exit(1) }
  const hours = Number(get('--hours') || 168)
  const apply = args.includes('--apply')
  const since = new Date(Date.now() - hours * 3_600_000)
  const rows = await prisma.auditLog.findMany({ where: { action: 'trial.signup', ipAddress: ip, createdAt: { gte: since } }, select: { clinicId: true, createdAt: true }, orderBy: { createdAt: 'asc' } })
  console.log(`${rows.length} cadastro(s) do IP ${ip} nas últimas ${hours} h.`)
  for (const r of rows) {
    const clinic = await prisma.clinic.findUnique({ where: { id: r.clinicId }, select: { name: true, email: true, isActive: true } })
    console.log(`- ${r.createdAt.toISOString()} ${clinic?.name} <${clinic?.email}> ${clinic?.isActive ? 'ativa' : 'já bloqueada'}`)
    if (apply && clinic?.isActive) {
      try { await blockFraudClinic(r.clinicId, `cadastro automatizado do IP ${ip}`); console.log('  bloqueada.') } catch (e) { console.log('  pulada:', e instanceof Error ? e.message : e) }
    }
  }
  if (!apply) console.log('Nada foi alterado. Rode de novo com --apply para bloquear.')
  await prisma.$disconnect()
}
main().catch(e => { console.error(e); process.exit(1) })
