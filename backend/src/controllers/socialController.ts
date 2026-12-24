import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import * as S from '../services/socialService'

const u = (req: AuthRequest) => ({ id: req.user!.id, clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, email: req.user!.email })
const run = (fn: (req: AuthRequest) => Promise<unknown>) => async (req: AuthRequest, res: Response) => {
  try { return res.json(await fn(req)) }
  catch (e) {
    if (e instanceof S.SocialError) return res.status(e.status).json({ error: e.message })
    console.error('Rede:', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível concluir. Tente de novo.' })
  }
}
const id = (req: AuthRequest) => String(req.params.id)

export const me = run((r) => S.me(u(r)))
export const saveMe = run((r) => S.saveMe(u(r), r.body || {}))
export const search = run((r) => S.search(u(r), r.query))
export const invite = run((r) => S.invite(u(r), id(r)))
export const pending = run((r) => S.pending(u(r)))
export const accept = run((r) => S.answer(u(r), id(r), true))
export const decline = run((r) => S.answer(u(r), id(r), false))
export const friends = run((r) => S.friends(u(r)))
export const removeFriend = run((r) => S.removeFriend(u(r), id(r)))
export const block = run((r) => S.block(u(r), id(r)))
export const unblock = run((r) => S.unblock(u(r), id(r)))
export const blocked = run((r) => S.blockedList(u(r)))
export const feed = run((r) => S.feed(u(r), r.query))
export const createPost = run((r) => S.createPost(u(r), r.body || {}))
export const deletePost = run((r) => S.deletePost(u(r), id(r)))
export const like = run((r) => S.toggleLike(u(r), id(r)))
export const comments = run((r) => S.comments(u(r), id(r)))
export const addComment = run((r) => S.addComment(u(r), id(r), r.body || {}))
export const conversations = run((r) => S.conversations(u(r)))
export const thread = run((r) => S.thread(u(r), id(r)))
export const send = run((r) => S.sendMessage(u(r), id(r), r.body || {}))
export const counters = run((r) => S.unreadCount(u(r)))
