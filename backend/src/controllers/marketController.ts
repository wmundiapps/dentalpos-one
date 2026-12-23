import type { Request, Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import * as M from '../services/marketService'

const u = (req: AuthRequest) => ({ id: req.user!.id, clinicId: req.user!.clinicId, tenantId: req.user!.tenantId })
const run = (fn: (req: AuthRequest) => Promise<unknown>) => async (req: AuthRequest, res: Response) => {
  try { return res.json(await fn(req)) }
  catch (e) {
    if (e instanceof M.MarketError) return res.status(e.status).json({ error: e.message })
    console.error('Mercado:', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível concluir. Tente de novo.' })
  }
}
const id = (req: AuthRequest) => String(req.params.id)

export const overview = run(async (req) => ({
  access: await M.marketAccess(req.user!.clinicId), feePct: M.FEE_PCT, price: M.MARKET_PRICE, minDays: M.MARKET_MIN_DAYS,
  termsText: M.TERMS_TEXT, termsVersion: M.TERMS_VERSION, termsApproved: M.termsApproved(), paymentsReady: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
  admin: M.isAdminClinic(req.user!.clinicId), roles: M.ROLES,
}))
export const listings = run((req) => M.listListings(u(req), req.query))
export const myListings = run((req) => M.myListings(u(req)))
export const createListing = run((req) => M.createListing(u(req), req.body || {}))
export const listingStatus = run((req) => M.setListingStatus(u(req), id(req), String(req.body?.status || '')))
export const orders = run((req) => M.myOrders(u(req)))
export const createOrder = run((req) => M.createOrder(u(req), req.body || {}))
export const acceptOrder = run((req) => M.acceptTerms(u(req), id(req)))
export const shipOrder = run((req) => M.ship(u(req), id(req), req.body?.trackingCode))
export const confirmOrder = run((req) => M.confirmDelivery(u(req), id(req)))
export const disputeOrder = run((req) => M.dispute(u(req), id(req), req.body?.note))
export const cancelOrder = run((req) => M.cancelOrder(u(req), id(req)))
export const adminList = run(async (req) => { if (!M.isAdminClinic(req.user!.clinicId)) throw new M.MarketError('Acesso restrito.', 403); return M.adminOrders() })
export const releaseOrder = run((req) => M.release(u(req), id(req)))
export const refundOrder = run((req) => M.refund(u(req), id(req)))
export const myProfile = run((req) => M.myProfile(u(req)))
export const saveProfile = run((req) => M.saveProfile(u(req), req.body || {}))
export const profiles = run((req) => M.listProfiles(u(req), req.query))
export const profileContact = run((req) => M.requestProfileContact(u(req), id(req)))
export const openings = run((req) => M.listOpenings(u(req), req.query))
export const createOpening = run((req) => M.createOpening(u(req), req.body || {}))
export const applyOpening = run((req) => M.applyToOpening(u(req), id(req)))

// Webhook público do Mercado Pago: sempre responde 200 (o serviço confere tudo consultando a API deles).
export async function mercadoPagoWebhook(req: Request, res: Response) {
  try { await M.handleMercadoPagoWebhook(req.body, req.query) } catch (e) { console.error('Webhook Mercado Pago:', e instanceof Error ? e.message : e) }
  return res.status(200).json({ ok: true })
}
