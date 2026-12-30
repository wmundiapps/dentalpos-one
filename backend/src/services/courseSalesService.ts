import { prisma } from '../lib/prisma'
import { call } from './platformBillingService'
import { sendMail } from './followUpService'
import { writeAudit } from './auditService'
import { validDoc } from './marketService'
import { assertAcceptableEmail } from '../lib/signupGuard'
import jwt from 'jsonwebtoken'
import { jwtSecret } from '../controllers/authController'

// Cursos pagos (decisão do Robson, 25/12/2026): vitrine pública só com banner e descrição; quem clica cai na área de compra
// (nome, e-mail, CPF/CNPJ, WhatsApp, anti-robô). Checkout: Asaas da WMundi (padrão) ou um link externo por curso
// (Mercado Pago, Stripe, Hotmart), escolhido no cadastro do curso. O link do conteúdo só sai por e-mail depois do pagamento.
// Marketplace (decisão do Robson, 25/12/2026): qualquer clínica pode vender curso. O autor fica com 80% do valor LÍQUIDO e o CompletoDonto com 20%,
// pelo split do Asaas: o autor cadastra a carteira (walletId) da conta Asaas dele; a cobrança sai na conta da WMundi com `split` de 80% para essa carteira.
// Segurança: o vendedor precisa ser aprovado uma vez pelo dono (link por e-mail) e não pode usar checkout externo (o split só existe no Asaas).
// As clínicas de COURSE_OWN_CLINIC_IDS (padrão: Clínica Ravel e a conta de teste do Robson) são da casa: ficam com 100%, sem split.
const OWNER_EMAIL = 'contato@dentalpos.com.br'
export class CourseError extends Error { constructor(message: string, public status = 400) { super(message) } }
const ownIds = () => String(process.env.COURSE_OWN_CLINIC_IDS || 'cmu2rt54z0001nta95jn2544c,cmu3c94uw0001n3be855rxf1b').split(',').map((v) => v.trim()).filter(Boolean)
export const AUTHOR_PERCENT = 80
const KEY = 'COURSE_PAYOUT'
type Payout = { walletId?: string; approved?: boolean; requestedAt?: string; approvedAt?: string }
async function payouts() {
  const rows = await prisma.tenantFeatureFlag.findMany({ where: { key: KEY, enabled: true }, select: { clinicId: true, metadata: true } })
  const m = new Map<string, Payout>()
  for (const r of rows) m.set(r.clinicId, (r.metadata || {}) as Payout)
  return m
}
async function sellerIds() { const p = await payouts(); return [...ownIds(), ...[...p].filter(([, v]) => v.approved && v.walletId).map(([k]) => k)] }
const t = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const saleWhere = async () => ({ publicSale: true, isActive: true, clinicId: { in: await sellerIds() } })
const card = (c: any) => ({ id: c.id, name: c.name, category: c.category, workloadHours: c.workloadHours, headline: c.headline, description: c.description, bannerUrl: c.bannerUrl, price: Number(c.price) })

export async function publicCourses() {
  const rows = await prisma.academicCourse.findMany({ where: await saleWhere(), orderBy: { name: 'asc' }, take: 50 })
  return rows.map(card)
}

