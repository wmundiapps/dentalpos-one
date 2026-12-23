import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'

// Mercado CompletoDonto (decisão de 23/12/2026): classificados, materiais com pagamento retido e banco de empregos.
// REGRAS DE SEGURANÇA (não afrouxar sem o Robson):
//  - Material só é vendido pelo sistema: o anúncio NÃO mostra contato, nada de combinar pagamento por fora.
//  - Pedido exige CPF/CNPJ dos dois lados, aceite dos termos pelos dois e pagamento retido (Mercado Pago na conta da plataforma).
//  - O dinheiro só é liberado ao vendedor por um administrador da plataforma, depois de: pagamento aprovado + envio com rastreio
//    + entrega confirmada pelo comprador + sem disputa. Nunca automático.
//  - O texto dos termos é RASCUNHO até o Robson e a Dra. Roberta aprovarem (MARKET_TERMS_APPROVED=true). Sem isso, não abre pedido.

export const FEE_PCT = 10
export const TERMS_VERSION = 'RASCUNHO-2026-12-23'
export const OWNER_EMAIL = 'contato@dentalpos.com.br'
const DEFAULT_ADMIN_CLINICS = 'cmu2rt54z0001nta95jn2544c'
export const MARKET_MIN_DAYS = 90
export const MARKET_PRICE = 19.9

export const TERMS_TEXT = [
  'TERMOS DO MERCADO COMPLETODONTO (RASCUNHO, aguardando aprovação do Robson e da Dra. Roberta).',
  '1. O CompletoDonto atua somente como intermediador do negócio e do pagamento. Não é vendedor, comprador, transportador, fabricante nem fiscal da mercadoria.',
  '2. O CompletoDonto não tem responsabilidade fiscal pela emissão de nota fiscal da compra e venda. A emissão de nota fiscal e o recolhimento de tributos da venda são do vendedor, conforme a lei. A taxa de intermediação de 10% do valor da venda é cobrada pelo CompletoDonto sobre o serviço de intermediação.',
  '3. O pagamento fica retido até o vendedor enviar a mercadoria com código de rastreio e o comprador confirmar o recebimento. Nada é liberado antes de conferir as duas partes.',
  '4. Comprador e vendedor declaram que os dados informados (nome, CPF ou CNPJ) são verdadeiros e que são responsáveis pela procedência, pela descrição e pelo estado do produto e pela guarda do que for enviado.',
  '5. É proibido combinar pagamento ou entrega fora do sistema. Quem tentar pode ter a conta suspensa e o valor retido para apuração.',
  '6. Em caso de disputa, o valor permanece retido até a análise do CompletoDonto, que pode devolver ao comprador ou liberar ao vendedor com base nas provas apresentadas.',
].join('\n')

export const ROLES = ['AUXILIAR', 'DENTISTA', 'PROTETICO', 'MARKETING', 'ADMINISTRACAO', 'CONTABILIDADE']
export const ORDER_FLOW = ['AGUARDANDO_ACEITE', 'AGUARDANDO_PAGAMENTO', 'PAGO_RETIDO', 'ENVIADO', 'ENTREGA_CONFIRMADA', 'LIBERADO']

export class MarketError extends Error { constructor(message: string, public status = 400) { super(message) } }
const t = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '')

export const termsApproved = () => String(process.env.MARKET_TERMS_APPROVED || '').toLowerCase() === 'true'
export const isAdminClinic = (clinicId: string) => String(process.env.MARKET_ADMIN_CLINIC_IDS || DEFAULT_ADMIN_CLINICS).split(',').map((s) => s.trim()).includes(clinicId)

export function validDoc(raw: unknown) {
  const d = digits(raw)
  if (d.length !== 11 && d.length !== 14) return null
  if (/^(\d)\1+$/.test(d)) return null
  return d
}

