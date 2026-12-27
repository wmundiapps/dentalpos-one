import { prisma } from '../lib/prisma'

// Rodízio de funções (27/12/2026, pedido do Robson): quem está no modo Grátis (depois do teste sem cartão ou do cancelamento)
// mantém sempre agenda, pacientes, prontuário e confirmação de horários. A cada 30 dias abrimos UMA função por 10 dias, com tudo liberado;
// no fim perguntamos se gostou e se quer contratar separado (R$ 19,90). Repete até 5 funções contratadas (vira o plano Basic).
// Fica na flag FEATURE_ROTATION da clínica (sem tabela nova). Este arquivo só lê/decide; não envia e-mail nem cobra.
export const ROTATION_KEY = 'FEATURE_ROTATION'
export const CYCLE_DAYS = 30
export const WINDOW_DAYS = 10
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

// Início do modo Grátis: fim do teste sem cartão ou fim do período pago cancelado. Antes disso não há rodízio.
export function freeSince(sub: { status: string; accessUntil: Date | null; trialEndsAt: Date | null; asaasSubscriptionId: string | null } | null): Date | null {
  if (!sub) return null
  if (sub.status === 'CANCELADA' && sub.accessUntil && sub.accessUntil.getTime() < Date.now()) return sub.accessUntil
  if (sub.status === 'TESTE' && !sub.asaasSubscriptionId && sub.trialEndsAt && sub.trialEndsAt.getTime() < Date.now()) return sub.trialEndsAt
  return null
}

// Qual janela de 10 dias vale hoje (null fora da janela ou com 5 funções contratadas). Só calcula; quem grava é ensureWindow.
export function windowFor(since: Date, state: RotationState, now = new Date()): RotationWindow | null {
  if (state.contracted.length >= MAX_FUNCTIONS) return null
  const idx = Math.floor((now.getTime() - since.getTime()) / (CYCLE_DAYS * DAY))
  if (idx < 0) return null
  const start = new Date(since.getTime() + idx * CYCLE_DAYS * DAY)
  const end = new Date(start.getTime() + WINDOW_DAYS * DAY)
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

// Funções abertas agora para a clínica no modo Grátis: contratadas + a da janela atual.
export function openModules(sub: Parameters<typeof freeSince>[0], state: RotationState, now = new Date()): string[] {
  const since = freeSince(sub)
  if (!since) return []
  const w = windowFor(since, state, now)
  return [...state.contracted, ...(w ? [w.module] : [])]
}
