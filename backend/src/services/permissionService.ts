import { prisma } from '../lib/prisma'

export const PERMISSIONS = [
  ['dashboard.view', 'dashboard', 'view'],
  ['agenda.view', 'agenda', 'view'], ['agenda.create', 'agenda', 'create'], ['agenda.edit', 'agenda', 'edit'], ['agenda.cancel', 'agenda', 'cancel'],
  ['patients.view', 'patients', 'view'], ['patients.create', 'patients', 'create'], ['patients.edit', 'patients', 'edit'],
  ['clinical.view', 'clinical', 'view'], ['clinical.edit', 'clinical', 'edit'],
  ['laboratory.view', 'laboratory', 'view'], ['laboratory.create', 'laboratory', 'create'], ['laboratory.edit', 'laboratory', 'edit'], ['laboratory.receive', 'laboratory', 'receive'],
  ['design.view', 'design', 'view'], ['design.edit', 'design', 'edit'],
  ['finance.view', 'finance', 'view'], ['finance.payables', 'finance', 'payables'], ['finance.create', 'finance', 'create'], ['finance.edit', 'finance', 'edit'], ['finance.approve', 'finance', 'approve'], ['finance.values', 'finance', 'values'],
  ['accounting.view', 'accounting', 'view'], ['accounting.edit', 'accounting', 'edit'], ['accounting.approve', 'accounting', 'approve'], ['accounting.portal', 'accounting', 'portal'],
  ['timeclock.view', 'timeclock', 'view'],
  ['hr.view', 'hr', 'view'], ['hr.create', 'hr', 'create'], ['hr.edit', 'hr', 'edit'], ['hr.sensitive', 'hr', 'sensitive'],
  ['sales.view', 'sales', 'view'], ['sales.edit', 'sales', 'edit'],
  ['marketing.view', 'marketing', 'view'], ['marketing.send', 'marketing', 'send'],
  ['documents.view', 'documents', 'view'], ['documents.edit', 'documents', 'edit'],
  ['settings.view', 'settings', 'view'], ['settings.edit', 'settings', 'edit'],
  ['users.view', 'users', 'view'], ['users.manage', 'users', 'manage'],
  ['audit.view', 'audit', 'view']
] as const

export async function seedPermissionCatalog() {
  for (const [code, module, action] of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: { module, action },
      create: { code, module, action }
    })
  }
}

export async function getUserPermissionCodes(userId: string) {
  const memberships = await prisma.userAccessProfile.findMany({
    where: { userId, profile: { isActive: true } },
    include: { profile: { include: { permissions: { include: { permission: true } } } } }
  })
  return [...new Set(memberships.flatMap(m => m.profile.permissions.map(p => p.permission.code)))]
}

// Contas a pagar (despesas) e folha: só o setor Financeiro (e o administrador/gestor). Os demais setores veem apenas o que é a receber.
export async function canSeePayables(user: { id: string; role: string }) {
  if (user.role === 'ADMIN') return true
  return (await getUserPermissionCodes(user.id)).includes('finance.payables')
}

export async function createDefaultProfiles(clinicId: string, tenantId: string) {
  await seedPermissionCatalog()
  const permissions = await prisma.permission.findMany()
  const byCode = new Map(permissions.map(p => [p.code, p.id]))

  const definitions: Record<string, string[]> = {
    ADMIN: permissions.map(p => p.code),
    GESTOR: permissions.map(p => p.code),
    RECEPCAO: ['dashboard.view','agenda.view','agenda.create','agenda.edit','agenda.cancel','patients.view','patients.create','patients.edit','clinical.view','laboratory.view','laboratory.create','laboratory.edit','laboratory.receive','finance.view','finance.values','marketing.view'], // vê só o a receber; a recepção também lança e confirma ordens de serviço do laboratório
    DENTISTA: ['dashboard.view','agenda.view','patients.view','clinical.view','clinical.edit','laboratory.view','laboratory.create','design.view','design.edit'],
    LABORATORIO: ['dashboard.view','laboratory.view','laboratory.create','laboratory.edit','laboratory.receive','design.view','design.edit'],
    FINANCEIRO: ['dashboard.view','patients.view','finance.view','finance.payables','finance.create','finance.edit','finance.approve','finance.values','accounting.view','accounting.edit','hr.view','hr.create','hr.edit','hr.sensitive'],
    PONTO: ['timeclock.view'],
    RH: ['dashboard.view','hr.view','hr.create','hr.edit','hr.sensitive','documents.view','documents.edit'],
    CONTADOR: ['dashboard.view','finance.view','finance.payables','finance.values','accounting.view','accounting.edit','accounting.approve','accounting.portal','documents.view'],
    ESTERILIZACAO: ['dashboard.view','agenda.view','patients.view'],
    AUXILIAR: ['dashboard.view','agenda.view','patients.view','clinical.view','laboratory.view'],
    ADMINISTRACAO: ['dashboard.view','agenda.view','patients.view','patients.create','patients.edit','finance.view','documents.view','documents.edit','settings.view','users.view'],
    MARKETING: ['dashboard.view','patients.view','marketing.view','marketing.send','documents.view'],
    VENDAS: ['dashboard.view','patients.view','sales.view','sales.edit','marketing.view'],
    MARKETPLACE: ['dashboard.view','sales.view','sales.edit'],
    COMPRAS: ['dashboard.view','sales.view','sales.edit'],
    EDUCACIONAL: ['dashboard.view','patients.view','documents.view','documents.edit'],
    JURIDICO: ['dashboard.view','patients.view','documents.view','documents.edit','accounting.view','audit.view']
  }

  for (const [code, codes] of Object.entries(definitions)) {
    // Perfil que já existe é preservado: o gestor pode ter personalizado as permissões na tela de Permissões.
    const existing = await prisma.accessProfile.findUnique({ where: { clinicId_code: { clinicId, code } }, include: { _count: { select: { permissions: true } } } })
    if (existing) {
      if (!existing.isActive) await prisma.accessProfile.update({ where: { id: existing.id }, data: { isActive: true } })
      if (existing._count.permissions > 0) continue
    }
    const profile = existing || await prisma.accessProfile.create({ data: { clinicId, tenantId, code, name: code, isSystem: true } })
    const data = codes.map(permissionCode => byCode.get(permissionCode)).filter(Boolean).map(permissionId => ({ profileId: profile.id, permissionId: permissionId! }))
    if (data.length) await prisma.accessProfilePermission.createMany({ data, skipDuplicates: true })
  }
}
