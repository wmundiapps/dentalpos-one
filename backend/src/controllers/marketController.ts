import type { Response } from 'express'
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

export const overview = run((req) => M.overview(u(req)))
export const checkout = run((req) => M.checkout(u(req), req.body || {}))
export const listings = run((req) => M.listListings(u(req), req.query))
export const myListings = run((req) => M.myListings(u(req)))
export const createListing = run((req) => M.createListing(u(req), req.body || {}))
export const listingStatus = run((req) => M.setListingStatus(u(req), id(req), String(req.body?.status || '')))
export const myProfile = run((req) => M.myProfile(u(req)))
export const saveProfile = run((req) => M.saveProfile(u(req), req.body || {}))
export const profiles = run((req) => M.listProfiles(u(req), req.query))
export const profileContact = run((req) => M.requestProfileContact(u(req), id(req)))
export const openings = run((req) => M.listOpenings(u(req), req.query))
export const createOpening = run((req) => M.createOpening(u(req), req.body || {}))
export const applyOpening = run((req) => M.applyToOpening(u(req), id(req)))
