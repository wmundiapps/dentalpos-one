/**
 * Corrige o nome da instituição salvo no tenant compartilhado de demonstração (DEMO_TENANT, padrão
 * 'sua-instituicao'): um seed antigo (edu-demo-seed.ts -> marca()) gravou "UNINGÁ" ali, de quando a
 * demonstração era exclusiva da Uningá. Como esse mesmo tenant hoje é compartilhado por vários links
 * de demonstração (PROSPECT_USERS_JSON) para instituições diferentes, o nome salvo precisa voltar a
 * ser um placeholder genérico — "Uningá" não deve aparecer para nenhum outro contato. Idempotente.
 */
import { prisma } from '../src/lib/prisma'

async function main() {
  const tenantId = process.env.DEMO_TENANT || 'sua-instituicao'
  const atual = await prisma.eduInstitution.findUnique({ where: { tenantId } })
  if (!atual) { console.log(`[fix-institution-branding] ${tenantId}: sem registro de instituição; nada a fazer.`); return }
  if (atual.nome === 'Sua Instituição' && atual.sigla === 'SI') { console.log(`[fix-institution-branding] ${tenantId}: já está no placeholder genérico.`); return }
  await prisma.eduInstitution.update({
    where: { tenantId },
    data: { nome: 'Sua Instituição', nomeFantasia: 'Sua Instituição', sigla: 'SI' },
  })
  console.log(`[fix-institution-branding] ${tenantId}: nome da instituição revertido para o placeholder genérico (estava "${atual.nome}").`)
}
main().catch((e) => { console.error('[fix-institution-branding] falhou:', e?.message || e) }).finally(() => prisma.$disconnect())
