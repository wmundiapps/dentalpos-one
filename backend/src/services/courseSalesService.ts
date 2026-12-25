import { prisma } from '../lib/prisma'
import { call } from './platformBillingService'
import { sendMail } from './followUpService'
import { writeAudit } from './auditService'
import { validDoc } from './marketService'

// Cursos pagos (decisão do Robson, 25/12/2026): vitrine pública só com banner e descrição; quem clica cai na área de compra
// (nome, e-mail, CPF/CNPJ, WhatsApp, anti-robô). Checkout: Asaas da WMundi (padrão) ou um link externo por curso
// (Mercado Pago, Stripe, Hotmart), escolhido no cadastro do curso. O link do conteúdo só sai por e-mail depois do pagamento.
// Só vendem cursos as clínicas de COURSE_SALES_CLINIC_IDS (padrão: Clínica Ravel e a conta de teste do Robson).
const OWNER_EMAIL = 'contato@dentalpos.com.br'
export class CourseError extends Error { constructor(message: string, public status = 400) { super(message) } }
const sellers = () => String(process.env.COURSE_SALES_CLINIC_IDS || 'cmu2rt54z0001nta95jn2544c,cmu3c94uw0001n3be855rxf1b').split(',').map((v) => v.trim()).filter(Boolean)
const t = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const saleWhere = () => ({ publicSale: true, isActive: true, clinicId: { in: sellers() } })
const card = (c: any) => ({ id: c.id, name: c.name, category: c.category, workloadHours: c.workloadHours, headline: c.headline, description: c.description, bannerUrl: c.bannerUrl, price: Number(c.price) })

export async function publicCourses() {
  const rows = await prisma.academicCourse.findMany({ where: saleWhere(), orderBy: { name: 'asc' }, take: 50 })
  return rows.map(card)
}

export async function startCheckout(id: string, b: any) {
  const course = await prisma.academicCourse.findFirst({ where: { id, ...saleWhere() } })
  if (!course) throw new CourseError('Curso não encontrado.', 404)
  if (b?.ack !== true) throw new CourseError('Marque que você leu e concorda com as condições da compra.')
  // Link externo escolhido para este curso (Mercado Pago, Stripe, Hotmart...): só repassa.
  if (course.checkoutUrl) return { url: course.checkoutUrl, external: true }
  const name = t(b.name, 120), email = t(b.email, 120).toLowerCase(), whatsapp = t(b.whatsapp, 20).replace(/\D/g, '')
  const document = validDoc(b.document)
  if (name.split(/\s+/).length < 2) throw new CourseError('Informe seu nome completo.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CourseError('Informe um e-mail válido.')
  if (!document) throw new CourseError('Informe um CPF ou CNPJ válido.')
  const value = Number(course.price)
  if (!(value > 0)) throw new CourseError('Este curso não está disponível para compra agora.', 409)
  const order = await prisma.courseOrder.create({ data: { courseId: course.id, clinicId: course.clinicId, buyerName: name, buyerEmail: email, buyerWhatsapp: whatsapp || null, buyerDocument: document, valueCents: Math.round(value * 100), source: [t(b.utm_source, 40), t(b.utm_campaign, 60)].filter(Boolean).join(' / ') || null } })
  try {
    const found = await call(`/customers?cpfCnpj=${document}`)
    const customer = found?.data?.[0]?.id || (await call('/customers', { method: 'POST', body: JSON.stringify({ name, email, cpfCnpj: document, mobilePhone: whatsapp || undefined, externalReference: `coursebuyer:${document}` }) })).id
    const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    const pay = await call('/payments', { method: 'POST', body: JSON.stringify({ customer, billingType: 'UNDEFINED', value, dueDate: due, description: `Curso ${course.name}`, externalReference: `course:${order.id}` }) })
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
  await sendMail(OWNER_EMAIL, `[Cursos] Venda confirmada: ${course?.name || order.courseId}`, [`Aluno: ${order.buyerName} (${order.buyerEmail}, ${order.buyerWhatsapp || '-'})`, `Valor: ${brl(order.valueCents / 100)}`, `Origem: ${order.source || 'direto / painel'}`, course?.accessUrl ? 'O link do conteúdo foi enviado ao aluno.' : 'ATENÇÃO: o curso não tem link de conteúdo cadastrado. Envie o acesso ao aluno.'].join('\n')).catch(() => false)
  return { handled: true }
}
