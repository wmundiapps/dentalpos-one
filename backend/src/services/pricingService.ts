import { prisma } from '../lib/prisma'
import { getUserPermissionCodes } from './permissionService'

export type PriceSettings = {
  pixDiscount: number; cashDiscount: number; schoolDiscount: number
  cardFreeMax: number; cardMax: number; boletoFreeMax: number; boletoMax: number
  cardMonthlyRate: number; boletoMonthlyRate: number
  cardRates: Record<string, number>; boletoRates: Record<string, number>
  extraDiscountMaxPct: number; validityDays: number; notes: string
}

// Valores iniciais da política comercial da Clínica Ravel (planilha oficial). Taxas de juros são SUGESTÃO: a direção ajusta na tela.
export const DEFAULT_SETTINGS: PriceSettings = {
  pixDiscount: 10, cashDiscount: 15, schoolDiscount: 15,
  cardFreeMax: 10, cardMax: 24, boletoFreeMax: 4, boletoMax: 10,
  cardMonthlyRate: 2.99, boletoMonthlyRate: 3.5, cardRates: {}, boletoRates: {},
  extraDiscountMaxPct: 5, validityDays: 15,
  notes: 'Valores sujeitos à confirmação clínica. Boleto sujeito à análise de crédito.',
}

export async function loadPriceSettings(clinicId: string): Promise<PriceSettings> {
  const row = await prisma.priceSetting.findUnique({ where: { clinicId } }).catch(() => null)
  return { ...DEFAULT_SETTINGS, ...((row?.data as object) || {}) }
}

export async function pricingAccess(user: { id: string; role: string }) {
  const codes = user.role === 'ADMIN' ? [] : await getUserPermissionCodes(user.id)
  const admin = user.role === 'ADMIN'
  const canEdit = admin || codes.includes('settings.edit')
  const canDiscount = canEdit || codes.includes('finance.approve')
  return { admin, canEdit, canDiscount }
}

const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
export const METHODS = ['CARTAO', 'PIX', 'DINHEIRO', 'BOLETO'] as const
export type Method = (typeof METHODS)[number]

export function rateFor(s: PriceSettings, method: Method, n: number) {
  const map = method === 'CARTAO' ? s.cardRates : s.boletoRates
  const v = map[String(n)]
  return Number(v !== undefined && v !== null && v !== ('' as any) ? v : method === 'CARTAO' ? s.cardMonthlyRate : s.boletoMonthlyRate)
}

// Descontos sucessivos (não somados): clínica-escola, depois forma de pagamento, depois desconto adicional.
export function unitPrice(base: number, clinicType: string, method: Method, s: PriceSettings, extraPct = 0) {
  let v = base
  if (clinicType === 'ESCOLA') v *= 1 - s.schoolDiscount / 100
  if (method === 'PIX') v *= 1 - s.pixDiscount / 100
  if (method === 'DINHEIRO') v *= 1 - s.cashDiscount / 100
  if (extraPct > 0) v *= 1 - extraPct / 100
  return r2(v)
}

export function installmentPlan(total: number, method: Method, n: number, s: PriceSettings) {
  if (method === 'PIX' || method === 'DINHEIRO') return { installments: 1, installment: r2(total), totalPaid: r2(total), interest: false, ratePct: 0 }
  const freeMax = method === 'CARTAO' ? s.cardFreeMax : s.boletoFreeMax
  const max = method === 'CARTAO' ? s.cardMax : s.boletoMax
  const k = Math.min(Math.max(1, Math.floor(n || 1)), max)
  if (k <= freeMax) return { installments: k, installment: r2(total / k), totalPaid: r2(total), interest: false, ratePct: 0 }
  const ratePct = rateFor(s, method, k)
  const i = ratePct / 100
  const pmt = i > 0 ? (total * i) / (1 - Math.pow(1 + i, -k)) : total / k
  return { installments: k, installment: r2(pmt), totalPaid: r2(pmt * k), interest: true, ratePct }
}

export type QuoteItemIn = { procedureId: string; qty?: number; extraDiscountPct?: number }

export async function buildQuote(clinicId: string, access: { admin: boolean; canEdit: boolean; canDiscount: boolean }, input: { clinicType?: string; method?: string; installments?: number; items: QuoteItemIn[] }) {
  const s = await loadPriceSettings(clinicId)
  const clinicType = input.clinicType === 'ESCOLA' ? 'ESCOLA' : 'CONVENCIONAL'
  const method = (METHODS as readonly string[]).includes(String(input.method)) ? (input.method as Method) : 'CARTAO'
  const ids = (input.items || []).map((i) => String(i.procedureId))
  const procs = await prisma.priceProcedure.findMany({ where: { clinicId, id: { in: ids } } })
  const byId = new Map(procs.map((p) => [p.id, p]))
  const warnings: string[] = []
  const items: any[] = []
  let total = 0, cost = 0
  for (const it of input.items || []) {
    const p = byId.get(String(it.procedureId))
    if (!p) continue
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1))
    let extra = Math.max(0, Math.min(100, Number(it.extraDiscountPct) || 0))
    if (extra > 0) {
      if (!access.canDiscount) throw Object.assign(new Error('Você não tem permissão para dar desconto adicional.'), { status: 403 })
      if (!access.canEdit && extra > s.extraDiscountMaxPct) throw Object.assign(new Error(`Desconto adicional máximo para o seu perfil: ${s.extraDiscountMaxPct}%. Peça autorização à direção.`), { status: 403 })
    }
    const base = Number(p.basePrice)
    const unit = unitPrice(base, clinicType, method, s, extra)
    const min = p.minPrice !== null ? Number(p.minPrice) : null
    const belowMin = min !== null && unit < min
    if (belowMin && !access.admin) throw Object.assign(new Error(`"${p.name}" ficaria abaixo do preço mínimo autorizado (R$ ${min!.toFixed(2).replace('.', ',')}).`), { status: 403 })
    if (belowMin) warnings.push(`"${p.name}" abaixo do preço mínimo autorizado.`)
    const line = r2(unit * qty)
    total += line
    cost += (Number(p.operationalCost) + Number(p.labCost)) * qty
    items.push({ procedureId: p.id, specialty: p.specialty, name: p.name, unit: p.unit, qty, basePrice: base, extraDiscountPct: extra, unitPrice: unit, total: line, belowMin, ...(access.canEdit ? { cost: r2((Number(p.operationalCost) + Number(p.labCost)) * qty), margin: line > 0 ? r2(((line - (Number(p.operationalCost) + Number(p.labCost)) * qty) / line) * 100) : 0 } : {}) })
  }
  total = r2(total)
  const plan = installmentPlan(total, method, Number(input.installments) || 1, s)
  return { clinicType, method, ...plan, total, items, warnings, ...(access.canEdit ? { cost: r2(cost), marginPct: total > 0 ? r2(((total - cost) / total) * 100) : 0 } : {}) }
}

export async function logPriceChange(clinicId: string, actor: { id: string; name?: string }, row: { procedureId?: string | null; procedure?: string | null; kind: string; field?: string; oldValue?: unknown; newValue?: unknown; note?: string }) {
  const { randomUUID } = await import('crypto')
  await prisma.priceChangeLog.create({ data: { id: randomUUID(), clinicId, procedureId: row.procedureId ?? null, procedure: row.procedure ?? null, kind: row.kind, field: row.field ?? null, oldValue: row.oldValue === undefined || row.oldValue === null ? null : String(row.oldValue), newValue: row.newValue === undefined || row.newValue === null ? null : String(row.newValue), note: row.note ?? null, actorId: actor.id, actorName: actor.name ?? null } })
}
