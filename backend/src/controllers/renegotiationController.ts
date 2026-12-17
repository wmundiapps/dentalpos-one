import { Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import * as svc from '../services/renegotiationService'

const ctx = (req: AuthRequest) => ({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id })
function fail(res: Response, error: unknown, fallback: string) {
  const st = (error as { status?: number }).status
  if (st) return res.status(st).json({ error: (error as Error).message })
  console.error(fallback, error)
  return res.status(500).json({ error: fallback })
}

export const create = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.createRenegotiation(ctx(req), String(req.params.patientId), req.body)
    await writeAudit({ ...ctx(req), module: 'finance', action: 'DEBT_RENEGOTIATION_CREATE', entityType: 'DebtRenegotiation', entityId: out.id, summary: `Renegociação de ${out.patientName}: ${out.createdCount} parcela(s), total R$ ${out.total.toFixed(2)}.` } as never)
    return res.status(201).json(out)
  } catch (e) { return fail(res, e, 'Erro ao registrar a renegociação.') }
}
export const list = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listRenegotiations(ctx(req), String(req.params.patientId))) } catch (e) { return fail(res, e, 'Erro ao listar renegociações.') } }
export const show = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.getRenegotiation(ctx(req), String(req.params.id))) } catch (e) { return fail(res, e, 'Erro ao abrir a renegociação.') } }
export const attachSigned = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.attachSigned(ctx(req), String(req.params.id), req.body)
    await writeAudit({ ...ctx(req), module: 'finance', action: 'DEBT_RENEGOTIATION_SIGNED', entityType: 'DebtRenegotiation', entityId: String(req.params.id), summary: 'Contrato de renegociação assinado anexado.' } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao anexar o contrato assinado.') }
}
export const getSigned = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.getSigned(ctx(req), String(req.params.id))) } catch (e) { return fail(res, e, 'Erro ao abrir o contrato assinado.') } }
export const removeSigned = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.removeSigned(ctx(req), String(req.params.id))) } catch (e) { return fail(res, e, 'Erro ao remover o anexo.') } }
export const boletos = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.reprintBoletos(ctx(req), String(req.params.id))) } catch (e) { return fail(res, e, 'Erro ao reimprimir os boletos.') } }
export const retryBoletos = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.retryBoletos(ctx(req), String(req.params.id))
    await writeAudit({ ...ctx(req), module: 'finance', action: 'DEBT_RENEGOTIATION_BOLETOS', entityType: 'DebtRenegotiation', entityId: String(req.params.id), summary: `Boletos da renegociação: ${out.issued} emitido(s), ${out.recovered} recuperado(s) do Asaas, ${out.errors.length} erro(s).` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao emitir os boletos da renegociação.') }
}