// ---------- acesso ----------
export async function marketAccess(clinicId: string): Promise<{ allowed: boolean; via: string | null; minUntil?: string | null }> {
  const now = Date.now()
  const sub = await prisma.platformSubscription.findUnique({ where: { clinicId }, select: { status: true, accessUntil: true, asaasSubscriptionId: true, trialEndsAt: true } }).catch(() => null)
  if (sub) {
    const blocked = (sub.status === 'CANCELADA' && sub.accessUntil && sub.accessUntil.getTime() < now) || (sub.status === 'TESTE' && !sub.asaasSubscriptionId && sub.trialEndsAt.getTime() < now) || sub.status === 'PENDENTE'
    if (!blocked) return { allowed: true, via: 'COMPLETODONTO' }
  } else if (isAdminClinic(clinicId)) return { allowed: true, via: 'COMPLETODONTO' }
  const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: 'MARKET_ACCESS' } } }).catch(() => null)
  const m = (f?.metadata || {}) as { until?: string; minUntil?: string }
  if (f?.enabled && (!m.until || new Date(m.until).getTime() > now)) return { allowed: true, via: 'ASSINATURA_MERCADO', minUntil: m.minUntil || null }
  return { allowed: false, via: null }
}
export async function requireAccess(clinicId: string) {
  const a = await marketAccess(clinicId)
  if (!a.allowed) throw new MarketError('O Mercado é liberado para quem assina o CompletoDonto ou a assinatura avulsa do Mercado.', 403)
  return a
}

