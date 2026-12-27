import type { Response } from 'express'
import { randomUUID } from 'crypto'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { DEFAULT_SETTINGS, buildQuote, loadPriceSettings, logPriceChange, pricingAccess, type PriceSettings } from '../services/pricingService'
import { PRICING_SEED } from '../services/pricingSeed'
import { writeAudit } from '../services/auditService'

const num = (v: unknown, d = 0) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d }
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
const fail = (res: Response, e: any, msg: string) => { if (e?.status) return res.status(e.status).json({ error: e.message }); console.error('Preços:', e instanceof Error ? e.message : e); return res.status(500).json({ error: msg }) }
const actorOf = async (req: AuthRequest) => { const u = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { firstName: true, lastName: true } }); return { id: req.user!.id, name: u ? `${u.firstName} ${u.lastName}`.trim() : undefined } }
const serial = (p: any, canEdit: boolean) => ({ id: p.id, specialty: p.specialty, name: p.name, unit: p.unit, basePrice: Number(p.basePrice), active: p.active, sortOrder: p.sortOrder, ...(canEdit ? { operationalCost: Number(p.operationalCost), labCost: Number(p.labCost), minPrice: p.minPrice === null ? null : Number(p.minPrice) } : {}) })

export async function overview(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!
    const access = await pricingAccess(req.user!)
    const rows = await prisma.priceProcedure.findMany({ where: { clinicId, ...(access.canEdit ? {} : { active: true }) }, orderBy: [{ specialty: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }] })
    return res.json({ access, settings: await loadPriceSettings(clinicId), procedures: rows.map((p) => serial(p, access.canEdit)) })
  } catch (e) { return fail(res, e, 'Erro ao carregar a tabela de preços.') }
}

export async function seed(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!
    const have = await prisma.priceProcedure.count({ where: { clinicId } })
    if (have > 0) return res.status(409).json({ error: 'A tabela já tem procedimentos. Nada foi importado.' })
    await prisma.priceProcedure.createMany({ data: PRICING_SEED.map(([specialty, name, unit, basePrice], i) => ({ id: randomUUID(), clinicId, tenantId, specialty, name, unit, basePrice, sortOrder: i })) })
    await logPriceChange(clinicId, await actorOf(req), { kind: 'IMPORTACAO', note: `Tabela inicial da Clínica Ravel (${PRICING_SEED.length} procedimentos)` })
    return res.json({ imported: PRICING_SEED.length })
  } catch (e) { return fail(res, e, 'Erro ao importar a tabela inicial.') }
}

export async function createProcedure(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!; const b = req.body || {}
    const name = String(b.name || '').trim(), specialty = String(b.specialty || '').trim()
    if (!name || !specialty) return res.status(400).json({ error: 'Informe a especialidade e o procedimento.' })
    const row = await prisma.priceProcedure.create({ data: { id: randomUUID(), clinicId, tenantId, specialty, name, unit: String(b.unit || 'unidade').trim() || 'unidade', basePrice: r2(num(b.basePrice)), operationalCost: r2(num(b.operationalCost)), labCost: r2(num(b.labCost)), minPrice: b.minPrice === null || b.minPrice === '' || b.minPrice === undefined ? null : r2(num(b.minPrice)), sortOrder: 999 } })
    await logPriceChange(clinicId, await actorOf(req), { procedureId: row.id, procedure: row.name, kind: 'INCLUSAO', field: 'basePrice', newValue: row.basePrice })
    return res.status(201).json(serial(row, true))
  } catch (e) { return fail(res, e, 'Erro ao incluir o procedimento.') }
}

export async function updateProcedure(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!; const b = req.body || {}
    const before = await prisma.priceProcedure.findFirst({ where: { id: String(req.params.id), clinicId } })
    if (!before) return res.status(404).json({ error: 'Procedimento não encontrado.' })
    const data: Record<string, unknown> = {}
    for (const k of ['specialty', 'name', 'unit'] as const) if (b[k] !== undefined) data[k] = String(b[k]).trim()
    for (const k of ['basePrice', 'operationalCost', 'labCost'] as const) if (b[k] !== undefined) data[k] = r2(num(b[k]))
    if (b.minPrice !== undefined) data.minPrice = b.minPrice === null || b.minPrice === '' ? null : r2(num(b.minPrice))
    if (b.active !== undefined) data.active = Boolean(b.active)
    const after = await prisma.priceProcedure.update({ where: { id: before.id }, data })
    const actor = await actorOf(req)
    for (const k of Object.keys(data)) {
      const o = (before as any)[k], n = (after as any)[k]
      if (String(o ?? '') !== String(n ?? '')) await logPriceChange(clinicId, actor, { procedureId: before.id, procedure: before.name, kind: k === 'active' ? (n ? 'REATIVACAO' : 'EXCLUSAO') : 'ALTERACAO', field: k, oldValue: o, newValue: n })
    }
    return res.json(serial(after, true))
  } catch (e) { return fail(res, e, 'Erro ao salvar o procedimento.') }
}

