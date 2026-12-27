import { Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { answer, statusOf } from '../services/featureTrialService'

export async function status(req: AuthRequest, res: Response) {
  try { return res.json(await statusOf(req.user!.clinicId)) } catch (e) { console.error(e); return res.json({ active: false }) }
}
export async function reply(req: AuthRequest, res: Response) {
  try {
    const b = req.body || {}
    const name = req.user!.email
    return res.json(await answer(req.user!.clinicId, req.user!.tenantId, String(b.module || ''), b.answer === 'SIM', name))
  } catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : 'Não foi possível registrar.' }) }
}
