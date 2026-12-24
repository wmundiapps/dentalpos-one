import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import type { Request } from 'express'
import * as M from '../services/marketService'
import { checkCaptcha } from './quickSignupController'

const u = (req: AuthRequest) => ({ id: req.user!.id, clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, email: req.user!.email })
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
export const listingContact = run((req) => M.requestListingContact(u(req), id(req), req.body || {}))
export const myProfile = run((req) => M.myProfile(u(req)))
export const saveProfile = run((req) => M.saveProfile(u(req), req.body || {}))
export const profiles = run((req) => M.listProfiles(u(req), req.query))
export const profileContact = run((req) => M.requestProfileContact(u(req), id(req), req.body || {}))
export const openings = run((req) => M.listOpenings(u(req), req.query))
export const createOpening = run((req) => M.createOpening(u(req), req.body || {}))
export const applyOpening = run((req) => M.applyToOpening(u(req), id(req), req.body || {}))

// Tela pública /empregos (sem login): ver vagas e mandar currículo.
export const publicOpenings = async (req: Request, res: Response) => {
  try { return res.json(await M.publicOpenings(req.query)) } catch { return res.status(500).json({ error: 'Não foi possível carregar as vagas.' }) }
}
const hits = new Map<string, number[]>()
export const publicCandidate = async (req: Request, res: Response) => {
  try {
    const b = req.body || {}
    if (b.site) return res.json({ ok: true })
    const ip = req.ip || 'x'
    const l = (hits.get(ip) || []).filter((n) => Date.now() - n < 3600_000)
    if (l.length >= 6) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo mais tarde.' })
    if (!checkCaptcha(b.captchaToken, b.captchaAnswer)) return res.status(400).json({ error: 'Resposta do anti-robô incorreta ou expirada. Tente de novo.', captcha: true })
    l.push(Date.now()); hits.set(ip, l)
    return res.json(await M.savePublicProfile(b))
  } catch (e) {
    if (e instanceof M.MarketError) return res.status(e.status).json({ error: e.message })
    console.error('Mercado público:', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível enviar agora. Tente de novo.' })
  }
}
