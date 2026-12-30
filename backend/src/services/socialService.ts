import { prisma } from '../lib/prisma'
import { improperTextMessage } from '../lib/contentFilter'

// Rede acadêmica (decisão do Robson, 24/12/2026): perfis, convites (enviar, aceitar, recusar), bloqueio silencioso,
// feed aberto a todos os usuários, curtidas, comentários e chat privado entre conexões aceitas.
// Bloqueio silencioso: quem foi bloqueado NUNCA é avisado. O convite dele segue "pendente", as mensagens dele aparecem
// como enviadas (ficam marcadas `dropped` e o bloqueador não as vê) e quem recusou um convite também aparece como "pendente" para quem convidou.
// Fase 2 (não incluída aqui): assinatura de canais de professores (R$ 39,90, retenção de 30%, split no Asaas).

export class SocialError extends Error { constructor(message: string, public status = 400) { super(message) } }
type U = { id: string; clinicId: string; tenantId: string; email: string }
const t = (v: unknown, max = 500) => String(v ?? '').trim().slice(0, max)
const DAILY_POSTS = 30
const day = () => new Date(Date.now() - 24 * 3600000)

async function slug(base: string) {
  const root = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 24) || 'usuario'
  for (let i = 0; i < 20; i++) {
    const h = i === 0 ? root : `${root}${Math.floor(Math.random() * 9000 + 1000)}`
    if (!(await prisma.socialProfile.findUnique({ where: { handle: h }, select: { id: true } }))) return h
  }
  return `${root}${Date.now()}`
}

export async function me(u: U) {
  let p = await prisma.socialProfile.findUnique({ where: { userId: u.id } })
  if (!p) {
    const user = await prisma.user.findUnique({ where: { id: u.id }, select: { firstName: true, lastName: true } })
    const name = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || u.email.split('@')[0]
    p = await prisma.socialProfile.create({ data: { userId: u.id, clinicId: u.clinicId, tenantId: u.tenantId, displayName: name, handle: await slug(name) } })
  }
  return p
}
export async function saveMe(u: U, b: any) {
  const p = await me(u)
  const bad = improperTextMessage({ Nome: b.displayName, Bio: b.bio, Título: b.headline })
  if (bad) throw new SocialError(bad)
  return prisma.socialProfile.update({ where: { id: p.id }, data: { displayName: t(b.displayName, 80) || p.displayName, bio: t(b.bio, 300) || null, headline: t(b.headline, 100) || null } })
}

const pub = (p: { userId: string; handle: string; displayName: string; headline: string | null; bio?: string | null }) => ({ userId: p.userId, handle: p.handle, displayName: p.displayName, headline: p.headline, bio: p.bio ?? null })

// quem bloqueou quem (nos dois sentidos, só para filtros internos: nunca devolvido ao cliente)
async function blockedMe(uid: string) { return (await prisma.socialBlock.findMany({ where: { blockerId: uid }, select: { blockedId: true } })).map((x) => x.blockedId) }
async function blockedByMe(uid: string) { return (await prisma.socialBlock.findMany({ where: { blockedId: uid }, select: { blockerId: true } })).map((x) => x.blockerId) }

export async function search(u: U, q: any) {
  await me(u)
  const s = t(q.q, 60)
  if (s.length < 2) return []
  const hide = await blockedMe(u.id)
  const rows = await prisma.socialProfile.findMany({ where: { userId: { notIn: [u.id, ...hide] }, OR: [{ displayName: { contains: s, mode: 'insensitive' } }, { handle: { contains: s, mode: 'insensitive' } }] }, take: 20 })
  const conns = await prisma.socialConnection.findMany({ where: { OR: [{ requesterId: u.id }, { addresseeId: u.id }] } })
  return rows.map((p) => {
    const c = conns.find((x) => x.requesterId === p.userId || x.addresseeId === p.userId)
    const state = !c ? 'NONE' : c.status === 'ACCEPTED' ? 'FRIEND' : c.requesterId === u.id ? 'SENT' : c.status === 'PENDING' ? 'RECEIVED' : 'NONE'
    return { ...pub(p), state }
  })
}

export async function invite(u: U, toUserId: string) {
  await me(u)
  if (toUserId === u.id) throw new SocialError('Você não pode convidar a si mesmo.')
  if (!(await prisma.socialProfile.findUnique({ where: { userId: toUserId }, select: { id: true } }))) throw new SocialError('Perfil não encontrado.', 404)
  const rev = await prisma.socialConnection.findUnique({ where: { requesterId_addresseeId: { requesterId: toUserId, addresseeId: u.id } } })
  if (rev && rev.status === 'PENDING') { await prisma.socialConnection.update({ where: { id: rev.id }, data: { status: 'ACCEPTED' } }); return { ok: true, state: 'FRIEND' } }
  if (rev && rev.status === 'ACCEPTED') return { ok: true, state: 'FRIEND' }
  // convite sempre "enviado" para quem convida, mesmo se foi bloqueado ou recusado antes (silencioso)
  const cur = await prisma.socialConnection.findUnique({ where: { requesterId_addresseeId: { requesterId: u.id, addresseeId: toUserId } } })
  if (!cur) await prisma.socialConnection.create({ data: { requesterId: u.id, addresseeId: toUserId } })
  return { ok: true, state: cur?.status === 'ACCEPTED' ? 'FRIEND' : 'SENT' }
}

