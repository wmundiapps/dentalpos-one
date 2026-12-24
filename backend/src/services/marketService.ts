import { prisma } from '../lib/prisma'
import { brtDay, sendMail as rawSend } from './followUpService'
import { writeAudit } from './auditService'
import { call, ensureCustomer } from './platformBillingService'

// Mercado CompletoDonto (decisão do Robson, 23/12/2026): classificados de consultório (venda e locação) e banco de empregos.
// SEM marketplace, SEM retenção de pagamento e SEM comissão: só a assinatura.
//   Semestral R$ 100 (6 meses) ou anual R$ 190 (uma vez só). Cada mês: até 2 anúncios e 2 vagas.
//   Assinante do CompletoDonto (status ATIVA) paga 50% (R$ 50 ou R$ 95).
// O plano fica na flag MARKET_ACCESS (metadata: until, plan, paymentIds, ...), sem tabela nova.
// A cobrança é um pagamento avulso no Asaas (Pix, boleto ou cartão) com externalReference `mkt:<clinicId>:<PLANO>`;
// o webhook da plataforma chama `activateFromPayment` quando o Asaas confirma.

export const OWNER_EMAIL = 'contato@dentalpos.com.br'
export const WARNING = 'ATENÇÃO: o CompletoDonto NÃO COBRA, NÃO PEDE TAXA, NÃO INTERMEDIA e NÃO SE RESPONSABILIZA por anúncios, vagas, currículos ou negociações. Nunca pague nada adiantado nem envie dinheiro para quem você não conhece. Desconfie de pedidos de pagamento, taxa ou depósito. Em caso de suspeita, avise contato@dentalpos.com.br.'
// Todo e-mail do Mercado leva o aviso.
const sendMail = (to: string, subject: string, body: string) => rawSend(to, subject, `${body}\n\n---\n${WARNING}`)
const needAck = (b: any) => { if (b?.ack !== true) throw new MarketError('Leia o aviso e marque que está ciente: o CompletoDonto não cobra, não pede taxa, não intermedia e não se responsabiliza.') }
const DAILY_CONTACTS = 10
export const PLANS = { SEMESTRAL: { months: 6, price: 100, label: 'Semestral (6 meses)' }, ANUAL: { months: 12, price: 190, label: 'Anual (12 meses)' } } as const
export const SUBSCRIBER_DISCOUNT = 0.5
export const MONTHLY_ADS = 2
export const MONTHLY_JOBS = 2
export const ROLES = ['AUXILIAR', 'DENTISTA', 'PROTETICO', 'MARKETING', 'ADMINISTRACAO', 'CONTABILIDADE']
const KEY = 'MARKET_ACCESS'

export class MarketError extends Error { constructor(message: string, public status = 400) { super(message) } }
const t = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)
const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '')
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dmy = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10).split('-').reverse().join('/')
const monthStartBR = (now = new Date()) => { const b = new Date(now.getTime() - 3 * 3600000); return new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 1, 3)) }

export function validDoc(raw: unknown) {
  const d = digits(raw)
  if (d.length !== 11 && d.length !== 14) return null
  if (/^(\d)\1+$/.test(d)) return null
  return d
}

