import { prisma } from '../lib/prisma'

// Rodízio de funções (27/12/2026, pedido do Robson): quem está no modo Grátis (depois do teste sem cartão ou do cancelamento)
// mantém sempre agenda, pacientes, prontuário e confirmação de horários. A cada 30 dias abrimos UMA função por 10 dias, com tudo liberado;
// no fim perguntamos se gostou e se quer contratar separado (R$ 19,90). Repete até 5 funções contratadas (vira o plano Basic).
// Fica na flag FEATURE_ROTATION da clínica (sem tabela nova). Este arquivo só lê/decide; não envia e-mail nem cobra.
export const ROTATION_KEY = 'FEATURE_ROTATION'
export const CYCLE_DAYS = 30
export const WINDOW_DAYS = 10
// Plano Start (27/12/2026): R$ 59 por 12 meses (cupom START27); degustação de 1 semana, uma função por semana.
export const START_PRICE = 59
export const START_CYCLE_DAYS = 7
export const START_WINDOW_DAYS = 7
export const FUNCTION_PRICE = 19.9
export const MAX_FUNCTIONS = 5
export const ROTATION_ORDER = ['finance', 'marketing', 'accounting', 'laboratory', 'sales', 'hr']
export const ROTATION_LABEL: Record<string, string> = {
  finance: 'Financeiro com régua de cobrança', marketing: 'Marketing, recall e campanhas', accounting: 'Contábil e fiscal',
  laboratory: 'Laboratório', sales: 'Estoque', hr: 'RH e ponto',
}
const DAY = 86400000

export type RotationWindow = { idx: number; module: string; start: string; end: string }
export type RotationState = { contracted: string[]; answers: Record<string, 'SIM' | 'NAO'>; windows: RotationWindow[]; sent: string[] }

export function readState(meta: unknown): RotationState {
  const m = (meta || {}) as Partial<RotationState>
  return {
    contracted: Array.isArray(m.contracted) ? m.contracted.map(String).filter((x) => ROTATION_ORDER.includes(x)) : [],
    answers: (m.answers && typeof m.answers === 'object' ? m.answers : {}) as RotationState['answers'],
    windows: Array.isArray(m.windows) ? (m.windows as RotationWindow[]) : [],
    sent: Array.isArray(m.sent) ? m.sent.map(String) : [],
  }
}

export async function loadState(clinicId: string) {
  const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: ROTATION_KEY } }, select: { metadata: true } }).catch(() => null)
  return readState(f?.metadata)
}

export async function saveState(clinicId: string, tenantId: string, state: RotationState) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: ROTATION_KEY } },
    update: { enabled: true, metadata: state as never },
    create: { clinicId, tenantId, key: ROTATION_KEY, enabled: true, rolloutStage: 'GA', metadata: state as never },
  })
}

export type RotationSub = { status: string; accessUntil: Date | null; trialEndsAt: Date | null; asaasSubscriptionId: string | null; promoPrice?: unknown; promoCycles?: number | null; cyclesPaid?: number | null }

// Plano Start: assinatura ATIVA com o preço promocional de R$ 59 ainda dentro dos 12 meses do cupom. Depois disso vira Basic completo.
export function isStartPlan(sub: Partial<RotationSub> | null): boolean {
  return Boolean(sub && sub.status === 'ATIVA' && Number(sub.promoPrice) === START_PRICE && (sub.promoCycles || 0) > 0 && (sub.cyclesPaid || 0) < (sub.promoCycles || 0))
}

export type RotationMode = { mode: 'START' | 'FREE'; since: Date; cycle: number; window: number }
// Qual rodízio vale para a clínica: Start (degustação semanal) ou modo Grátis antigo (só para quem já foi avisado: hasFlag).
export function rotationMode(sub: RotationSub | null, hasFlag: boolean): RotationMode | null {
  if (!sub) return null
  if (isStartPlan(sub) && sub.trialEndsAt) return { mode: 'START', since: sub.trialEndsAt, cycle: START_CYCLE_DAYS, window: START_WINDOW_DAYS }
  const f = hasFlag ? freeSince(sub) : null
  return f ? { mode: 'FREE', since: f, cycle: CYCLE_DAYS, window: WINDOW_DAYS } : null
}

// Início do modo Grátis: fim do teste sem cartão ou fim do período pago cancelado. Antes disso não há rodízio.
export function freeSince(sub: { status: string; accessUntil: Date | null; trialEndsAt: Date | null; asaasSubscriptionId: string | null } | null): Date | null {
  if (!sub) return null
  if (sub.status === 'CANCELADA' && sub.accessUntil && sub.accessUntil.getTime() < Date.now()) return sub.accessUntil
  if (sub.status === 'TESTE' && !sub.asaasSubscriptionId && sub.trialEndsAt && sub.trialEndsAt.getTime() < Date.now()) return sub.trialEndsAt
  return null
}

// Qual janela de 10 dias vale hoje (null fora da janela ou com 5 funções contratadas). Só calcula; quem grava é ensureWindow.
export function windowFor(since: Date, state: RotationState, now = new Date(), cycleDays = CYCLE_DAYS, windowDays = WINDOW_DAYS): RotationWindow | null {
  if (state.contracted.length >= MAX_FUNCTIONS) return null
  const idx = Math.floor((now.getTime() - since.getTime()) / (cycleDays * DAY))
  if (idx < 0) return null
  const start = new Date(since.getTime() + idx * cycleDays * DAY)
  const end = new Date(start.getTime() + windowDays * DAY)
  if (now.getTime() >= end.getTime()) return null
  const known = state.windows.find((w) => w.idx === idx)
  if (known) return known
  const free = ROTATION_ORDER.filter((m) => !state.contracted.includes(m))
  if (!free.length) return null
  const last = state.windows.length ? state.windows[state.windows.length - 1].module : ''
  const after = free.filter((m) => ROTATION_ORDER.indexOf(m) > ROTATION_ORDER.indexOf(last))
  const module = (after[0] || free[0])
  return { idx, module, start: start.toISOString(), end: end.toISOString() }
}

// Quem recebeu o e-mail de boas-vindas antigo (cadastro instantâneo de 24/12 a 28/12/2026), que prometia agenda e Mercado grátis
// depois do teste, mantém a regra antiga (decisão do Robson, 28/12/2026). Os demais seguem o plano Start.
export const WELCOME_PROMISE_FROM = new Date('2026-12-24T00:00:00Z')
export const WELCOME_PROMISE_UNTIL = new Date('2026-12-28T12:00:00Z')

export async function hasRotationFlag(clinicId: string) {
  const flag = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: ROTATION_KEY } }, select: { id: true } }).catch(() => null)
  if (flag) return true
  const sub = await prisma.platformSubscription.findUnique({ where: { clinicId }, select: { createdAt: true, asaasSubscriptionId: true } }).catch(() => null)
  return Boolean(sub && !sub.asaasSubscriptionId && sub.createdAt >= WELCOME_PROMISE_FROM && sub.createdAt < WELCOME_PROMISE_UNTIL)
}

// Funções abertas agora na degustação/rodízio: contratadas + a da janela atual.
export function openModules(sub: RotationSub | null, state: RotationState, hasFlag: boolean, now = new Date()): string[] {
  const m = rotationMode(sub, hasFlag)
  if (!m) return []
  const w = windowFor(m.since, state, now, m.cycle, m.window)
  return [...state.contracted, ...(w ? [w.module] : [])]
}
