import { randomUUID } from 'crypto'
import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'

const keyOf = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

// Lista os procedimentos da clínica com valor padrão; ?top=1 devolve só os mais usados.
export async function list(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!
    const top = req.query.top ? Math.min(Number(req.query.top) || 10, 50) : 0
    const rows = await prisma.$queryRaw<any[]>`
      SELECT "id","name","defaultValue","usageCount","lastUsedAt" FROM "ClinicProcedure"
      WHERE "clinicId"=${clinicId} AND "tenantId"=${tenantId} AND "isActive"=TRUE
      ORDER BY "usageCount" DESC, "name" ASC
    `
    const mapped = rows.map(r => ({ ...r, defaultValue: r.defaultValue === null ? null : Number(r.defaultValue) }))
    return res.json(top ? mapped.filter(r => r.usageCount > 0).slice(0, top) : mapped)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao carregar os procedimentos da clínica.' })
  }
}

// Cria ou atualiza o valor padrão de um procedimento (pelo nome).
export async function upsert(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, id: actor } = req.user!
    const name = String(req.body.name || '').trim()
    if (name.length < 2) return res.status(400).json({ error: 'Informe o nome do procedimento.' })
    const raw = req.body.defaultValue
    const value = raw === null || raw === '' || raw === undefined ? null : Number(raw)
    if (value !== null && (!Number.isFinite(value) || value < 0)) return res.status(400).json({ error: 'Valor inválido.' })
    const id = randomUUID()
    const rows = await prisma.$queryRaw<any[]>`
      INSERT INTO "ClinicProcedure" ("id","clinicId","tenantId","name","nameKey","defaultValue","createdBy")
      VALUES (${id},${clinicId},${tenantId},${name},${keyOf(name)},${value},${actor})
      ON CONFLICT ("clinicId","tenantId","nameKey") DO UPDATE SET "defaultValue"=EXCLUDED."defaultValue","isActive"=TRUE,"updatedAt"=now()
      RETURNING "id","name","defaultValue","usageCount"
    `
    await writeAudit({ clinicId, tenantId, actorId: actor, module: 'clinical', action: 'CLINIC_PROCEDURE_UPSERT', entityType: 'ClinicProcedure', entityId: rows[0].id, metadata: { name, value } })
    const r = rows[0]
    return res.json({ ...r, defaultValue: r.defaultValue === null ? null : Number(r.defaultValue) })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao salvar o procedimento.' })
  }
}

// Conta um uso (quando o procedimento entra num plano/orçamento); cria o registro se ainda não existir.
export async function registerUse(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, id: actor } = req.user!
    const name = String(req.body.name || '').trim()
    if (name.length < 2) return res.status(204).send()
    await prisma.$executeRaw`
      INSERT INTO "ClinicProcedure" ("id","clinicId","tenantId","name","nameKey","usageCount","lastUsedAt","createdBy")
      VALUES (${randomUUID()},${clinicId},${tenantId},${name},${keyOf(name)},1,now(),${actor})
      ON CONFLICT ("clinicId","tenantId","nameKey") DO UPDATE SET "usageCount"="ClinicProcedure"."usageCount"+1,"lastUsedAt"=now()
    `
    return res.status(204).send()
  } catch (error) {
    console.error(error)
    return res.status(204).send()
  }
}