export async function adjust(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!; const b = req.body || {}
    const pct = num(b.percent, NaN)
    if (!Number.isFinite(pct) || pct <= -90 || pct > 300) return res.status(400).json({ error: 'Informe um percentual válido (ex.: 8 para +8% ou -5 para -5%).' })
    const specialty = b.specialty ? String(b.specialty) : ''
    const rows = await prisma.priceProcedure.findMany({ where: { clinicId, active: true, ...(specialty ? { specialty } : {}) } })
    const f = 1 + pct / 100
    const actor = await actorOf(req)
    await prisma.$transaction(rows.map((p) => prisma.priceProcedure.update({ where: { id: p.id }, data: { basePrice: r2(Number(p.basePrice) * f), ...(p.minPrice !== null ? { minPrice: r2(Number(p.minPrice) * f) } : {}) } })))
    for (const p of rows) await logPriceChange(clinicId, actor, { procedureId: p.id, procedure: p.name, kind: 'REAJUSTE', field: 'basePrice', oldValue: p.basePrice, newValue: r2(Number(p.basePrice) * f), note: `${pct > 0 ? '+' : ''}${pct}%${specialty ? ` em ${specialty}` : ' em toda a tabela'}` })
    return res.json({ updated: rows.length })
  } catch (e) { return fail(res, e, 'Erro ao reajustar os preços.') }
}

export async function saveSettings(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!; const b = req.body || {}
    const before = await loadPriceSettings(clinicId)
    const pct = (v: unknown, d: number) => Math.min(100, Math.max(0, num(v, d)))
    const cnt = (v: unknown, d: number) => Math.min(60, Math.max(1, Math.floor(num(v, d))))
    const rates = (v: any) => { const o: Record<string, number> = {}; if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (x === '' || x === null) continue; const n = num(x, NaN); if (Number.isFinite(n) && n >= 0 && n <= 30) o[String(Math.floor(Number(k)))] = n } return o }
    const next: PriceSettings = {
      pixDiscount: pct(b.pixDiscount, before.pixDiscount), cashDiscount: pct(b.cashDiscount, before.cashDiscount), schoolDiscount: pct(b.schoolDiscount, before.schoolDiscount),
      cardFreeMax: cnt(b.cardFreeMax, before.cardFreeMax), cardMax: cnt(b.cardMax, before.cardMax), boletoFreeMax: cnt(b.boletoFreeMax, before.boletoFreeMax), boletoMax: cnt(b.boletoMax, before.boletoMax),
      cardMonthlyRate: Math.min(30, Math.max(0, num(b.cardMonthlyRate, before.cardMonthlyRate))), boletoMonthlyRate: Math.min(30, Math.max(0, num(b.boletoMonthlyRate, before.boletoMonthlyRate))),
      cardRates: b.cardRates !== undefined ? rates(b.cardRates) : before.cardRates, boletoRates: b.boletoRates !== undefined ? rates(b.boletoRates) : before.boletoRates,
      extraDiscountMaxPct: pct(b.extraDiscountMaxPct, before.extraDiscountMaxPct), validityDays: cnt(b.validityDays, before.validityDays), notes: String(b.notes ?? before.notes).slice(0, 600),
    }
    await prisma.priceSetting.upsert({ where: { clinicId }, update: { data: next as any }, create: { clinicId, data: next as any } })
    const actor = await actorOf(req)
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof PriceSettings)[]) {
      const o = JSON.stringify(before[k]), n = JSON.stringify(next[k])
      if (o !== n) await logPriceChange(clinicId, actor, { kind: 'REGRA', field: k, oldValue: o, newValue: n })
    }
    return res.json(next)
  } catch (e) { return fail(res, e, 'Erro ao salvar as regras.') }
}

export async function history(req: AuthRequest, res: Response) {
  try {
    const rows = await prisma.priceChangeLog.findMany({ where: { clinicId: req.user!.clinicId }, orderBy: { createdAt: 'desc' }, take: 300 })
    return res.json({ rows })
  } catch (e) { return fail(res, e, 'Erro ao carregar o histórico.') }
}

export async function simulate(req: AuthRequest, res: Response) {
  try { return res.json(await buildQuote(req.user!.clinicId, await pricingAccess(req.user!), req.body || {})) } catch (e) { return fail(res, e, 'Erro ao simular.') }
}

