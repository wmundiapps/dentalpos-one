import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'
import { CYCLE_DAYS, FUNCTION_PRICE, MAX_FUNCTIONS, ROTATION_LABEL, WINDOW_DAYS, freeSince, loadState, saveState, windowFor, type RotationState, type RotationWindow } from './featureRotation'

// Rodízio de funções no modo Grátis (27/12/2026): janela de 10 dias a cada 30, pergunta no fim, e-mail semanal de upgrade.
// Não cobra: "contratar" registra o pedido e avisa o dono; a cobrança no Asaas aguarda decisão do Robson.
const TESTE = /(@example\.com$|^robsonravel@wmundi\.com$|^dentalposcursos@)/i
const APP = 'https://app.completodonto.com.br'
const DAY = 86400000
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const label = (m: string) => ROTATION_LABEL[m] || m
const dmy = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600000).toISOString().slice(0, 10).split('-').reverse().join('/')

async function subOf(clinicId: string) {
  return prisma.platformSubscription.findUnique({ where: { clinicId }, select: { status: true, accessUntil: true, trialEndsAt: true, asaasSubscriptionId: true, tenantId: true } }).catch(() => null)
}

// Grava a janela de hoje (se ainda não existir) e devolve o estado atualizado.
export async function ensureWindow(clinicId: string) {
  const sub = await subOf(clinicId)
  const since = freeSince(sub)
  if (!sub || !since) return { sub, since: null as Date | null, state: await loadState(clinicId), window: null as RotationWindow | null }
  const state = await loadState(clinicId)
  const w = windowFor(since, state)
  if (w && !state.windows.some((x) => x.idx === w.idx)) { state.windows.push(w); await saveState(clinicId, sub.tenantId, state) }
  return { sub, since, state, window: w }
}

export async function statusOf(clinicId: string) {
  const { since, state, window } = await ensureWindow(clinicId)
  if (!since) return { active: false as const }
  const now = Date.now()
  const finished = [...state.windows].reverse().find((w) => new Date(w.end).getTime() <= now && !state.answers[w.module] && !state.contracted.includes(w.module))
  return {
    active: true as const,
    price: FUNCTION_PRICE, max: MAX_FUNCTIONS, contracted: state.contracted,
    open: window ? { module: window.module, label: label(window.module), endsAt: window.end, daysLeft: Math.max(0, Math.ceil((new Date(window.end).getTime() - now) / DAY)) } : null,
    ask: finished ? { module: finished.module, label: label(finished.module) } : null,
  }
}

export async function answer(clinicId: string, tenantId: string, module: string, yes: boolean, userName: string) {
  const state = await loadState(clinicId)
  if (!state.windows.some((w) => w.module === module)) throw new Error('Essa função não foi oferecida para a sua conta.')
  state.answers[module] = yes ? 'SIM' : 'NAO'
  if (yes && !state.contracted.includes(module) && state.contracted.length < MAX_FUNCTIONS) state.contracted.push(module)
  await saveState(clinicId, tenantId, state)
  if (yes) {
    const c = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { name: true, phone: true } }).catch(() => null)
    await sendMail('contato@dentalpos.com.br', `Quer contratar ${label(module)} — ${c?.name || 'clínica'}`, [`Clínica: ${c?.name || '-'}`, `Telefone: ${c?.phone || '-'}`, `Quem respondeu: ${userName || '-'}`, `Função: ${label(module)} (${brl(FUNCTION_PRICE)}/mês)`, `Funções contratadas: ${state.contracted.length} de ${MAX_FUNCTIONS}`, 'A cobrança ainda não é automática: combinar o pagamento com a clínica.'].join('\n')).catch(() => false)
  }
  return statusOf(clinicId)
}

const SAIR = 'Se não quiser mais receber estes avisos, responda SAIR.'
const hi = (n: string) => `Olá${n ? `, ${n}` : ''}!`