// ---------- e-mails: aos envolvidos, com cópia ao dono ----------
async function adminEmail(clinicId: string) {
  const u = await prisma.user.findFirst({ where: { clinicId, role: 'ADMIN', isActive: true }, select: { email: true, firstName: true }, orderBy: { createdAt: 'asc' } })
  return u ? { email: String(u.email).trim().toLowerCase(), name: u.firstName } : null
}
async function notify(clinicIds: string[], subject: string, lines: string[]) {
  const sent = new Set<string>()
  for (const id of clinicIds) {
    const a = await adminEmail(id).catch(() => null)
    if (!a || sent.has(a.email)) continue
    sent.add(a.email)
    await sendMail(a.email, subject, [`Olá, ${a.name || ''}!`, '', ...lines, '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
  }
  await sendMail(OWNER_EMAIL, `[Cópia] ${subject}`, [...lines, '', `Enviado para: ${[...sent].join(', ') || '(ninguém com e-mail)'}`].join('\n')).catch(() => false)
}
const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// ---------- anúncios ----------
const KINDS = ['CONSULTORIO_VENDA', 'CONSULTORIO_LOCACAO', 'MATERIAL']
const CONTACT_RE = /(\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4})|@|whats|zap|pix|telegram|t\.me|https?:|www\./i

export async function createListing(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  await requireAccess(u.clinicId)
  const kind = t(b.kind, 30)
  if (!KINDS.includes(kind)) throw new MarketError('Tipo de anúncio inválido.')
  const title = t(b.title, 120), description = t(b.description, 2000), city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (title.length < 5 || description.length < 20 || !city || state.length !== 2) throw new MarketError('Preencha título, descrição (mínimo 20 letras), cidade e UF.')
  const priceCents = Math.round(Number(String(b.price ?? '').replace(/\./g, '').replace(',', '.')) * 100)
  if (!(priceCents >= 100) || priceCents > 5_000_000_000) throw new MarketError('Informe um valor válido.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, phone: true } })
  const data: any = { clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, kind, title, description, city, state, priceCents, contactName: clinic?.displayName || clinic?.name || 'Anunciante', category: t(b.category, 60) || null }
  if (kind === 'MATERIAL') {
    if (CONTACT_RE.test(title + ' ' + description)) throw new MarketError('Para sua segurança, não coloque telefone, e-mail, link ou "pix" no anúncio de material. A negociação é feita pelo CompletoDonto, com pagamento retido.')
    data.condition = t(b.condition, 10) === 'USADO' ? 'USADO' : 'NOVO'
    data.quantity = Math.min(100000, Math.max(1, Math.round(Number(b.quantity) || 1)))
  } else {
    data.contactPhone = t(b.contactPhone, 25) || clinic?.phone || null
    if (kind === 'CONSULTORIO_LOCACAO') { const r = t(b.rentUnit, 5).toUpperCase(); if (!['DIA', 'HORA', 'MES'].includes(r)) throw new MarketError('Informe se a locação é por dia, hora ou mês.'); data.rentUnit = r }
  }
  const row = await prisma.marketListing.create({ data })
  await notify([u.clinicId], `Seu anúncio foi publicado: ${title}`, [`Anúncio: ${title}`, `Tipo: ${kind}`, `Valor: ${brl(priceCents)}`, `Local: ${city}/${state}`, kind === 'MATERIAL' ? 'Venda com pagamento retido: o dinheiro só é liberado depois da confirmação da entrega.' : 'Quem se interessar vai entrar em contato pelo telefone do anúncio.'])
  return row
}

const publicListing = (r: any, mine: boolean) => ({ id: r.id, kind: r.kind, title: r.title, description: r.description, city: r.city, state: r.state, priceCents: r.priceCents, rentUnit: r.rentUnit, condition: r.condition, quantity: r.quantity, category: r.category, status: r.status, contactName: r.contactName, contactPhone: r.kind === 'MATERIAL' ? null : r.contactPhone, createdAt: r.createdAt, mine })

export async function listListings(u: { clinicId: string }, q: any) {
  await requireAccess(u.clinicId)
  const where: any = { status: 'ATIVO' }
  if (KINDS.includes(String(q.kind))) where.kind = String(q.kind)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  if (q.q) where.OR = [{ title: { contains: t(q.q, 80), mode: 'insensitive' } }, { description: { contains: t(q.q, 80), mode: 'insensitive' } }]
  const rows = await prisma.marketListing.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((r) => publicListing(r, r.clinicId === u.clinicId))
}
export async function myListings(u: { clinicId: string }) {
  const rows = await prisma.marketListing.findMany({ where: { clinicId: u.clinicId, status: { not: 'REMOVIDO' } }, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((r) => publicListing(r, true))
}
export async function setListingStatus(u: { clinicId: string }, id: string, status: string) {
  if (!['ATIVO', 'PAUSADO', 'VENDIDO', 'REMOVIDO'].includes(status)) throw new MarketError('Situação inválida.')
  const r = await prisma.marketListing.findFirst({ where: { id, clinicId: u.clinicId } })
  if (!r) throw new MarketError('Anúncio não encontrado.', 404)
  return prisma.marketListing.update({ where: { id }, data: { status } })
}

// ---------- pedidos de material (pagamento retido) ----------
const push = (tl: any, ev: string, by: string) => [...(Array.isArray(tl) ? tl : []), { at: new Date().toISOString(), ev, by }]

export async function createOrder(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  await requireAccess(u.clinicId)
  if (!termsApproved()) throw new MarketError('A compra de materiais ainda está sendo liberada: os termos aguardam aprovação. Avisaremos por e-mail.', 503)
  const l = await prisma.marketListing.findFirst({ where: { id: t(b.listingId, 40), kind: 'MATERIAL', status: 'ATIVO' } })
  if (!l) throw new MarketError('Anúncio não encontrado ou já vendido.', 404)
  if (l.clinicId === u.clinicId) throw new MarketError('Você não pode comprar o próprio anúncio.')
  const qty = Math.min(l.quantity, Math.max(1, Math.round(Number(b.quantity) || 1)))
  const buyerDoc = validDoc(b.buyerDoc)
  if (!buyerDoc) throw new MarketError('Informe um CPF ou CNPJ válido para a compra.')
  const [buyer, seller] = await Promise.all([
    prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true } }),
    prisma.clinic.findUnique({ where: { id: l.clinicId }, select: { name: true, displayName: true, cnpj: true } }),
  ])
  const sellerDoc = validDoc(seller?.cnpj)
  if (!sellerDoc) throw new MarketError('O vendedor ainda não completou os dados fiscais (CPF/CNPJ). A compra fica bloqueada até lá.', 409)
  const amountCents = l.priceCents * qty
  const feeCents = Math.round(amountCents * FEE_PCT / 100)
  const row = await prisma.marketOrder.create({ data: {
    listingId: l.id, title: l.title, quantity: qty, amountCents, feeCents, sellerNetCents: amountCents - feeCents,
    buyerClinicId: u.clinicId, buyerTenantId: u.tenantId, buyerUserId: u.id, sellerClinicId: l.clinicId,
    buyerName: buyer?.displayName || buyer?.name || 'Comprador', buyerDoc, sellerName: seller?.displayName || seller?.name || 'Vendedor', sellerDoc,
    termsVersion: TERMS_VERSION, buyerAcceptedAt: b.acceptTerms === true ? new Date() : null, timeline: push([], 'PEDIDO_CRIADO', u.id),
  } })
  if (b.acceptTerms !== true) return row
  await notify([row.buyerClinicId, row.sellerClinicId], `Novo pedido: ${row.title}`, orderLines(row, ['O comprador aceitou os termos. O vendedor precisa aceitar os termos para o pagamento ser aberto.']))
  return row
}
function orderLines(o: any, extra: string[] = []) {
  return [`Pedido: ${o.id}`, `Produto: ${o.title} (x${o.quantity})`, `Valor: ${brl(o.amountCents)} • taxa de intermediação ${FEE_PCT}%: ${brl(o.feeCents)} • líquido ao vendedor: ${brl(o.sellerNetCents)}`, `Comprador: ${o.buyerName}`, `Vendedor: ${o.sellerName}`, `Situação: ${o.status}`, ...extra]
}

async function loadOrder(id: string) {
  const o = await prisma.marketOrder.findUnique({ where: { id } })
  if (!o) throw new MarketError('Pedido não encontrado.', 404)
  return o
}
const side = (o: any, clinicId: string) => (o.buyerClinicId === clinicId ? 'BUYER' : o.sellerClinicId === clinicId ? 'SELLER' : null)

export async function myOrders(u: { clinicId: string }) {
  const rows = await prisma.marketOrder.findMany({ where: { OR: [{ buyerClinicId: u.clinicId }, { sellerClinicId: u.clinicId }] }, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((o) => ({ ...o, role: side(o, u.clinicId), buyerDoc: o.buyerClinicId === u.clinicId ? o.buyerDoc : undefined, sellerDoc: o.sellerClinicId === u.clinicId ? o.sellerDoc : undefined }))
}
export async function adminOrders() {
  return prisma.marketOrder.findMany({ where: { status: { in: ['PAGO_RETIDO', 'ENVIADO', 'ENTREGA_CONFIRMADA', 'DISPUTA', 'LIBERADO', 'REEMBOLSADO'] } }, orderBy: { updatedAt: 'desc' }, take: 100 })
}

export async function acceptTerms(u: { id: string; clinicId: string }, id: string) {
  if (!termsApproved()) throw new MarketError('Termos ainda não aprovados.', 503)
  const o = await loadOrder(id); const s = side(o, u.clinicId)
  if (!s) throw new MarketError('Pedido não encontrado.', 404)
  if (o.status !== 'AGUARDANDO_ACEITE') throw new MarketError('Este pedido já passou desta etapa.')
  const data: any = s === 'BUYER' ? { buyerAcceptedAt: o.buyerAcceptedAt || new Date() } : { sellerAcceptedAt: o.sellerAcceptedAt || new Date() }
  const both = (data.buyerAcceptedAt || o.buyerAcceptedAt) && (data.sellerAcceptedAt || o.sellerAcceptedAt)
  let paymentUrl: string | null = null, paymentRef: string | null = null
  if (both) { const p = await createPayment(o); paymentUrl = p.url; paymentRef = p.ref; data.status = 'AGUARDANDO_PAGAMENTO'; data.paymentUrl = paymentUrl; data.paymentRef = paymentRef }
  data.timeline = push(o.timeline, s === 'BUYER' ? 'COMPRADOR_ACEITOU_TERMOS' : 'VENDEDOR_ACEITOU_TERMOS', u.id)
  const row = await prisma.marketOrder.update({ where: { id }, data })
  await notify([row.buyerClinicId, row.sellerClinicId], `Pedido ${both ? 'pronto para pagamento' : 'aguardando o aceite'}: ${row.title}`, orderLines(row, both ? [paymentUrl ? 'O comprador já pode pagar. O dinheiro fica retido até a entrega ser confirmada.' : 'Aceite concluído. O link de pagamento será enviado assim que o Mercado Pago estiver configurado.'] : ['Falta o aceite da outra parte.']))
  return row
}

// Pagamento: Mercado Pago, na conta da plataforma (dinheiro fica retido aqui até a liberação).
async function createPayment(o: any): Promise<{ url: string | null; ref: string | null }> {
  const token = String(process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim()
  if (!token) return { url: null, ref: null }
  const base = String(process.env.API_PUBLIC_URL || 'https://api.completodonto.com.br').replace(/\/$/, '')
  try {
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ id: o.id, title: `Mercado CompletoDonto: ${o.title}`.slice(0, 120), quantity: 1, currency_id: 'BRL', unit_price: o.amountCents / 100 }], external_reference: o.id, notification_url: `${base}/api/webhooks/mercadopago`, statement_descriptor: 'COMPLETODONTO' }),
    })
    const d: any = await r.json().catch(() => ({}))
    if (!r.ok || !d.init_point) { console.error('Mercado Pago:', r.status, JSON.stringify(d).slice(0, 200)); return { url: null, ref: null } }
    return { url: String(d.init_point), ref: String(d.id) }
  } catch (e) { console.error('Mercado Pago:', e instanceof Error ? e.message : e); return { url: null, ref: null } }
}