// ---------- plano e preços ----------
type Meta = { until?: string; plan?: string; paidAt?: string; paymentIds?: string[]; renewalNoticeFor?: string; announced?: boolean }
async function loadMeta(clinicId: string): Promise<{ enabled: boolean; meta: Meta }> {
  const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: KEY } } }).catch(() => null)
  return { enabled: Boolean(f?.enabled), meta: (f?.metadata || {}) as Meta }
}
async function saveMeta(clinicId: string, tenantId: string, meta: Meta, enabled = true) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: KEY } },
    update: { enabled, metadata: meta as never },
    create: { clinicId, tenantId, key: KEY, enabled, rolloutStage: 'GA', metadata: meta as never },
  })
}
export async function isSubscriber(clinicId: string) {
  const s = await prisma.platformSubscription.findUnique({ where: { clinicId }, select: { status: true } }).catch(() => null)
  return s?.status === 'ATIVA'
}
export async function prices(clinicId: string) {
  const disc = await isSubscriber(clinicId)
  const f = disc ? 1 - SUBSCRIBER_DISCOUNT : 1
  return { subscriberDiscount: disc, SEMESTRAL: Math.round(PLANS.SEMESTRAL.price * f * 100) / 100, ANUAL: Math.round(PLANS.ANUAL.price * f * 100) / 100 }
}
// Decisão de 23/12/2026: o Mercado é GRATUITO para quem usa o CompletoDonto (assinatura ATIVA ou teste de 30 dias vigente).
// Os planos pagos (semestral/anual) ficam para quem não tem conta de clínica ativa no CompletoDonto. A cota mensal (2+2) vale para todos.
export async function hasFreeAccess(clinicId: string) {
  const s = await prisma.platformSubscription.findUnique({ where: { clinicId }, select: { status: true, trialEndsAt: true, asaasSubscriptionId: true } }).catch(() => null)
  if (!s) return false
  if (s.status === 'ATIVA') return true
  return s.status === 'TESTE' && (Boolean(s.asaasSubscriptionId) || s.trialEndsAt.getTime() > Date.now())
}
export async function planOf(clinicId: string) {
  // Decisão final de 23/12/2026: gratuito para TODOS (assinantes e público geral). Cobrança desligada; só vale a cota mensal.
  return { active: true, until: null as Date | null, plan: 'GRATIS' as string | null }
}
async function legacyPlanOf(clinicId: string) {
  const { enabled, meta } = await loadMeta(clinicId)
  const until = meta.until ? new Date(meta.until) : null
  return { active: Boolean(enabled && until && until.getTime() > Date.now()), until, plan: meta.plan || null }
}
export async function usage(clinicId: string) {
  const from = monthStartBR()
  const [ads, jobs] = await Promise.all([
    prisma.marketListing.count({ where: { clinicId, createdAt: { gte: from } } }),
    prisma.marketJobOpening.count({ where: { clinicId, createdAt: { gte: from } } }),
  ])
  return { ads, jobs, adsLimit: MONTHLY_ADS, jobsLimit: MONTHLY_JOBS }
}
async function requirePlan(clinicId: string) {
  const p = await planOf(clinicId)
  if (!p.active) throw new MarketError('Para publicar e ver contatos, assine o plano do Mercado (semestral ou anual).', 403)
  return p
}

// ---------- e-mails: às partes, com cópia ao dono ----------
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

// ---------- visão geral e cobrança ----------
export async function overview(u: { clinicId: string }) {
  const [plan, pr, use] = await Promise.all([planOf(u.clinicId), prices(u.clinicId), usage(u.clinicId)])
  return { plan: { active: plan.active, until: plan.until?.toISOString() || null, plan: plan.plan }, prices: pr, usage: use, roles: ROLES, plans: PLANS }
}