export async function pending(u: U) {
  const hide = await blockedMe(u.id)
  const rows = await prisma.socialConnection.findMany({ where: { addresseeId: u.id, status: 'PENDING', requesterId: { notIn: hide } }, orderBy: { createdAt: 'desc' }, take: 50 })
  const profs = await prisma.socialProfile.findMany({ where: { userId: { in: rows.map((r) => r.requesterId) } } })
  return rows.map((r) => ({ id: r.id, from: pub(profs.find((p) => p.userId === r.requesterId)!), createdAt: r.createdAt })).filter((r) => r.from.userId)
}
export async function answer(u: U, id: string, accept: boolean) {
  const c = await prisma.socialConnection.findUnique({ where: { id } })
  if (!c || c.addresseeId !== u.id) throw new SocialError('Convite não encontrado.', 404)
  await prisma.socialConnection.update({ where: { id }, data: { status: accept ? 'ACCEPTED' : 'DECLINED' } })
  return { ok: true }
}
export async function friends(u: U) {
  const hide = await blockedMe(u.id)
  const rows = await prisma.socialConnection.findMany({ where: { status: 'ACCEPTED', OR: [{ requesterId: u.id }, { addresseeId: u.id }] } })
  const ids = rows.map((r) => (r.requesterId === u.id ? r.addresseeId : r.requesterId)).filter((x) => !hide.includes(x))
  return (await prisma.socialProfile.findMany({ where: { userId: { in: ids } }, orderBy: { displayName: 'asc' } })).map(pub)
}
export async function removeFriend(u: U, otherId: string) {
  await prisma.socialConnection.deleteMany({ where: { OR: [{ requesterId: u.id, addresseeId: otherId }, { requesterId: otherId, addresseeId: u.id }] } })
  return { ok: true }
}
export async function block(u: U, otherId: string) {
  if (otherId === u.id) throw new SocialError('Operação inválida.')
  await prisma.socialBlock.upsert({ where: { blockerId_blockedId: { blockerId: u.id, blockedId: otherId } }, update: {}, create: { blockerId: u.id, blockedId: otherId } })
  return { ok: true }
}
export async function unblock(u: U, otherId: string) { await prisma.socialBlock.deleteMany({ where: { blockerId: u.id, blockedId: otherId } }); return { ok: true } }
export async function blockedList(u: U) {
  const ids = await blockedMe(u.id)
  return (await prisma.socialProfile.findMany({ where: { userId: { in: ids } } })).map(pub)
}