// Webhook: nunca confia no corpo; consulta o pagamento no Mercado Pago e confere pedido e valor.
export async function handleMercadoPagoWebhook(body: any, query: any) {
  const token = String(process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim()
  const id = String(body?.data?.id || query?.['data.id'] || query?.id || '').replace(/\D/g, '')
  if (!token || !id) return { ok: false }
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${id}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!r.ok) return { ok: false }
  const p: any = await r.json().catch(() => ({}))
  const o = p.external_reference ? await prisma.marketOrder.findUnique({ where: { id: String(p.external_reference) } }) : null
  if (!o || o.status !== 'AGUARDANDO_PAGAMENTO') return { ok: true }
  if (p.status !== 'approved' || p.currency_id !== 'BRL' || Math.round(Number(p.transaction_amount) * 100) !== o.amountCents) return { ok: true }
  const row = await prisma.marketOrder.update({ where: { id: o.id }, data: { status: 'PAGO_RETIDO', paidAt: new Date(), paymentRef: String(id), timeline: push(o.timeline, 'PAGAMENTO_APROVADO_RETIDO', 'mercadopago') } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Pagamento recebido e retido: ${row.title}`, orderLines(row, ['VENDEDOR: já pode enviar a mercadoria e informar o código de rastreio no sistema.', 'COMPRADOR: seu dinheiro está retido e só será liberado ao vendedor depois que você confirmar o recebimento.']))
  return { ok: true }
}

export async function ship(u: { id: string; clinicId: string }, id: string, tracking: unknown) {
  const o = await loadOrder(id)
  if (side(o, u.clinicId) !== 'SELLER') throw new MarketError('Só o vendedor informa o envio.', 403)
  if (o.status !== 'PAGO_RETIDO') throw new MarketError('O envio só pode ser informado depois do pagamento retido.')
  const code = t(tracking, 60)
  if (code.length < 4) throw new MarketError('Informe o código de rastreio.')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'ENVIADO', trackingCode: code, shippedAt: new Date(), timeline: push(o.timeline, 'ENVIADO', u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Mercadoria enviada: ${row.title}`, orderLines(row, [`Código de rastreio: ${code}`, 'COMPRADOR: ao receber, confirme o recebimento no sistema (ou abra uma disputa se algo estiver errado).']))
  return row
}
export async function confirmDelivery(u: { id: string; clinicId: string }, id: string) {
  const o = await loadOrder(id)
  if (side(o, u.clinicId) !== 'BUYER') throw new MarketError('Só o comprador confirma o recebimento.', 403)
  if (o.status !== 'ENVIADO') throw new MarketError('A confirmação só vale depois do envio.')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'ENTREGA_CONFIRMADA', buyerConfirmedAt: new Date(), timeline: push(o.timeline, 'ENTREGA_CONFIRMADA', u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Entrega confirmada: ${row.title}`, orderLines(row, ['O CompletoDonto vai conferir os dados das duas partes e liberar o valor ao vendedor.']))
  return row
}
export async function dispute(u: { id: string; clinicId: string }, id: string, note: unknown) {
  const o = await loadOrder(id)
  if (!side(o, u.clinicId)) throw new MarketError('Pedido não encontrado.', 404)
  if (!['PAGO_RETIDO', 'ENVIADO', 'ENTREGA_CONFIRMADA'].includes(o.status)) throw new MarketError('Não há o que contestar neste momento.')
  const n = t(note, 1000)
  if (n.length < 10) throw new MarketError('Explique o problema (mínimo 10 letras).')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'DISPUTA', disputeNote: n, timeline: push(o.timeline, `DISPUTA_ABERTA_${side(o, u.clinicId)}`, u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Disputa aberta: ${row.title}`, orderLines(row, [`Motivo: ${n}`, 'O valor continua retido até a análise do CompletoDonto.']))
  return row
}
export async function cancelOrder(u: { id: string; clinicId: string }, id: string) {
  const o = await loadOrder(id)
  if (!side(o, u.clinicId)) throw new MarketError('Pedido não encontrado.', 404)
  if (!['AGUARDANDO_ACEITE', 'AGUARDANDO_PAGAMENTO'].includes(o.status)) throw new MarketError('Depois do pagamento só dá para abrir uma disputa.')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'CANCELADO', timeline: push(o.timeline, 'CANCELADO', u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Pedido cancelado: ${row.title}`, orderLines(row))
  return row
}
// Só administrador da plataforma. Libera apenas com TUDO conferido.
export async function release(u: { id: string; clinicId: string }, id: string) {
  if (!isAdminClinic(u.clinicId)) throw new MarketError('Somente a administração do CompletoDonto libera valores.', 403)
  const o = await loadOrder(id)
  if (o.status !== 'ENTREGA_CONFIRMADA' || !o.paidAt || !o.shippedAt || !o.trackingCode || !o.buyerConfirmedAt || !o.buyerAcceptedAt || !o.sellerAcceptedAt || !validDoc(o.buyerDoc) || !validDoc(o.sellerDoc)) throw new MarketError('Só libera com pagamento, envio, entrega confirmada, aceite dos termos e CPF/CNPJ dos dois lados.')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'LIBERADO', releasedAt: new Date(), releasedById: u.id, timeline: push(o.timeline, 'LIBERADO_AO_VENDEDOR', u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Valor liberado ao vendedor: ${row.title}`, orderLines(row, [`Repasse ao vendedor (${row.sellerName}, documento ${row.sellerDoc}): ${brl(row.sellerNetCents)}.`, 'Lembrete: a nota fiscal da venda é responsabilidade do vendedor. O CompletoDonto emite nota só da taxa de intermediação.']))
  return row
}
export async function refund(u: { id: string; clinicId: string }, id: string) {
  if (!isAdminClinic(u.clinicId)) throw new MarketError('Somente a administração do CompletoDonto devolve valores.', 403)
  const o = await loadOrder(id)
  if (o.status !== 'DISPUTA') throw new MarketError('Só devolve pedidos em disputa.')
  const row = await prisma.marketOrder.update({ where: { id }, data: { status: 'REEMBOLSADO', timeline: push(o.timeline, 'REEMBOLSADO_AO_COMPRADOR', u.id) } })
  await notify([row.buyerClinicId, row.sellerClinicId], `Valor devolvido ao comprador: ${row.title}`, orderLines(row, ['A devolução é feita pelo Mercado Pago na forma de pagamento original.']))
  return row
}

// ---------- empregos ----------
export async function saveProfile(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  await requireAccess(u.clinicId)
  const role = t(b.role, 20).toUpperCase()
  if (!ROLES.includes(role)) throw new MarketError('Escolha o cargo pretendido.')
  const name = t(b.name, 120), email = t(b.email, 160).toLowerCase(), whatsapp = digits(b.whatsapp)
  if (name.split(/\s+/).length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || whatsapp.length < 10) throw new MarketError('Informe nome completo, e-mail e WhatsApp com DDD.')
  if (b.consent !== true) throw new MarketError('É preciso autorizar a exibição do currículo para clínicas.')
  const city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (!city || state.length !== 2) throw new MarketError('Informe cidade e UF.')
  const data = { name, email, whatsapp, city, state, role, experience: t(b.experience, 600) || null, years: Math.min(60, Math.max(0, Math.round(Number(b.years) || 0))), council: t(b.council, 30) || null, availability: t(b.availability, 100) || null, visible: b.visible !== false }
  const cur = await prisma.marketJobProfile.findFirst({ where: { clinicId: u.clinicId, userId: u.id } })
  const row = cur ? await prisma.marketJobProfile.update({ where: { id: cur.id }, data }) : await prisma.marketJobProfile.create({ data: { ...data, clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id } })
  await sendMail(email, 'Seu currículo no Mercado CompletoDonto', [`Olá, ${name.split(' ')[0]}!`, '', `Seu currículo para ${role} em ${city}/${state} está ${data.visible ? 'visível para clínicas' : 'oculto'}.`, 'Seu e-mail e WhatsApp só são mostrados quando uma clínica pede o contato, e você é avisado.', '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
  await sendMail(OWNER_EMAIL, `[Cópia] Novo currículo: ${role} em ${city}/${state}`, [`Nome: ${name}`, `Cargo: ${role}`, `Local: ${city}/${state}`, `E-mail: ${email}`].join('\n')).catch(() => false)
  return row
}
export async function myProfile(u: { id: string; clinicId: string }) { return prisma.marketJobProfile.findFirst({ where: { clinicId: u.clinicId, userId: u.id } }) }
export async function listProfiles(u: { clinicId: string }, q: any) {
  await requireAccess(u.clinicId)
  const where: any = { visible: true }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobProfile.findMany({ where, orderBy: { updatedAt: 'desc' }, take: 100 })
  return rows.map((p) => ({ id: p.id, firstName: p.name.split(' ')[0], role: p.role, city: p.city, state: p.state, years: p.years, council: p.council, availability: p.availability, experience: p.experience }))
}
// Contato só abre por pedido explícito; o candidato é avisado (com cópia ao dono).
export async function requestProfileContact(u: { id: string; clinicId: string }, id: string) {
  await requireAccess(u.clinicId)
  const p = await prisma.marketJobProfile.findFirst({ where: { id, visible: true } })
  if (!p) throw new MarketError('Currículo não encontrado.', 404)
  const c = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true } })
  const who = c?.displayName || c?.name || 'Uma clínica'
  await sendMail(p.email, `${who} quer falar com você`, [`Olá, ${p.name.split(' ')[0]}!`, '', `${who} abriu seu contato no Mercado CompletoDonto (cargo: ${p.role}).`, 'Ela poderá chamar você no WhatsApp. Se não quiser mais receber contatos, oculte seu currículo no sistema.', '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
  await sendMail(OWNER_EMAIL, `[Cópia] Contato de currículo aberto por ${who}`, [`Candidato: ${p.name} (${p.role}, ${p.city}/${p.state})`, `Clínica: ${who}`].join('\n')).catch(() => false)
  return { name: p.name, whatsapp: p.whatsapp, email: p.email }
}
export async function createOpening(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  await requireAccess(u.clinicId)
  const role = t(b.role, 20).toUpperCase()
  if (!ROLES.includes(role)) throw new MarketError('Escolha o cargo da vaga.')
  const title = t(b.title, 120), description = t(b.description, 2000), city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (title.length < 4 || description.length < 20 || !city || state.length !== 2) throw new MarketError('Preencha título, descrição, cidade e UF.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, email: true } })
  const row = await prisma.marketJobOpening.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, role, title, description, city, state, contract: t(b.contract, 15) || null, contactName: clinic?.displayName || clinic?.name || 'Clínica', contactEmail: t(b.contactEmail, 160) || clinic?.email || '' } })
  await notify([u.clinicId], `Vaga publicada: ${title}`, [`Vaga: ${title} (${role})`, `Local: ${city}/${state}`, 'Você receberá um e-mail a cada candidatura.'])
  return row
}
export async function listOpenings(u: { clinicId: string }, q: any) {
  await requireAccess(u.clinicId)
  const where: any = { status: 'ABERTA' }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobOpening.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((o) => ({ id: o.id, role: o.role, title: o.title, description: o.description, city: o.city, state: o.state, contract: o.contract, contactName: o.contactName, createdAt: o.createdAt, mine: o.clinicId === u.clinicId }))
}
export async function applyToOpening(u: { id: string; clinicId: string }, id: string) {
  await requireAccess(u.clinicId)
  const o = await prisma.marketJobOpening.findFirst({ where: { id, status: 'ABERTA' } })
  if (!o) throw new MarketError('Vaga não encontrada.', 404)
  const p = await myProfile(u)
  if (!p) throw new MarketError('Crie seu currículo simplificado antes de se candidatar.')
  const to = (o.contactEmail || '').trim().toLowerCase() || (await adminEmail(o.clinicId))?.email
  if (to) await sendMail(to, `Nova candidatura: ${o.title}`, [`Vaga: ${o.title}`, '', `Candidato: ${p.name}`, `Cargo pretendido: ${p.role}`, `Local: ${p.city}/${p.state}`, `Experiência: ${p.years} ano(s). ${p.experience || ''}`, p.council ? `Conselho: ${p.council}` : '', `WhatsApp: ${p.whatsapp}`, `E-mail: ${p.email}`, '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
  await sendMail(p.email, `Candidatura enviada: ${o.title}`, `Sua candidatura para "${o.title}" (${o.contactName}) foi enviada.\n\nMercado CompletoDonto`).catch(() => false)
  await sendMail(OWNER_EMAIL, `[Cópia] Candidatura: ${o.title}`, [`Candidato: ${p.name} (${p.role})`, `Vaga: ${o.title} — ${o.contactName}`, `Avisado: ${to || '(sem e-mail)'}`].join('\n')).catch(() => false)
  return { ok: true }
}

// ---------- acompanhamento por e-mail (diário, a partir das 9h de Brasília) ----------
// Lembra as partes de pedidos parados e avisa o dono de disputas. Um lembrete por pedido e situação a cada 2 dias.
export async function processMarket(now = new Date()) {
  if (new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return { sent: 0 }
  const today = brtDay(now)
  const open = await prisma.marketOrder.findMany({ where: { status: { in: ['AGUARDANDO_ACEITE', 'AGUARDANDO_PAGAMENTO', 'PAGO_RETIDO', 'ENVIADO', 'ENTREGA_CONFIRMADA', 'DISPUTA'] } }, take: 300 })
  let sent = 0
  for (const o of open) {
    const tl: any[] = Array.isArray(o.timeline) ? (o.timeline as any[]) : []
    const last = [...tl].reverse().find((e) => e.ev === `LEMBRETE_${o.status}`)
    const since = (ts: Date | null) => (ts ? (now.getTime() - ts.getTime()) / 86400000 : (now.getTime() - o.updatedAt.getTime()) / 86400000)
    if (last && (now.getTime() - new Date(last.at).getTime()) / 86400000 < 2) continue
    if (since(o.updatedAt) < 1) continue
    const msg: Record<string, [string[], string]> = {
      AGUARDANDO_ACEITE: [[o.buyerClinicId, o.sellerClinicId], 'Falta aceitar os termos para o pagamento ser aberto.'],
      AGUARDANDO_PAGAMENTO: [[o.buyerClinicId], `COMPRADOR: o pagamento ainda não foi feito. ${o.paymentUrl ? 'Link: ' + o.paymentUrl : ''}`],
      PAGO_RETIDO: [[o.sellerClinicId], 'VENDEDOR: o pagamento está retido. Envie a mercadoria e informe o código de rastreio.'],
      ENVIADO: [[o.buyerClinicId], 'COMPRADOR: recebeu a mercadoria? Confirme no sistema ou abra uma disputa.'],
      ENTREGA_CONFIRMADA: [[o.buyerClinicId, o.sellerClinicId], 'Entrega confirmada. O CompletoDonto está conferindo os dados para liberar o valor ao vendedor.'],
      DISPUTA: [[o.buyerClinicId, o.sellerClinicId], `Disputa em análise. Motivo: ${o.disputeNote || '-'}`],
    }
    const [to, line] = msg[o.status]
    await notify(to, `Lembrete do pedido: ${o.title}`, orderLines(o, [line]))
    await prisma.marketOrder.update({ where: { id: o.id }, data: { timeline: push(o.timeline, `LEMBRETE_${o.status}`, today) as any } })
    sent++
  }
  return { sent }
}