export async function saveQuote(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!; const b = req.body || {}
    const patientName = String(b.patientName || '').trim()
    if (!patientName) return res.status(400).json({ error: 'Informe o nome do paciente.' })
    const q = await buildQuote(clinicId, await pricingAccess(req.user!), b)
    if (!q.items.length) return res.status(400).json({ error: 'Escolha pelo menos um procedimento.' })
    const actor = await actorOf(req)
    const row = await prisma.priceQuote.create({ data: { id: randomUUID(), clinicId, tenantId, patientName, clinicType: q.clinicType, payment: { method: q.method, installments: q.installments, installment: q.installment, totalPaid: q.totalPaid, interest: q.interest, ratePct: q.ratePct } as any, items: q.items.map(({ cost: _c, margin: _m, ...i }: any) => i) as any, totals: { total: q.total, warnings: q.warnings } as any, notes: b.notes ? String(b.notes).slice(0, 1000) : null, createdById: actor.id, createdByName: actor.name ?? null } })
    return res.status(201).json({ id: row.id, createdAt: row.createdAt, quote: q })
  } catch (e) { return fail(res, e, 'Erro ao salvar o orçamento.') }
}

export async function listQuotes(req: AuthRequest, res: Response) {
  try {
    const rows = await prisma.priceQuote.findMany({ where: { clinicId: req.user!.clinicId }, orderBy: { createdAt: 'desc' }, take: 100 })
    return res.json({ rows })
  } catch (e) { return fail(res, e, 'Erro ao listar orçamentos.') }
}

// Cria um orçamento de verdade (o mesmo de "Orçamentos salvos") a partir da tabela de preços. Fica em aberto até ser aprovado.
export async function createBudget(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!; const b = req.body || {}
    const patient = await prisma.patient.findFirst({ where: { id: String(b.patientId || ''), clinicId, tenantId }, select: { id: true } })
    if (!patient) return res.status(404).json({ error: 'Escolha o paciente.' })
    const q = await buildQuote(clinicId, await pricingAccess(req.user!), b)
    if (!q.items.length) return res.status(400).json({ error: 'Escolha pelo menos um procedimento.' })
    const s = await loadPriceSettings(clinicId)
    const method = ({ CARTAO: 'Cartão', PIX: 'PIX', DINHEIRO: 'Dinheiro', BOLETO: 'Boleto' } as Record<string, string>)[q.method] || 'PIX'
    const items = q.items.map(({ cost: _c, margin: _m, ...i }: any) => i)
    const desc = items.map((i: any) => `${i.qty > 1 ? `${i.qty}x ` : ''}${i.name}`).join(', ').slice(0, 480)
    const row = await prisma.budget.create({ data: {
      clinicId, tenantId, patientId: patient.id, description: desc, totalAmount: q.totalPaid, installments: q.installments, installmentValue: q.installment,
      status: 'PENDING', paymentMethod: method, paymentProvider: 'MANUAL', validUntil: new Date(Date.now() + s.validityDays * 86400000),
      optionsJson: { source: 'PRICE_TABLE', scope: 'PRICE_TABLE', clinicType: q.clinicType, method: q.method, interest: q.interest, ratePct: q.ratePct, priceItems: items, notes: b.notes ? String(b.notes).slice(0, 1000) : undefined } as any,
    } })
    await writeAudit({ clinicId, tenantId, actorId: req.user!.id, module: 'budgets', action: 'create_from_price_table', entityType: 'Budget', entityId: row.id, afterData: { total: q.totalPaid, items: items.length } })
    return res.status(201).json({ id: row.id, quote: q })
  } catch (e) { return fail(res, e, 'Erro ao criar o orçamento.') }
}

// ---------- Gerador de orçamento completo (25/12/2026) ----------
import { ATENDIMENTO, buildPlan, composeFinal } from '../services/pricingPlanService'

export async function planPreview(req: AuthRequest, res: Response) {
  try { return res.json(await buildPlan(req.user!.clinicId, await pricingAccess(req.user!), req.body || {})) } catch (e) { return fail(res, e, 'Erro ao montar o orçamento.') }
}

