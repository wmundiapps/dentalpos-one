import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { financeChecks } from '../services/financeCheckService'

export async function index(req: AuthRequest, res: Response) {
  try {
    return res.json({ checks: await financeChecks(req.user!.clinicId, req.user!.tenantId) })
  } catch (e) {
    console.error('finance-checks', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível conferir o financeiro da agenda.' })
  }
}
