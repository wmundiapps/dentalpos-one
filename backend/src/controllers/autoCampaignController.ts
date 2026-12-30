import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import * as svc from '../services/autoCampaignService'

export async function list(req: AuthRequest, res: Response) {
  try { const cfg = await svc.loadConfig(req.user!.clinicId); return res.json({ ...cfg, log: await svc.loadLog(req.user!.clinicId) }) } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao carregar campanhas.' }) }
}
export async function save(req: AuthRequest, res: Response) {
  try {
    const list = Array.isArray(req.body?.campaigns) ? req.body.campaigns : []
    return res.json(await svc.saveCampaigns(req.user!.clinicId, req.user!.tenantId, list, typeof req.body?.masterEnabled === 'boolean' ? req.body.masterEnabled : undefined))
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro ao salvar campanhas.' }) }
}
// Prévia sem enviar: quantos pacientes receberiam hoje.
export async function preview(req: AuthRequest, res: Response) {
  try {
    const c = (await svc.loadCampaigns(req.user!.clinicId)).find((x) => x.id === String(req.params.id))
    if (!c) return res.status(404).json({ error: 'Campanha não encontrada.' })
    return res.json(await svc.runCampaign(req.user!.clinicId, req.user!.tenantId, c, { dryRun: true }))
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Erro na prévia.' }) }
}