export async function checkout(u: { clinicId: string }, b: any) {
  if (b) throw new MarketError('O Mercado é gratuito. Não há pagamento a fazer.', 410)
  const key = t(b.plan, 10).toUpperCase() as keyof typeof PLANS
  if (!PLANS[key]) throw new MarketError('Escolha o plano semestral ou anual.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { cnpj: true } })
  let doc = validDoc(clinic?.cnpj)
  if (!doc) {
    doc = validDoc(b.cpfCnpj)
    if (!doc) throw new MarketError('Informe o CPF ou CNPJ de quem vai pagar.')
    const dup = await prisma.clinic.findFirst({ where: { cnpj: doc, id: { not: u.clinicId } }, select: { id: true } })
    if (dup) throw new MarketError('Este CPF/CNPJ já está em outra conta. Fale com o suporte.', 409)
    await prisma.clinic.update({ where: { id: u.clinicId }, data: { cnpj: doc } })
  }
  const price = (await prices(u.clinicId))[key]
  const customer = await ensureCustomer(u.clinicId)
  const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  const pay = await call('/payments', {
    method: 'POST',
    body: JSON.stringify({ customer, billingType: 'UNDEFINED', value: price, dueDate: due, description: `Mercado CompletoDonto - ${PLANS[key].label}`, externalReference: `mkt:${u.clinicId}:${key}` }),
  })
  await notify([u.clinicId], `Pagamento do Mercado gerado: ${PLANS[key].label}`, [`Plano: ${PLANS[key].label}`, `Valor: ${brl(price)}`, 'Pague pelo link (Pix, boleto ou cartão). O acesso é liberado assim que o pagamento for confirmado.', pay.invoiceUrl ? `Link: ${pay.invoiceUrl}` : ''])
  return { url: String(pay.invoiceUrl || ''), value: price }
}

// Chamado pelo webhook da plataforma (Asaas) quando o pagamento `mkt:` é confirmado. Idempotente.
export async function activateFromPayment(payment: any) {
  const ref = String(payment?.externalReference || '')
  const [, clinicId, planKey] = ref.split(':')
  const plan = PLANS[planKey as keyof typeof PLANS]
  const paymentId = String(payment?.id || '')
  if (!clinicId || !plan || !paymentId) return { handled: false, reason: 'REFERENCIA_INVALIDA' }
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true, name: true } })
  if (!clinic) return { handled: false, reason: 'CLINICA_NAO_ENCONTRADA' }
  const { meta } = await loadMeta(clinicId)
  const ids = Array.isArray(meta.paymentIds) ? meta.paymentIds : []
  if (ids.includes(paymentId)) return { handled: true, repetido: true }
  const base = meta.until && new Date(meta.until).getTime() > Date.now() ? new Date(meta.until) : new Date()
  const until = new Date(base); until.setMonth(until.getMonth() + plan.months)
  await saveMeta(clinicId, clinic.tenantId, { ...meta, until: until.toISOString(), plan: planKey, paidAt: new Date().toISOString(), paymentIds: [...ids, paymentId].slice(-20) })
  await notify([clinicId], 'Mercado liberado: pagamento confirmado', [`Plano: ${plan.label}`, `Válido até ${dmy(until)}.`, `Por mês: até ${MONTHLY_ADS} anúncios de consultório e ${MONTHLY_JOBS} vagas de trabalho. Currículos e contatos liberados.`, 'Acesse pelo menu Mercado.'])
  return { handled: true }
}

// ---------- classificados de consultório ----------
const KINDS = ['CONSULTORIO_VENDA', 'CONSULTORIO_LOCACAO']