export async function startCheckout(id: string, b: any) {
  const course = await prisma.academicCourse.findFirst({ where: { id, ...(await saleWhere()) } })
  if (!course) throw new CourseError('Curso não encontrado.', 404)
  if (b?.ack !== true) throw new CourseError('Marque que você leu e concorda com as condições da compra.')
  // Link externo escolhido para este curso (Mercado Pago, Stripe, Hotmart...): só repassa.
  const own = ownIds().includes(course.clinicId)
  if (course.checkoutUrl && own) return { url: course.checkoutUrl, external: true }
  const wallet = own ? null : (await payouts()).get(course.clinicId)?.walletId
  if (!own && !wallet) throw new CourseError('Este curso não está disponível para compra agora.', 409)
  const name = t(b.name, 120), email = t(b.email, 120).toLowerCase(), whatsapp = t(b.whatsapp, 20).replace(/\D/g, '')
  const document = validDoc(b.document)
  if (name.split(/\s+/).length < 2) throw new CourseError('Informe seu nome completo.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CourseError('Informe um e-mail válido.')
  if (!document) throw new CourseError('Informe um CPF ou CNPJ válido.')
  await assertAcceptableEmail(email).catch((e) => { throw new CourseError(e.message) }) // nada vai ao Asaas com e-mail falso
  const value = Number(course.price)
  if (!(value > 0)) throw new CourseError('Este curso não está disponível para compra agora.', 409)
  const order = await prisma.courseOrder.create({ data: { courseId: course.id, clinicId: course.clinicId, buyerName: name, buyerEmail: email, buyerWhatsapp: whatsapp || null, buyerDocument: document, valueCents: Math.round(value * 100), source: [t(b.utm_source, 40), t(b.utm_campaign, 60)].filter(Boolean).join(' / ') || null } })
  try {
    const found = await call(`/customers?cpfCnpj=${document}`)
    const customer = found?.data?.[0]?.id || (await call('/customers', { method: 'POST', body: JSON.stringify({ name, email, cpfCnpj: document, mobilePhone: whatsapp || undefined, externalReference: `coursebuyer:${document}` }) })).id
    const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    const pay = await call('/payments', { method: 'POST', body: JSON.stringify({ customer, billingType: 'UNDEFINED', value, dueDate: due, description: `Curso ${course.name}`, externalReference: `course:${order.id}`, ...(wallet ? { split: [{ walletId: wallet, percentualValue: AUTHOR_PERCENT }] } : {}) }) })
    await prisma.courseOrder.update({ where: { id: order.id }, data: { asaasPaymentId: String(pay.id || '') || null } })
    await writeAudit({ clinicId: course.clinicId, tenantId: 'PUBLICO', module: 'CURSOS', action: 'PEDIDO', entityType: 'CourseOrder', entityId: order.id, summary: `Pedido do curso ${course.name} (${brl(value)})` } as any).catch(() => undefined)
    return { url: String(pay.invoiceUrl || ''), external: false, value }
  } catch (e) {
    console.error('Cursos checkout:', e instanceof Error ? e.message : e)
    throw new CourseError('Não foi possível gerar o pagamento agora. Tente de novo em alguns minutos.', 502)
  }
}

// Webhook do Asaas (pagamento `course:<pedido>` confirmado). Idempotente: o link do conteúdo sai uma única vez.
export async function confirmPayment(payment: any) {
  const orderId = String(payment?.externalReference || '').slice(7)
  const order = await prisma.courseOrder.findUnique({ where: { id: orderId } })
  if (!order) return { handled: false, reason: 'PEDIDO_NAO_ENCONTRADO' }
  const claimed = await prisma.courseOrder.updateMany({ where: { id: order.id, accessSentAt: null }, data: { status: 'PAGO', paidAt: new Date(), accessSentAt: new Date() } })
  if (claimed.count === 0) return { handled: true, repetido: true }
  const course = await prisma.academicCourse.findUnique({ where: { id: order.courseId } })
  const lines = course?.accessUrl
    ? [`Olá, ${order.buyerName}!`, '', `Recebemos o seu pagamento de ${brl(order.valueCents / 100)}. Obrigado!`, `Seu acesso ao curso ${course.name}:`, course.accessUrl, '', 'Guarde este e-mail. Qualquer dúvida, responda esta mensagem.']
    : [`Olá, ${order.buyerName}!`, '', `Recebemos o seu pagamento de ${brl(order.valueCents / 100)} do curso ${course?.name || ''}. Obrigado!`, 'Em breve você receberá por e-mail as orientações de acesso. Qualquer dúvida, responda esta mensagem.']
  await sendMail(order.buyerEmail, `Pagamento confirmado: ${course?.name || 'seu curso'}`, lines.join('\n')).catch(() => false)
  if (course && !ownIds().includes(course.clinicId)) {
    const admin = await prisma.user.findFirst({ where: { clinicId: course.clinicId, role: 'ADMIN', isActive: true }, select: { email: true }, orderBy: { createdAt: 'asc' } })
    if (admin?.email) await sendMail(String(admin.email), `Venda do seu curso: ${course.name}`, [`Você vendeu o curso ${course.name} para ${order.buyerName}.`, `Valor pago: ${brl(order.valueCents / 100)}. Sua parte: ${AUTHOR_PERCENT}% do valor líquido (depois das taxas do Asaas), repassada direto para a sua carteira Asaas.`, 'O link do conteúdo já foi enviado ao aluno.'].join('\n')).catch(() => false)
  }
  await sendMail(OWNER_EMAIL, `[Cursos] Venda confirmada: ${course?.name || order.courseId}`, [`Aluno: ${order.buyerName} (${order.buyerEmail}, ${order.buyerWhatsapp || '-'})`, `Valor: ${brl(order.valueCents / 100)}`, `Origem: ${order.source || 'direto / painel'}`, course?.accessUrl ? 'O link do conteúdo foi enviado ao aluno.' : 'ATENÇÃO: o curso não tem link de conteúdo cadastrado. Envie o acesso ao aluno.'].join('\n')).catch(() => false)
  return { handled: true }
}

// ---------- vendedores (autores) ----------
const WALLET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const API_PUBLIC = process.env.MARKET_API_URL || 'https://api.completodonto.com.br/api'
const sellerToken = (clinicId: string) => jwt.sign({ k: 'course-seller', clinicId }, jwtSecret(), { expiresIn: '30d' })
export async function sellerStatus(clinicId: string) {
  const own = ownIds().includes(clinicId)
  const p = (await payouts()).get(clinicId) || {}
  return { own, percent: AUTHOR_PERCENT, walletId: p.walletId || '', approved: own || Boolean(p.approved && p.walletId) }
}
export async function saveSeller(u: { clinicId: string; tenantId: string }, b: any) {
  if (ownIds().includes(u.clinicId)) return sellerStatus(u.clinicId)
  const walletId = t(b?.walletId, 60)
  if (!WALLET.test(walletId)) throw new CourseError('O ID da carteira Asaas tem o formato 00000000-0000-0000-0000-000000000000. Copie no Asaas, em Integrações.')
  if (b?.ack !== true) throw new CourseError('Marque que você leu e aceita a divisão: 80% do valor líquido para você e 20% para o CompletoDonto.')
  const cur = (await payouts()).get(u.clinicId) || {}
  const changed = cur.walletId !== walletId
  const meta: Payout = { walletId, approved: changed ? false : Boolean(cur.approved), requestedAt: new Date().toISOString(), approvedAt: changed ? undefined : cur.approvedAt }
  await prisma.tenantFeatureFlag.upsert({ where: { clinicId_key: { clinicId: u.clinicId, key: KEY } }, update: { enabled: true, metadata: meta as any }, create: { clinicId: u.clinicId, tenantId: u.tenantId, key: KEY, enabled: true, rolloutStage: 'GA', metadata: meta as any } })
  if (!meta.approved) {
    const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, cnpj: true, email: true } })
    await sendMail(OWNER_EMAIL, `[APROVAR] Autor de cursos: ${clinic?.displayName || clinic?.name}`, [`Clínica: ${clinic?.displayName || clinic?.name} (${u.clinicId})`, `CNPJ/CPF: ${clinic?.cnpj || '-'} — e-mail: ${clinic?.email || '-'}`, `Carteira Asaas informada: ${walletId}`, `Combinado: ${AUTHOR_PERCENT}% do valor líquido para o autor, 20% para o CompletoDonto.`, '', 'Para aprovar ou recusar, abra o link e confirme:', `${API_PUBLIC}/public/courses/seller-review?t=${encodeURIComponent(sellerToken(u.clinicId))}`].join('\n')).catch(() => false)
  }
  return sellerStatus(u.clinicId)
}
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
function readSeller(token: unknown) {
  try { const p = jwt.verify(String(token || ''), jwtSecret()) as { k?: string; clinicId?: string }; if (p.k === 'course-seller' && p.clinicId) return p.clinicId } catch { /* expirado */ }
  return null
}
export async function sellerReviewPage(token: unknown) {
  const id = readSeller(token); if (!id) return '<p>Link inválido ou expirado.</p>'
  const clinic = await prisma.clinic.findUnique({ where: { id }, select: { name: true, displayName: true, cnpj: true } })
  const p = (await payouts()).get(id)
  if (!clinic || !p?.walletId) return '<p>Autor não encontrado.</p>'
  const f = (a: string, label: string, color: string) => `<form method="post" action="${API_PUBLIC}/public/courses/seller-review" style="display:inline"><input type="hidden" name="t" value="${esc(token)}"><input type="hidden" name="a" value="${a}"><button style="padding:14px 22px;font-size:18px;color:#fff;background:${color};border:0;border-radius:8px;margin:6px">${label}</button></form>`
  return `<h2>Autor de cursos — revisão</h2><pre style="white-space:pre-wrap;font-size:16px">${esc(`${clinic.displayName || clinic.name} — ${clinic.cnpj || 'sem CNPJ'}\nCarteira Asaas: ${p.walletId}\nSituação: ${p.approved ? 'aprovado' : 'aguardando'}`)}</pre>${f('approve', 'APROVAR', '#2e7d32')}${f('reject', 'RECUSAR / TIRAR DO AR', '#c62828')}`
}
export async function sellerReviewApply(token: unknown, action: unknown) {
  const id = readSeller(token); if (!id) return 'Link inválido ou expirado.'
  if (action !== 'approve' && action !== 'reject') return 'Ação inválida.'
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: id, key: KEY } } })
  if (!row) return 'Autor não encontrado.'
  const ok = action === 'approve'
  await prisma.tenantFeatureFlag.update({ where: { id: row.id }, data: { metadata: { ...((row.metadata || {}) as object), approved: ok, approvedAt: ok ? new Date().toISOString() : undefined } as any } })
  const admin = await prisma.user.findFirst({ where: { clinicId: id, role: 'ADMIN', isActive: true }, select: { email: true }, orderBy: { createdAt: 'asc' } })
  if (admin?.email) await sendMail(String(admin.email), ok ? 'Você já pode vender cursos no CompletoDonto' : 'Seu cadastro de autor de cursos não foi aprovado', [ok ? 'Seu cadastro de autor foi aprovado. Em Acadêmico > Cursos, ligue "Vender na vitrine pública" nos seus cursos.' : 'Seu cadastro de autor não foi aprovado. Em caso de dúvida, responda este e-mail.'].join('\n')).catch(() => false)
  return ok ? 'Autor APROVADO. As vendas dele já saem com a divisão 80/20.' : 'Autor RECUSADO. Os cursos dele saíram da vitrine.'
}
