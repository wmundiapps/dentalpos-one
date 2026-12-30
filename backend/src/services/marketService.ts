import { textProblem } from '../lib/contentFilter'
import { prisma } from '../lib/prisma'
import { brtDay, sendMail as rawSend } from './followUpService'
import { writeAudit } from './auditService'
import { call, ensureCustomer } from './platformBillingService'
import jwt from 'jsonwebtoken'
import { jwtSecret } from '../controllers/authController'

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
const clean = (...texts: unknown[]) => { const problem = textProblem(texts.map((v) => String(v ?? '')), true); if (problem) throw new MarketError(problem) }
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
type Meta = { until?: string; plan?: string; paidAt?: string; paymentIds?: string[]; renewalNoticeFor?: string; announced?: boolean; announced2?: boolean }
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

// ---------- validação de CPF/CNPJ e endereço (obrigatórios) ----------
function cpfOk(d: string) {
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false
  for (const n of [9, 10]) { let sum = 0; for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i); const dv = ((sum * 10) % 11) % 10; if (dv !== Number(d[n])) return false }
  return true
}
function cnpjOk(d: string) {
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false
  for (const n of [12, 13]) { let sum = 0, w = n - 7; for (let i = 0; i < n; i++) { sum += Number(d[i]) * w--; if (w < 2) w = 9 } const dv = sum % 11 < 2 ? 0 : 11 - (sum % 11); if (dv !== Number(d[n])) return false }
  return true
}
// CNPJ é consultado na Receita Federal (BrasilAPI, base pública). CPF: a Receita não tem consulta pública gratuita; validamos os dígitos
// e o dono confere o nome na aprovação. Se a consulta estiver fora do ar, não trava o cadastro: segue marcado como "não consultado".
export async function verifyDocument(raw: unknown): Promise<{ document: string; docCheck: string }> {
  const d = digits(raw)
  if (d.length === 11) { if (!cpfOk(d)) throw new MarketError('CPF inválido. Confira os números.'); return { document: d, docCheck: 'CPF com dígitos válidos (sem consulta à Receita: conferir o nome na aprovação)' } }
  if (d.length === 14) {
    if (!cnpjOk(d)) throw new MarketError('CNPJ inválido. Confira os números.')
    try {
      const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${d}`, { signal: AbortSignal.timeout(6000) })
      if (r.status === 404) throw new MarketError('CNPJ não encontrado na Receita Federal.')
      if (!r.ok) return { document: d, docCheck: 'CNPJ com dígitos válidos; consulta à Receita indisponível no momento' }
      const j: any = await r.json()
      const sit = String(j.descricao_situacao_cadastral || '').toUpperCase()
      if (sit && sit !== 'ATIVA') throw new MarketError(`Este CNPJ está "${sit}" na Receita Federal. Só é possível com CNPJ ativo.`)
      return { document: d, docCheck: `CNPJ ATIVO na Receita Federal — ${j.razao_social || '-'} — ${j.municipio || '-'}/${j.uf || '-'}` }
    } catch (e) {
      if (e instanceof MarketError) throw e
      return { document: d, docCheck: 'CNPJ com dígitos válidos; consulta à Receita indisponível no momento' }
    }
  }
  throw new MarketError('Informe o CPF (11 números) ou CNPJ (14 números).')
}
function requireAddress(v: unknown) {
  const a = t(v, 200)
  if (a.length < 10) throw new MarketError('Informe o endereço completo (rua, número, bairro e CEP).')
  return a
}

// ---------- curadoria: nada é publicado sem aprovação do Robson (link no e-mail) ----------
const API_PUBLIC = process.env.MARKET_API_URL || 'https://api.completodonto.com.br/api'
type ReviewType = 'profile' | 'listing' | 'opening'
const reviewToken = (type: ReviewType, id: string) => jwt.sign({ k: 'mkt-review', type, id }, jwtSecret(), { expiresIn: '30d' })
async function sendReview(type: ReviewType, id: string, subject: string, lines: string[]) {
  const link = `${API_PUBLIC}/market/review?t=${encodeURIComponent(reviewToken(type, id))}`
  await sendMail(OWNER_EMAIL, `[APROVAR] ${subject}`, [...lines, '', 'Para aprovar ou recusar, abra o link e confirme:', link].join('\n')).catch(() => false)
}
const KIND_LABEL: Record<string, string> = { EMPREGO: 'Emprego fixo', DIARIA: 'Diária (prestação de serviço)', AMBOS: 'Emprego e diária' }
const HOME = 'https://app.completodonto.com.br/empregos'
async function matchingOpenings(p: { role: string; state: string; kind: string }) {
  const rows = await prisma.marketJobOpening.findMany({ where: { status: 'ABERTA', role: p.role }, orderBy: { createdAt: 'desc' }, take: 30 })
  const fit = rows.filter((o) => p.kind === 'AMBOS' || (p.kind === 'DIARIA') === (o.contract === 'DIARIA'))
  fit.sort((a, b) => Number(b.state === p.state) - Number(a.state === p.state))
  return fit.slice(0, 8)
}
async function mailOpportunities(p: { name: string; email: string; role: string; state: string; kind: string }) {
  const list = await matchingOpenings(p)
  const body = list.length
    ? ['Oportunidades cadastradas agora:', '', ...list.map((o) => `• ${o.title} — ${o.contactName} — ${o.city}/${o.state}${o.contract ? ` (${o.contract})` : ''}`), '', `Para se candidatar, acesse ${HOME} e envie seus dados na vaga que interessar.`]
    : ['Ainda não há vagas cadastradas para o seu perfil. Assim que uma clínica publicar, você recebe aqui por e-mail.']
  await sendMail(p.email, 'Seu cadastro foi aprovado: oportunidades para você', [`Olá, ${p.name.split(' ')[0]}!`, '', 'Seu cadastro no Mercado CompletoDonto foi aprovado. Seus dados NÃO ficam públicos: só a sua área de atuação aparece, sem nome nem contato.', '', ...body, '', 'Para não receber mais avisos, responda SAIR.'].join('\n')).catch(() => false)
}
async function mailNewOpening(o: { id: string; role: string; state: string; title: string; contactName: string; city: string; contract: string | null }) {
  const profiles = await prisma.marketJobProfile.findMany({ where: { visible: true, role: o.role }, take: 200 })
  let n = 0
  for (const p of profiles) {
    if (n >= 50) break
    if (!(p.kind === 'AMBOS' || (p.kind === 'DIARIA') === (o.contract === 'DIARIA'))) continue
    if (p.state !== o.state) continue
    n++
    await sendMail(p.email, `Nova vaga para você: ${o.title}`, [`Olá, ${p.name.split(' ')[0]}!`, '', `${o.contactName} publicou: ${o.title} — ${o.city}/${o.state}${o.contract ? ` (${o.contract})` : ''}.`, `Para se candidatar acesse ${HOME}.`, '', 'Para não receber mais avisos, responda SAIR.'].join('\n')).catch(() => false)
  }
  return n
}
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
function readReview(token: unknown) {
  try { const p = jwt.verify(String(token || ''), jwtSecret()) as { k?: string; type?: ReviewType; id?: string }; if (p.k === 'mkt-review' && p.type && p.id) return { type: p.type, id: p.id } } catch { /* expirado */ }
  return null
}
export async function reviewPage(token: unknown) {
  const r = readReview(token)
  if (!r) return '<p>Link inválido ou expirado.</p>'
  let resumo = ''
  if (r.type === 'profile') { const p = await prisma.marketJobProfile.findUnique({ where: { id: r.id } }); if (p) resumo = `Currículo: ${p.name} — ${p.role} — ${KIND_LABEL[p.kind] || p.kind} — área: ${p.areas || '-'} — ${p.city}/${p.state} — ${p.email} — situação: ${p.visible ? 'APROVADO' : 'aguardando'}` }
  if (r.type === 'listing') { const l = await prisma.marketListing.findUnique({ where: { id: r.id } }); if (l) resumo = `Anúncio: ${l.title} — ${l.kind} — ${l.city}/${l.state} — ${l.contactName} — situação: ${l.status}\n${l.description}` }
  if (r.type === 'opening') { const o = await prisma.marketJobOpening.findUnique({ where: { id: r.id } }); if (o) resumo = `Vaga: ${o.title} — ${o.role} — ${o.contract || '-'} — ${o.city}/${o.state} — ${o.contactName} — situação: ${o.status}\n${o.description}` }
  if (!resumo) return '<p>Item não encontrado.</p>'
  const f = (a: string, label: string, color: string) => `<form method="post" action="${API_PUBLIC}/market/review" style="display:inline"><input type="hidden" name="t" value="${esc(token)}"><input type="hidden" name="a" value="${a}"><button style="padding:14px 22px;font-size:18px;background:${color};color:#fff;border:0;border-radius:8px;margin-right:10px">${label}</button></form>`
  return `<h2>Mercado CompletoDonto — revisão</h2><pre style="white-space:pre-wrap;font-size:16px">${esc(resumo)}</pre>${f('approve', 'APROVAR', '#2e7d32')}${f('reject', 'RECUSAR / TIRAR DO AR', '#c62828')}`
}
export async function applyReview(token: unknown, action: unknown) {
  const r = readReview(token)
  if (!r) return 'Link inválido ou expirado.'
  const ok = action === 'approve'
  if (action !== 'approve' && action !== 'reject') return 'Ação inválida.'
  if (r.type === 'profile') {
    const p = await prisma.marketJobProfile.findUnique({ where: { id: r.id } })
    if (!p) return 'Item não encontrado.'
    await prisma.marketJobProfile.update({ where: { id: p.id }, data: { visible: ok } })
    if (ok) await mailOpportunities(p)
    return ok ? 'Currículo APROVADO. O candidato recebeu as oportunidades por e-mail.' : 'Currículo mantido oculto.'
  }
  if (r.type === 'listing') {
    const l = await prisma.marketListing.findUnique({ where: { id: r.id } })
    if (!l) return 'Item não encontrado.'
    await prisma.marketListing.update({ where: { id: l.id }, data: { status: ok ? 'ATIVO' : 'REJEITADO' } })
    await notify([l.clinicId], ok ? `Seu anúncio foi aprovado: ${l.title}` : `Seu anúncio não foi aprovado: ${l.title}`, [ok ? 'Ele já está visível no Mercado.' : 'Ele não será publicado. Em caso de dúvida, responda este e-mail.']).catch(() => undefined)
    return ok ? 'Anúncio APROVADO e publicado.' : 'Anúncio RECUSADO / retirado do ar.'
  }
  const o = await prisma.marketJobOpening.findUnique({ where: { id: r.id } })
  if (!o) return 'Item não encontrado.'
  await prisma.marketJobOpening.update({ where: { id: o.id }, data: { status: ok ? 'ABERTA' : 'REJEITADA' } })
  await notify([o.clinicId], ok ? `Sua vaga foi aprovada: ${o.title}` : `Sua vaga não foi aprovada: ${o.title}`, [ok ? 'Ela já está visível e os candidatos compatíveis foram avisados por e-mail.' : 'Ela não será publicada. Em caso de dúvida, responda este e-mail.']).catch(() => undefined)
  const n = ok ? await mailNewOpening(o) : 0
  return ok ? `Vaga APROVADA e publicada. ${n} candidato(s) compatível(is) avisado(s).` : 'Vaga RECUSADA / retirada do ar.'
}

// ---------- denúncia ----------
export async function reportItem(who: { clinicId: string; tenantId: string; id?: string; email?: string } | null, b: any) {
  const type = t(b.type, 10) as ReviewType
  if (type !== 'listing' && type !== 'opening') throw new MarketError('Item inválido.')
  const id = t(b.id, 60), reason = t(b.reason, 400)
  if (reason.length < 5) throw new MarketError('Conte o motivo da denúncia.')
  const row: any = type === 'listing' ? await prisma.marketListing.findUnique({ where: { id } }) : await prisma.marketJobOpening.findUnique({ where: { id } })
  if (!row) throw new MarketError('Item não encontrado.', 404)
  await writeAudit({ clinicId: who?.clinicId || PUBLIC_ID, tenantId: who?.tenantId || PUBLIC_ID, actorId: who?.id, module: 'MERCADO', action: 'DENUNCIA', entityType: type, entityId: id, summary: reason, metadata: { denunciante: who?.email || null } })
  const total = await prisma.auditLog.count({ where: { module: 'MERCADO', action: 'DENUNCIA', entityId: id } }).catch(() => 0)
  // 3 denúncias tiram do ar até o Robson decidir.
  if (total >= 3) { if (type === 'listing') await prisma.marketListing.update({ where: { id }, data: { status: 'EM_ANALISE' } }); else await prisma.marketJobOpening.update({ where: { id }, data: { status: 'EM_ANALISE' } }) }
  await sendReview(type, id, `DENÚNCIA (${total}ª) — ${row.title}`, [`Item: ${row.title} (${type === 'listing' ? 'anúncio' : 'vaga'}) — ${row.city}/${row.state} — ${row.contactName}`, `Motivo: ${reason}`, `Denunciante: ${who?.email || 'anônimo (tela pública)'}`, total >= 3 ? 'RETIRADO DO AR automaticamente (3 denúncias).' : ''])
  return { ok: true }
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
  clean(title, description)
  const priceCents = Math.round(Number(String(b.price ?? '').replace(/\./g, '').replace(',', '.')) * 100)
  if (!(priceCents >= 100) || priceCents > 5_000_000_000) throw new MarketError('Informe um valor válido.')
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, phone: true, cnpj: true } })
  const ver = await verifyDocument(b.document || (validDoc(clinic?.cnpj) ? clinic?.cnpj : ''))
  const address = requireAddress(b.address)
  const data: any = { ...ver, address, status: 'PENDENTE', clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, kind, title, description, city, state, priceCents, contactName: clinic?.displayName || clinic?.name || 'Anunciante', contactPhone: t(b.contactPhone, 25) || clinic?.phone || null }
  if (kind === 'CONSULTORIO_LOCACAO') { const r = t(b.rentUnit, 5).toUpperCase(); if (!['DIA', 'HORA', 'MES'].includes(r)) throw new MarketError('Informe se a locação é por dia, hora ou mês.'); data.rentUnit = r }
  const row = await prisma.marketListing.create({ data })
  await sendReview('listing', row.id, `Anúncio: ${title}`, [`Anúncio: ${title}`, `Tipo: ${kind === 'CONSULTORIO_VENDA' ? 'Venda de consultório' : 'Locação de consultório'}`, `Valor: ${brl(priceCents / 100)}`, `Local: ${city}/${state}`, `Anunciante: ${data.contactName} (usuário da clínica ${u.clinicId})`, `CPF/CNPJ: ${ver.document}`, `Validação: ${ver.docCheck}`, `Endereço: ${address}`, '', description])
  await notify([u.clinicId], `Seu anúncio está em análise: ${title}`, ['Recebemos seu anúncio. Ele será publicado depois da aprovação do CompletoDonto e você receberá um e-mail com o resultado.', `Anúncios usados neste mês: ${use.ads + 1} de ${MONTHLY_ADS}.`])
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

// ---------- empregos e diárias ----------
// Currículo é grátis. NUNCA fica público: vai para o e-mail do dono, que aprova; depois o candidato recebe as vagas por e-mail.
// Só a especialidade/área de atuação aparece (sem nome, cidade nem contato).
const KINDS_PROFILE = ['EMPREGO', 'DIARIA', 'AMBOS']
function profileData(b: any) {
  const role = t(b.role, 20).toUpperCase()
  if (!ROLES.includes(role)) throw new MarketError('Escolha o cargo pretendido.')
  const name = t(b.name, 120), email = t(b.email, 160).toLowerCase(), whatsapp = digits(b.whatsapp)
  if (name.split(/\s+/).length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || whatsapp.length < 10) throw new MarketError('Informe nome completo, e-mail e WhatsApp com DDD.')
  if (b.consent !== true) throw new MarketError('É preciso autorizar o uso dos seus dados para receber as oportunidades.')
  const city = t(b.city, 80), state = t(b.state, 2).toUpperCase()
  if (!city || state.length !== 2) throw new MarketError('Informe cidade e UF.')
  const address = requireAddress(b.address)
  const kind = KINDS_PROFILE.includes(t(b.kind, 10)) ? t(b.kind, 10) : 'EMPREGO'
  const areas = t(b.areas, 160)
  if (areas.length < 3) throw new MarketError('Informe sua especialidade ou área de atuação.')
  clean(areas, b.experience)
  const rate = Math.round(Number(String(b.dailyRate ?? '').replace(/\./g, '').replace(',', '.')) * 100)
  return { name, email, whatsapp, city, state, address, role, kind, areas, dailyRateCents: kind !== 'EMPREGO' && rate >= 100 && rate < 100_000_00 ? rate : null, experience: t(b.experience, 600) || null, years: Math.min(60, Math.max(0, Math.round(Number(b.years) || 0))), council: t(b.council, 30) || null, availability: t(b.availability, 100) || null, visible: false }
}
async function afterProfile(row: { id: string; name: string; email: string; role: string; kind: string; areas: string | null; city: string; state: string; whatsapp: string; years: number; experience: string | null; council: string | null; dailyRateCents: number | null; document?: string | null; address?: string | null; docCheck?: string | null }, origem: string) {
  await sendMail(row.email, 'Recebemos seu cadastro no Mercado CompletoDonto', [`Olá, ${row.name.split(' ')[0]}!`, '', `Recebemos seu cadastro (${ROLES.includes(row.role) ? row.role : ''}, ${KIND_LABEL[row.kind] || row.kind}).`, 'Ele passa por aprovação. Seus dados NÃO ficam públicos. Depois de aprovado, você recebe por e-mail as oportunidades cadastradas.'].join('\n')).catch(() => false)
  await sendReview('profile', row.id, `Currículo (${origem}): ${row.role} — ${row.areas}`, [`Nome: ${row.name}`, `Cargo: ${row.role}`, `Tipo: ${KIND_LABEL[row.kind] || row.kind}`, `Área/especialidade: ${row.areas}`, row.dailyRateCents ? `Diária: ${brl(row.dailyRateCents / 100)}` : '', `Local: ${row.city}/${row.state}`, `E-mail: ${row.email}  WhatsApp: ${row.whatsapp}`, `Experiência: ${row.years} ano(s). ${row.experience || ''}`, row.council ? `Conselho: ${row.council}` : '', `CPF/CNPJ: ${row.document || '-'}`, `Validação: ${row.docCheck || '-'}`, `Endereço: ${row.address || '-'}`])
}
export async function saveProfile(u: { id: string; clinicId: string; tenantId: string }, b: any) {
  const data = { ...profileData(b), ...(await verifyDocument(b.document)) }
  const cur = await prisma.marketJobProfile.findFirst({ where: { clinicId: u.clinicId, userId: u.id } })
  const row = cur ? await prisma.marketJobProfile.update({ where: { id: cur.id }, data }) : await prisma.marketJobProfile.create({ data: { ...data, clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id } })
  await afterProfile(row, 'no sistema')
  return row
}
// Tela pública /empregos: candidato sem conta no sistema. Currículo guardado com clinicId 'PUBLICO' (sem vínculo com clínica).
const PUBLIC_ID = 'PUBLICO'
export async function savePublicProfile(b: any) {
  needAck(b)
  const data = { ...profileData(b), ...(await verifyDocument(b.document)) }
  const cur = await prisma.marketJobProfile.findFirst({ where: { clinicId: PUBLIC_ID, email: data.email } })
  const row = cur ? await prisma.marketJobProfile.update({ where: { id: cur.id }, data }) : await prisma.marketJobProfile.create({ data: { ...data, clinicId: PUBLIC_ID, tenantId: PUBLIC_ID } })
  await afterProfile(row, 'tela pública')
  // Candidatura direta a uma vaga (opcional)
  const openingId = t(b.openingId, 60)
  if (openingId) {
    const o = await prisma.marketJobOpening.findFirst({ where: { id: openingId, status: 'ABERTA' } })
    if (o) {
      const to = (o.contactEmail || '').trim().toLowerCase() || (await adminEmail(o.clinicId))?.email
      if (to) await sendMail(to, `Nova candidatura: ${o.title}`, [`Vaga: ${o.title}`, '', `Candidato: ${data.name}`, `Cargo pretendido: ${data.role}`, `Local: ${data.city}/${data.state}`, `Experiência: ${data.years} ano(s). ${data.experience || ''}`, data.council ? `Conselho: ${data.council}` : '', `WhatsApp: ${data.whatsapp}`, `E-mail: ${data.email}`, '', 'Mercado CompletoDonto'].join('\n')).catch(() => false)
      await sendMail(OWNER_EMAIL, `[Cópia] Candidatura (tela pública): ${o.title}`, [`Candidato: ${data.name} (${data.role})`, `Vaga: ${o.title} — ${o.contactName}`, `Avisado: ${to || '(sem e-mail)'}`].join('\n')).catch(() => false)
    }
  }
  return { ok: true }
}
export async function publicOpenings(q: any) {
  const where: any = { status: 'ABERTA' }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  if (q.areas) where.OR = [{ title: { contains: t(q.areas, 80), mode: 'insensitive' } }, { description: { contains: t(q.areas, 80), mode: 'insensitive' } }]
  const rows = await prisma.marketJobOpening.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50 })
  return rows.map((o) => ({ id: o.id, role: o.role, title: o.title, description: o.description, city: o.city, state: o.state, contract: o.contract, contactName: o.contactName }))
}

export async function myProfile(u: { id: string; clinicId: string }) { return prisma.marketJobProfile.findFirst({ where: { clinicId: u.clinicId, userId: u.id } }) }
// Única parte exposta dos currículos aprovados: cargo, área/especialidade e tipo (sem nome, cidade ou contato).
export async function availableAreas(q: any) {
  const where: any = { visible: true }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  if (q.areas) where.areas = { contains: t(q.areas, 80), mode: 'insensitive' }
  const rows = await prisma.marketJobProfile.findMany({ where, orderBy: { updatedAt: 'desc' }, take: 100, select: { id: true, role: true, areas: true, kind: true } })
  return rows.map((p) => ({ id: p.id, role: p.role, areas: p.areas, kind: p.kind }))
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
  clean(title, description)
  const clinic = await prisma.clinic.findUnique({ where: { id: u.clinicId }, select: { name: true, displayName: true, email: true, cnpj: true } })
  const ver = await verifyDocument(b.document || (validDoc(clinic?.cnpj) ? clinic?.cnpj : ''))
  const address = requireAddress(b.address)
  const row = await prisma.marketJobOpening.create({ data: { ...ver, address, status: 'PENDENTE', clinicId: u.clinicId, tenantId: u.tenantId, userId: u.id, role, title, description, city, state, contract: t(b.contract, 15) || null, contactName: clinic?.displayName || clinic?.name || 'Clínica', contactEmail: t(b.contactEmail, 160) || clinic?.email || '' } })
  await sendReview('opening', row.id, `Vaga: ${title}`, [`Vaga: ${title} (${role}${row.contract ? `, ${row.contract}` : ''})`, `Local: ${city}/${state}`, `Clínica: ${row.contactName}`, `CPF/CNPJ: ${ver.document}`, `Validação: ${ver.docCheck}`, `Endereço: ${address}`, '', description])
  await notify([u.clinicId], `Sua vaga está em análise: ${title}`, ['Recebemos sua vaga. Ela será publicada depois da aprovação do CompletoDonto e você receberá um e-mail com o resultado.', `Vagas usadas neste mês: ${use.jobs + 1} de ${MONTHLY_JOBS}.`])
  return row
}
export async function listOpenings(u: { clinicId: string }, q: any) {
  const where: any = { status: 'ABERTA' }
  if (ROLES.includes(String(q.role))) where.role = String(q.role)
  if (q.state) where.state = t(q.state, 2).toUpperCase()
  if (q.city) where.city = { contains: t(q.city, 80), mode: 'insensitive' }
  if (q.areas) where.OR = [{ title: { contains: t(q.areas, 80), mode: 'insensitive' } }, { description: { contains: t(q.areas, 80), mode: 'insensitive' } }]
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
const announce = (_full: boolean) => [
  'Empregos e Oportunidades no CompletoDonto: agora com mais privacidade e proteção.',
  '',
  'Para você anunciar vagas ou oferecer seus serviços com segurança, o CompletoDonto conta com validação de dados e tudo fica registrado.',
  '',
  '• Currículos NÃO ficam públicos: só a especialidade ou área de atuação aparece, sem nome nem contato.',
  '• Todo currículo, vaga e anúncio de consultório passa por aprovação antes de ser publicado.',
  '• Quem oferece o serviço por diária ou procura emprego recebe por e-mail as oportunidades compatíveis.',
  '• Cada acesso a contato fica registrado, e há o botão Denunciar em vagas e anúncios.',
  '',
  `Gratuito para todos. Em cada mês: até ${MONTHLY_ADS} anúncios de consultório (venda e locação) e ${MONTHLY_JOBS} vagas (emprego fixo ou diária).`,
  '',
  'Acesse: https://app.completodonto.com.br (menu EMPREGOS E OPORTUNIDADES).',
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
    if (meta.announced2) continue
    const a = await adminEmail(s.clinicId).catch(() => null)
    const out = a ? await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: a.email }, select: { id: true } }).catch(() => null) : null
    let ok = false
    if (a && !out) ok = await sendMail(a.email, 'Empregos e Oportunidades: mais privacidade e proteção no CompletoDonto', [`Olá, ${a.name || ''}!`, '', announce(s.status === 'ATIVA')].join('\n')).catch(() => false)
    await saveMeta(s.clinicId, s.tenantId, { ...meta, announced: true, announced2: true }, Boolean((await loadMeta(s.clinicId)).enabled))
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