export async function createListing(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  needAck(b)
  await requirePlan(u.clinicId)
  const use = await usage(u.clinicId)
  if (use.ads >= MONTHLY_ADS) throw new MarketError(`Você já publicou os ${MONTHLY_ADS} anúncios deste mês. Eles voltam no mês que vem.`, 409)
  const kind = t(b.kind, 30)
  if (!KINDS.includes(kind)) throw new MarketError('Escolha venda ou locação de consultório.')
  const title = t(b.title, 120), description = t(b.description, 2000), city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (title.length < 5 || description.length < 20 || !city || state.length !== 2) throw new MarketError('Preencha título, descrição (mínimo 20 letras), cidade e UF.')
  const priceCents = Math.round(Number(String(b.price ?? '').replace(/\./g, '').replace(',', '.')) * 100)
  if (!(priceCents >= 100) || priceCents > 5_000_000_000) throw new MarketError('Informe um valor válido.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, phone: true } })
  const data: any = { clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, kind, title, description, city, state, priceCents, contactName: clinic?.displayName || clinic?.name || 'Anunciante', contactPhone: t(b.contactPhone, 25) || clinic?.phone || null }
  if (kind === 'CONSULTORIO_LOCACAO') { const r = t(b.rentUnit, 5).toUpperCase(); if (!['DIA', 'HORA', 'MES'].includes(r)) throw new MarketError('Informe se a locação é por dia, hora ou mês.'); data.rentUnit = r }
  const row = await prisma.marketListing.create({ data })
  await notify([u.clinicId], `Seu anúncio foi publicado: ${title}`, [`Anúncio: ${title}`, `Tipo: ${kind === 'CONSULTORIO_VENDA' ? 'Venda de consultório' : 'Locação de consultório'}`, `Valor: ${brl(priceCents / 100)}`, `Local: ${city}/${state}`, `Anúncios usados neste mês: ${use.ads + 1} de ${MONTHLY_ADS}.`])
  return row
}
const publicListing = (r: any, mine: boolean) => ({ id: r.id, kind: r.kind, title: r.title, description: r.description, city: r.city, state: r.state, priceCents: r.priceCents, rentUnit: r.rentUnit, status: r.status, contactName: r.contactName, contactPhone: mine ? r.contactPhone : null, createdAt: r.createdAt, mine })

// Ver os anúncios é livre para quem está logado; publicar exige o plano.
export async function listListings(u: { clinicId: string }, q: any) {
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
// Telefone do anunciante só abre com o aviso aceito; fica registrado e o CompletoDonto recebe e-mail.
export async function requestListingContact(u: { id: string; clinicId: string; tenantId: string; email?: string }, id: string, b: any) {
  needAck(b)
  const l = await prisma.marketListing.findFirst({ where: { id, status: 'ATIVO' } })
  if (!l) throw new MarketError('Anúncio não encontrado.', 404)
  const since = new Date(Date.now() - 24 * 3600000)
  const today = await prisma.auditLog.count({ where: { clinicId: u.clinicId, module: 'MERCADO', action: 'CONTATO_ANUNCIO', createdAt: { gte: since } } }).catch(() => 0)
  if (today >= DAILY_CONTACTS) throw new MarketError(`Limite de ${DAILY_CONTACTS} contatos por dia atingido. Tente amanhã.`, 429)
  const c = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, email: true, phone: true } })
  const who = c?.displayName || c?.name || 'Uma clínica'
  await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'MERCADO', action: 'CONTATO_ANUNCIO', entityType: 'MarketListing', entityId: l.id, summary: `${who} abriu o contato do anúncio "${l.title}"`, metadata: { ciente: true, solicitante: u.email || null } })
  await sendMail(OWNER_EMAIL, `[Acompanhamento] Contato de anúncio aberto: ${l.title}`, [`Anúncio: ${l.title} (${l.city}/${l.state})`, `Anunciante: ${l.contactName}`, `Quem abriu: ${who} (${c?.email || '-'}, ${c?.phone || '-'}), usuário ${u.email || '-'}`, 'Confirmou ter lido o aviso.'].join('\n')).catch(() => false)
  return { contactName: l.contactName, contactPhone: l.contactPhone }
}
export async function setListingStatus(u: { clinicId: string }, id: string, status: string) {
  if (!['ATIVO', 'PAUSADO', 'VENDIDO', 'REMOVIDO'].includes(status)) throw new MarketError('Situação inválida.')
  const r = await prisma.marketListing.findFirst({ where: { id, clinicId: u.clinicId } })
  if (!r) throw new MarketError('Anúncio não encontrado.', 404)
  return prisma.marketListing.update({ where: { id }, data: { status } })
}