// ---- feed ----
export async function feed(u: U, q: any) {
  await me(u)
  const hide = await blockedMe(u.id) // posts de quem eu bloqueei não aparecem para mim; os meus continuam aparecendo para ele
  const where: any = { status: 'ATIVO', authorId: { notIn: hide } }
  if (q.before) where.createdAt = { lt: new Date(String(q.before)) }
  if (q.author) where.authorId = String(q.author)
  const rows = await prisma.socialPost.findMany({ where, orderBy: { createdAt: 'desc' }, take: 20 })
  const ids = rows.map((r) => r.id)
  const [authors, likes, myLikes, comments] = await Promise.all([
    prisma.socialProfile.findMany({ where: { userId: { in: [...new Set(rows.map((r) => r.authorId))] } } }),
    prisma.socialLike.groupBy({ by: ['postId'], where: { postId: { in: ids } }, _count: true }),
    prisma.socialLike.findMany({ where: { postId: { in: ids }, userId: u.id }, select: { postId: true } }),
    prisma.socialComment.groupBy({ by: ['postId'], where: { postId: { in: ids } }, _count: true }),
  ])
  return rows.map((r) => ({
    id: r.id, body: r.body, createdAt: r.createdAt, mine: r.authorId === u.id,
    author: pub(authors.find((a) => a.userId === r.authorId) || { userId: r.authorId, handle: '', displayName: 'Usuário', headline: null }),
    likes: likes.find((l) => l.postId === r.id)?._count || 0, liked: myLikes.some((l) => l.postId === r.id), comments: comments.find((c) => c.postId === r.id)?._count || 0,
  }))
}
export async function createPost(u: U, b: any) {
  await me(u)
  const body = t(b.body, 1500)
  if (body.length < 2) throw new SocialError('Escreva algo para publicar.')
  const bad = improperTextMessage({ Publicação: body })
  if (bad) throw new SocialError(bad)
  if ((await prisma.socialPost.count({ where: { authorId: u.id, createdAt: { gte: day() } } })) >= DAILY_POSTS) throw new SocialError('Limite diário de publicações atingido.', 429)
  return prisma.socialPost.create({ data: { authorId: u.id, body } })
}
export async function deletePost(u: U, id: string) {
  const p = await prisma.socialPost.findUnique({ where: { id } })
  if (!p || p.authorId !== u.id) throw new SocialError('Publicação não encontrada.', 404)
  await prisma.socialPost.update({ where: { id }, data: { status: 'REMOVIDO' } }) // nunca apaga: só esconde
  return { ok: true }
}
export async function toggleLike(u: U, postId: string) {
  const cur = await prisma.socialLike.findUnique({ where: { postId_userId: { postId, userId: u.id } } })
  if (cur) await prisma.socialLike.delete({ where: { id: cur.id } })
  else await prisma.socialLike.create({ data: { postId, userId: u.id } })
  return { liked: !cur }
}
export async function comments(u: U, postId: string) {
  const hide = await blockedMe(u.id)
  const rows = await prisma.socialComment.findMany({ where: { postId, authorId: { notIn: hide } }, orderBy: { createdAt: 'asc' }, take: 100 })
  const authors = await prisma.socialProfile.findMany({ where: { userId: { in: [...new Set(rows.map((r) => r.authorId))] } } })
  return rows.map((r) => ({ id: r.id, body: r.body, createdAt: r.createdAt, author: pub(authors.find((a) => a.userId === r.authorId) || { userId: r.authorId, handle: '', displayName: 'Usuário', headline: null }) }))
}
export async function addComment(u: U, postId: string, b: any) {
  await me(u)
  const body = t(b.body, 500)
  if (!body) throw new SocialError('Escreva o comentário.')
  const bad = improperTextMessage({ Comentário: body })
  if (bad) throw new SocialError(bad)
  if (!(await prisma.socialPost.findFirst({ where: { id: postId, status: 'ATIVO' }, select: { id: true } }))) throw new SocialError('Publicação não encontrada.', 404)
  return prisma.socialComment.create({ data: { postId, authorId: u.id, body } })
}

// ---- chat privado (só entre conexões aceitas) ----
async function areFriends(a: string, b: string) {
  return Boolean(await prisma.socialConnection.findFirst({ where: { status: 'ACCEPTED', OR: [{ requesterId: a, addresseeId: b }, { requesterId: b, addresseeId: a }] }, select: { id: true } }))
}
export async function conversations(u: U) {
  const hide = await blockedMe(u.id)
  const rows = await prisma.socialMessage.findMany({ where: { OR: [{ recipientId: u.id, dropped: false }, { senderId: u.id }], senderId: { notIn: hide }, recipientId: { notIn: hide } }, orderBy: { createdAt: 'desc' }, take: 300 })
  const map = new Map<string, any>()
  for (const m of rows) {
    const other = m.senderId === u.id ? m.recipientId : m.senderId
    if (!map.has(other)) map.set(other, { userId: other, last: m.body, at: m.createdAt, unread: 0 })
    if (m.recipientId === u.id && !m.readAt) map.get(other).unread++
  }
  const profs = await prisma.socialProfile.findMany({ where: { userId: { in: [...map.keys()] } } })
  return [...map.values()].map((c) => ({ ...c, user: pub(profs.find((p) => p.userId === c.userId) || { userId: c.userId, handle: '', displayName: 'Usuário', headline: null }) }))
}
export async function thread(u: U, otherId: string) {
  const hidden = (await blockedMe(u.id)).includes(otherId)
  if (hidden) return []
  const rows = await prisma.socialMessage.findMany({ where: { OR: [{ senderId: u.id, recipientId: otherId }, { senderId: otherId, recipientId: u.id, dropped: false }] }, orderBy: { createdAt: 'asc' }, take: 200 })
  await prisma.socialMessage.updateMany({ where: { senderId: otherId, recipientId: u.id, readAt: null, dropped: false }, data: { readAt: new Date() } })
  return rows.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, mine: m.senderId === u.id }))
}
export async function sendMessage(u: U, otherId: string, b: any) {
  const body = t(b.body, 1000)
  if (!body) throw new SocialError('Escreva a mensagem.')
  if (!(await areFriends(u.id, otherId))) throw new SocialError('Só é possível conversar com conexões aceitas.', 403)
  // se o destinatário me bloqueou, a mensagem é guardada como "dropped": eu vejo como enviada, ele nunca recebe
  const dropped = (await blockedByMe(u.id)).includes(otherId)
  const m = await prisma.socialMessage.create({ data: { senderId: u.id, recipientId: otherId, body, dropped } })
  return { id: m.id, body: m.body, createdAt: m.createdAt, mine: true }
}
export async function unreadCount(u: U) {
  return { unread: await prisma.socialMessage.count({ where: { recipientId: u.id, readAt: null, dropped: false } }), invites: (await pending(u)).length }
}
