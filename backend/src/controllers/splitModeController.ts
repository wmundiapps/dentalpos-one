import { Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { getSplit, saveSplit, SPLIT_CATALOG, SPLIT_MAX_MODULES, SPLIT_PRICE_CENTS } from '../services/splitModeService'

export async function show(req: AuthRequest, res: Response) {
  return res.json({ ...(await getSplit(req.user!.clinicId)), catalog: SPLIT_CATALOG, priceCents: SPLIT_PRICE_CENTS, maxModules: SPLIT_MAX_MODULES })
}

export async function save(req: AuthRequest, res: Response) {
  try {
    const before = await getSplit(req.user!.clinicId)
    const state = await saveSplit(req.user!.clinicId, req.user!.tenantId, req.body || {})
    await writeAudit({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id, module: 'settings', action: 'SPLIT_MODE_SAVE', summary: state.enabled ? `Modo Split ligado: ${state.modules.join(', ')}.` : 'Modo Split desligado.', entityType: 'Clinic', entityId: req.user!.clinicId, beforeData: before as never, afterData: state as never } as never)
    return res.json({ ...state, catalog: SPLIT_CATALOG, priceCents: SPLIT_PRICE_CENTS, maxModules: SPLIT_MAX_MODULES })
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('O Split vai até')) return res.status(400).json({ error: error.message })
    console.error(error)
    return res.status(500).json({ error: 'Não foi possível salvar o modo Split.' })
  }
}