// ---------- empregos ----------
// Currículo é grátis para quem procura emprego. Ver currículos e contatos exige o plano.
export async function saveProfile(u: { id: string; clinicId: string; tenantId: string }, b: any) {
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
// Tela pública /empregos: candidato sem conta no sistema. Currículo guardado com clinicId 'PUBLICO' (sem vínculo com clínica).
const PUBLIC_ID = 'PUBLICO'
export async function savePublicProfile(b: any) {
  needAck(b)
  const role = t(b.role, 20).toUpperCase()
  if (!ROLES.includes(role)) throw new MarketError('Escolha o cargo pretendido.')
  const name = t(b.name, 120), email = t(b.email, 160).toLowerCase(), whatsapp = digits(b.whatsapp)
  if (name.split(/\s+/).length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || whatsapp.length < 10) throw new MarketError('Informe nome completo, e-mail e WhatsApp com DDD.')
  if (b.consent !== true) throw new MarketError('É preciso autorizar a exibição do currículo para clínicas.')
  const city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (!city || state.length !== 2) throw new MarketError('Informe cidade e UF.')
  const data = { name, email, whatsapp, city, state, role, experience: t(b.experience, 600) || null, years: Math.min(60, Math.max(0, Math.round(Number(b.years) || 0))), council: t(b.council, 30) || null, availability: t(b.availability, 100) || null, visible: true }
  const cur = await prisma.marketJobProfile.findFirst({ where: { clinicId: PUBLIC_ID, email } })
  const row = cur ? await prisma.marketJobProfile.update({ where: { id: cur.id }, data }) : await prisma.marketJobProfile.create({ data: { ...data, clinicId: PUBLIC_ID, tenantId: PUBLIC_ID } })
  await sendMail(email, 'Seu currículo no Mercado CompletoDonto', [`Olá, ${name.split(' ')[0]}!`, '', `Recebemos seu currículo para ${role} em ${city}/${state}.`, 'Seu e-mail e WhatsApp só são mostrados a uma clínica quando ela pede o contato, e você é avisado.', 'Para não receber mais contatos, responda este e-mail com SAIR.', '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
  await sendMail(OWNER_EMAIL, `[Cópia] Novo currículo (tela pública): ${role} em ${city}/${state}`, [`Nome: ${name}`, `Cargo: ${role}`, `Local: ${city}/${state}`, `E-mail: ${email}`].join('\n')).catch(() => false)
  // Candidatura direta a uma vaga (opcional)
  const openingId = t(b.openingId, 60)
  if (openingId) {
    const o = await prisma.marketJobOpening.findFirst({ where: { id: openingId, status: 'ABERTA' } })
    if (o) {
      const to = (o.contactEmail || '').trim().toLowerCase() || (await adminEmail(o.clinicId))?.email
      if (to) await sendMail(to, `Nova candidatura: ${o.title}`, [`Vaga: ${o.title}`, '', `Candidato: ${name}`, `Cargo pretendido: ${role}`, `Local: ${city}/${state}`, `Experiência: ${data.years} ano(s). ${data.experience || ''}`, data.council ? `Conselho: ${data.council}` : '', `WhatsApp: ${whatsapp}`, `E-mail: ${email}`, '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
      await sendMail(OWNER_EMAIL, `[Cópia] Candidatura (tela pública): ${o.title}`, [`Candidato: ${name} (${role})`, `Vaga: ${o.title} — ${o.contactName}`, `Avisado: ${to || '(sem e-mail)'}`].join('\n')).catch(() => false)
    }
  }
  return { ok: true }
}
export async function publicOpenings(q: any) {
  const where: any = { status: 'ABERTA' }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobOpening.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 })
  return rows.map((o) => ({ id: o.id, role: o.role, title: o.title, description: o.description, city: o.city, state: o.state, contract: o.contract, contactName: o.contactName }))
}

export async function myProfile(u: { id: string; clinicId: string }) { return prisma.marketJobProfile.findFirst({ where: { clinicId: u.clinicId, userId: u.id } }) }
export async function listProfiles(u: { clinicId: string }, q: any) {
  await requirePlan(u.clinicId)
  const where: any = { visible: true }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobProfile.findMany({ where, orderBy: { updatedAt: 'desc' }, take: 100 })
  return rows.map((p) => ({ id: p.id, firstName: p.name.split(' ')[0], role: p.role, city: p.city, state: p.state, years: p.years, council: p.council, availability: p.availability, experience: p.experience }))
}
// O contato só abre por pedido explícito; o candidato é avisado (com cópia ao dono).
export async function requestProfileContact(u: { id: string; clinicId: string; tenantId: string; email?: string }, id: string, b: any) {
  needAck(b)
  await requirePlan(u.clinicId)
  const p = await prisma.marketJobProfile.findFirst({ where: { id, visible: true } })
  if (!p) throw new MarketError('Currículo não encontrado.', 404)
  // Proteção contra captura em massa: no máximo 10 contatos por clínica por dia.
  const since = new Date(Date.now() - 24 * 3600000)
  const today = await prisma.auditLog.count({ where: { clinicId: u.clinicId, module: 'MERCADO', action: 'CONTATO_ABERTO', createdAt: { gte: since } } }).catch(() => 0)
  if (today >= DAILY_CONTACTS) throw new MarketError(`Limite de ${DAILY_CONTACTS} contatos por dia atingido. Tente amanhã.`, 429)
  const c = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, phone: true, email: true } })
  const who = c?.displayName || c?.name || 'Uma clínica'
  await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'MERCADO', action: 'CONTATO_ABERTO', entityType: 'MarketJobProfile', entityId: p.id, summary: `${who} abriu o contato de um currículo (${p.role}, ${p.city}/${p.state})`, metadata: { ciente: true, solicitante: u.email || null, clinica: who, candidato: p.email } })
  await sendMail(p.email, `${who} quer falar com você`, [`Olá, ${p.name.split(' ')[0]}!`, '', `${who} abriu seu contato no Mercado CompletoDonto (cargo: ${p.role}).`, 'Ela poderá chamar você no WhatsApp. Se não quiser mais receber contatos, oculte seu currículo no sistema.', 'Nenhuma empresa séria pede dinheiro para contratar.'].join('\n')).catch(() => false)
  await sendMail(OWNER_EMAIL, `[Acompanhamento] Contato de currículo aberto por ${who}`, [`Candidato: ${p.name} (${p.role}, ${p.city}/${p.state}) — ${p.email}`, `Clínica: ${who} (${c?.email || 's/ e-mail'}, ${c?.phone || 's/ telefone'})`, `Usuário: ${u.email || '-'}`, 'A clínica confirmou ter lido o aviso.'].join('\n')).catch(() => false)
  return { name: p.name, whatsapp: p.whatsapp, email: p.email }
}
export async function createOpening(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  needAck(b)
  await requirePlan(u.clinicId)
  const use = await usage(u.clinicId)
  if (use.jobs >= MONTHLY_JOBS) throw new MarketError(`Você já publicou as ${MONTHLY_JOBS} vagas deste mês. Elas voltam no mês que vem.`, 409)
  const role = t(b.role, 20).toUpperCase()
  if (!ROLES.includes(role)) throw new MarketError('Escolha o cargo da vaga.')
  const title = t(b.title, 120), description = t(b.description, 2000), city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (title.length < 4 || description.length < 20 || !city || state.length !== 2) throw new MarketError('Preencha título, descrição, cidade e UF.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, email: true } })
  const row = await prisma.marketJobOpening.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, role, title, description, city, state, contract: t(b.contract, 15) || null, contactName: clinic?.displayName || clinic?.name || 'Clínica', contactEmail: t(b.contactEmail, 160) || clinic?.email || '' } })
  await notify([u.clinicId], `Vaga publicada: ${title}`, [`Vaga: ${title} (${role})`, `Local: ${city}/${state}`, `Vagas usadas neste mês: ${use.jobs + 1} de ${MONTHLY_JOBS}.`, 'Você receberá um e-mail a cada candidatura.'])
  return row
}
export async function listOpenings(u: { clinicId: string }, q: any) {
  const where: any = { status: 'ABERTA' }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobOpening.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((o) => ({ id: o.id, role: o.role, title: o.title, description: o.description, city: o.city, state: o.state, contract: o.contract, contactName: o.contactName, createdAt: o.createdAt, mine: o.clinicId === u.clinicId }))
}
export async function applyToOpening(u: { id: string; clinicId: string; tenantId?: string }, id: string, b: any) {
  needAck(b)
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

// ---------- rotina diária (a partir das 9h de Brasília) ----------
// 1) Aviso de lançamento do Mercado aos assinantes do CompletoDonto (uma vez por clínica; respeita "SAIR"), com cópia ao dono.
// 2) Aviso de renovação 7 dias antes do fim do plano.
const announce = (full: boolean) => [
  'Novo no CompletoDonto: o menu Mercado.',
  '',
  '• Classificados: anuncie a venda ou a locação do seu consultório (por dia, hora ou mês) e encontre o espaço que procura.',
  '• Banco de empregos: publique vagas e veja currículos simplificados de auxiliares, dentistas, protéticos, marketing, administração e contabilidade.',
  '',
  `O Mercado é GRATUITO para todos. Em cada mês: até ${MONTHLY_ADS} anúncios e ${MONTHLY_JOBS} vagas.`,
  full ? 'Sua conta já está liberada, é só entrar e usar.' : 'Sua conta de teste também já está liberada.',
  'Currículo para quem procura emprego é grátis. Ver os anúncios também é grátis.',
  '',
  'Acesse: https://app.completodonto.com.br (menu Mercado).',
  'Se não quiser mais receber avisos como este, responda SAIR.',
  '',
  'Equipe CompletoDonto',
].join('\n')

export async function processMarket(now = new Date()) {
  if (new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return { sent: 0 }
  let sent = 0
  // 1) lançamento
  const subs = await prisma.platformSubscription.findMany({ where: { status: { in: ['ATIVA', 'TESTE'] } }, select: { clinicId: true, tenantId: true, status: true, trialEndsAt: true, asaasSubscriptionId: true } })
  const sentTo: string[] = []
  for (const s of subs) {
    if (s.status === 'TESTE' && !s.asaasSubscriptionId && s.trialEndsAt.getTime() < now.getTime()) continue
    const { meta } = await loadMeta(s.clinicId)
    if (meta.announced) continue
    const a = await adminEmail(s.clinicId).catch(() => null)
    const out = a ? await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: a.email }, select: { id: true } }).catch(() => null) : null
    let ok = false
    if (a && !out) ok = await sendMail(a.email, 'Novo no CompletoDonto: classificados e banco de empregos', [`Olá, ${a.name || ''}!`, '', announce(s.status === 'ATIVA')].join('\n')).catch(() => false)
    await saveMeta(s.clinicId, s.tenantId, { ...meta, announced: true }, Boolean((await loadMeta(s.clinicId)).enabled))
    if (ok && a) { sentTo.push(a.email); sent++ }
  }
  if (sentTo.length) await sendMail(OWNER_EMAIL, `[Cópia] Aviso do Mercado enviado a ${sentTo.length} assinante(s)`, [`Enviado para: ${sentTo.join(', ')}`, '', 'Texto enviado:', '', announce(true)].join('\n')).catch(() => false)
  // 2) renovação
  const flags = await prisma.tenantFeatureFlag.findMany({ where: { key: KEY, enabled: true }, select: { clinicId: true, tenantId: true, metadata: true } })
  for (const f of flags) {
    const m = (f.metadata || {}) as Meta
    if (!m.until || m.renewalNoticeFor === m.until) continue
    const left = (new Date(m.until).getTime() - now.getTime()) / 86400000
    if (left > 7 || left < 0) continue
    await notify([f.clinicId], 'Seu plano do Mercado termina em breve', [`Seu plano do Mercado vale até ${dmy(new Date(m.until))}.`, `Para renovar (semestral ${brl(PLANS.SEMESTRAL.price)} ou anual ${brl(PLANS.ANUAL.price)}; assinante do CompletoDonto paga 50%), entre no menu Mercado.`])
    await saveMeta(f.clinicId, f.tenantId, { ...m, renewalNoticeFor: m.until })
    sent++
  }
  return { sent, today: brtDay(now) }
}