export function openedMail(first: string, module: string, endIso: string) {
  return { subject: `Liberamos ${label(module)} por ${WINDOW_DAYS} dias, sem custo`, text: [hi(first), '',
    `Por ${WINDOW_DAYS} dias (até ${dmy(endIso)}) você pode usar ${label(module)} no CompletoDonto com tudo liberado, sem pagar nada.`,
    'Sua agenda, seus pacientes, o prontuário e a confirmação de horários continuam gratuitos para sempre.', '', `Aproveite agora: ${APP}`, '', 'Equipe CompletoDonto', '', SAIR].join('\n') }
}
export function closedMail(first: string, module: string) {
  return { subject: `Gostou de ${label(module)}? Contrate por ${brl(FUNCTION_PRICE)} por mês`, text: [hi(first), '',
    `O período de ${WINDOW_DAYS} dias de ${label(module)} terminou. Você gostou?`, '',
    `Para continuar usando só essa função, são ${brl(FUNCTION_PRICE)} por mês, sem fidelidade. Ao juntar ${MAX_FUNCTIONS} funções você passa para o plano Basic, que sai mais barato e libera tudo.`,
    'Para responder, entre no sistema: aparece um aviso no topo com os botões "Quero contratar" e "Agora não".', '', APP, '', 'Equipe CompletoDonto', '', SAIR].join('\n') }
}
export function weeklyMail(first: string, plan: { basic: number; inter: number }, openLabel: string | null) {
  return { subject: 'Libere mais do CompletoDonto: planos a partir de R$ ' + String(plan.basic).replace('.', ','), text: [hi(first), '',
    'Sua agenda, seus pacientes, o prontuário e a confirmação de horários são gratuitos para sempre. Quer ir além?', '',
    '• Confirmação automática, financeiro com régua de cobrança, recall, campanhas, fiscal, planejamento clínico e muito mais.',
    `• Plano Basic: ${brl(plan.basic)} por mês, tudo liberado. Intermedium: ${brl(plan.inter)}.`,
    `• Ou contrate só o que precisa: ${brl(FUNCTION_PRICE)} por função (até ${MAX_FUNCTIONS}).`,
    ...(openLabel ? ['', `Neste momento ${openLabel} está liberado para você testar, sem custo.`] : []), '',
    `Escolha em Configurações > Minha assinatura: ${APP}/configuracoes`, '', 'Equipe CompletoDonto', '', SAIR].join('\n') }
}
export function fiveMail(first: string, basic: number) {
  return { subject: 'Você já tem 5 funções: o plano Basic compensa', text: [hi(first), '',
    `Você contratou ${MAX_FUNCTIONS} funções (${brl(FUNCTION_PRICE * MAX_FUNCTIONS)} por mês). O plano Basic custa ${brl(basic)} por mês e libera todas as funções. Vale migrar.`, '', `${APP}/configuracoes`, '', 'Equipe CompletoDonto', '', SAIR].join('\n') }
}

async function once(clinicId: string, tenantId: string, state: RotationState, key: string) {
  if (state.sent.includes(key)) return false
  state.sent.push(key)
  await saveState(clinicId, tenantId, state)
  return true
}

export async function processFeatureTrials(now = new Date()) {
  const { PLANS } = await import('./subscriptionService')
  const subs = await prisma.platformSubscription.findMany({ where: { status: { in: ['TESTE', 'CANCELADA'] } }, select: { clinicId: true, tenantId: true }, take: 1000 })
  const isMonday = new Date(now.getTime() - 3 * 3600000).getUTCDay() === 1
  const week = brtDay(now).slice(0, 10)
  let sent = 0
  for (const s of subs) {
    try {
      const { since, state, window } = await ensureWindow(s.clinicId)
      if (!since) continue
      const admin = await prisma.user.findFirst({ where: { clinicId: s.clinicId, role: 'ADMIN', isActive: true }, select: { email: true, firstName: true }, orderBy: { createdAt: 'asc' } })
      const to = String(admin?.email || '').trim().toLowerCase()
      if (!to || TESTE.test(to)) continue
      if (await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: to }, select: { email: true } })) continue
      const first = admin?.firstName || ''
      const send = async (key: string, m: { subject: string; text: string }) => {
        if (state.sent.includes(key)) return
        if (await sendMail(to, m.subject, m.text).catch(() => false)) { await once(s.clinicId, s.tenantId, state, key); sent++ }
      }
      if (window) await send(`open:${window.idx}`, openedMail(first, window.module, window.end))
      for (const w of state.windows) {
        if (new Date(w.end).getTime() <= now.getTime() && !state.answers[w.module] && !state.contracted.includes(w.module) && now.getTime() - new Date(w.end).getTime() < CYCLE_DAYS * DAY) await send(`close:${w.idx}`, closedMail(first, w.module))
      }
      if (state.contracted.length >= MAX_FUNCTIONS) await send('five', fiveMail(first, PLANS.BASIC.price))
      else if (isMonday) await send(`week:${week}`, weeklyMail(first, { basic: PLANS.BASIC.price, inter: PLANS.INTERMEDIUM.price }, window ? label(window.module) : null))
    } catch (e) { console.error('Rodízio de funções:', e instanceof Error ? e.message : e) }
  }
  return { sent }
}