// Guarda o orçamento na íntegra (todos os cenários, perfis e formas de pagamento). A opção aprovada é gravada depois, em planChoose.
export async function planSave(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = req.user!; const b = req.body || {}
    const patient = await prisma.patient.findFirst({ where: { id: String(b.patientId || ''), clinicId, tenantId }, select: { id: true } })
    if (!patient) return res.status(404).json({ error: 'Escolha o paciente.' })
    const plan = await buildPlan(clinicId, await pricingAccess(req.user!), b)
    const needConfirm = plan.implants.some((i) => i.mode !== 'COMPLETO')
    if (needConfirm && !b.implantConfirmed) return res.status(400).json({ error: 'Confirme com o paciente que o provisório ou a prótese definitiva não estão incluídos neste orçamento.' })
    const first = plan.scenarios[0].matrix[0].methods.find((m: any) => m.method === 'CREDITO')
    const desc = plan.lines.map((l: any) => `${l.qty > 1 ? `${l.qty}x ` : ''}${l.name}`).join(', ').slice(0, 480)
    const s = await loadPriceSettings(clinicId)
    const actor = await actorOf(req)
    const row = await prisma.budget.create({ data: {
      clinicId, tenantId, patientId: patient.id, description: desc, totalAmount: first.cashOption.totalPaid, installments: 1, installmentValue: first.cashOption.installment,
      status: 'PENDING', paymentMethod: 'Cartão', paymentProvider: 'MANUAL', validUntil: new Date(Date.now() + s.validityDays * 86400000),
      optionsJson: { source: 'PRICE_PLAN', scope: 'PRICE_TABLE', plan, chosen: null, notes: b.notes ? String(b.notes).slice(0, 500) : null, createdBy: actor.name, budgetDate: new Date().toISOString(),
        implantConfirmedAt: needConfirm ? new Date().toISOString() : null,
        // Memória do tratamento: o que ficou de fora e as fases combinadas. Alimenta avisos à recepção, ao prontuário, à equipe e ao paciente (etapa seguinte).
        memory: { notIncluded: plan.notIncluded, implants: plan.implants.map((i) => ({ name: i.name, teeth: i.teeth, mode: i.mode, material: i.material })), phases: plan.phases.map((p) => ({ phase: p.phase, procedures: p.procedures, baseTotal: p.baseTotal, done: false })), remindersPending: true } } as never,
    } })
    await writeAudit({ clinicId, tenantId, actorId: req.user!.id, module: 'budgets', action: 'create_plan', entityType: 'Budget', entityId: row.id, afterData: { lines: plan.lines.length, scenarios: plan.scenarios.length, notIncluded: plan.notIncluded } } as never).catch(() => undefined)
    return res.status(201).json({ id: row.id, plan })
  } catch (e) { return fail(res, e, 'Erro ao guardar o orçamento.') }
}

// Registra a opção que o paciente aprovou: parte (cenário, fase ou procedimentos), atendimento, forma de pagamento, entrada e parcelas.
export async function planChoose(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!; const b = req.body || {}
    const row = await prisma.budget.findFirst({ where: { id: String(req.params.id), clinicId } })
    const oj = (row?.optionsJson || {}) as any
    if (!row || oj.source !== 'PRICE_PLAN') return res.status(404).json({ error: 'Orçamento não encontrado.' })
    const at = ATENDIMENTO[String(b.atendimento)]
    if (!at) return res.status(400).json({ error: 'Escolha quem vai atender: particular, convênio ou curso.' })
    const src = b.source || {}
    const idx: number[] = Array.isArray(src.indexes) ? src.indexes.map(Number) : []
    const pieces: any[] = src.type === 'phase' ? [oj.plan.phases.find((p: any) => p.phase === Number(src.phase))]
      : src.type === 'procedures' ? idx.map((i) => oj.plan.procedures[i])
      : [oj.plan.scenarios.find((s: any) => s.key === src.key)]
    if (!pieces.length || pieces.some((x) => !x)) return res.status(400).json({ error: 'Opção inválida.' })
    const parts = pieces.map((x) => x.matrix.find((m: any) => m.profile === at.profile)?.methods.find((m: any) => m.method === b.method))
    if (parts.some((x) => !x)) return res.status(400).json({ error: 'Forma de pagamento inválida.' })
    const f = composeFinal(parts, Number(b.installments) || 1, num(b.entry))
    if (f.blocked) return res.status(403).json({ error: 'Esta condição fica abaixo do preço mínimo autorizado. Peça autorização à direção.' })
    const label = src.type === 'phase' ? `Fase ${src.phase}` : src.type === 'procedures' ? `Por procedimento: ${pieces.map((x) => x.name).join(', ')}` : oj.plan.scenarios.find((s: any) => s.key === src.key).label
    const chosen = { option: label, source: src, atendimento: b.atendimento, team: at.team, ...f, at: new Date().toISOString(), by: (await actorOf(req)).name }
    const methodName = ({ DINHEIRO: 'Dinheiro', PIX: 'PIX', DEBITO: 'Débito', CREDITO: 'Cartão', BOLETO: 'Boleto' } as Record<string, string>)[f.method] || 'PIX'
    await prisma.budget.update({ where: { id: row.id }, data: { totalAmount: f.totalPaid, installments: f.installments, installmentValue: f.installment || f.total, entryAmount: f.entry, paymentMethod: methodName, version: row.version + 1, optionsJson: { ...oj, chosen, chosenHistory: [...(oj.chosenHistory || []), chosen] } as never } })
    await writeAudit({ clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id, module: 'budgets', action: 'choose_plan_option', entityType: 'Budget', entityId: row.id, afterData: chosen } as never).catch(() => undefined)
    return res.json({ chosen })
  } catch (e) { return fail(res, e, 'Erro ao registrar a opção aprovada.') }
}
