import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { ENTITIES, INTERNAL_ORIGIN, entityLabel, entityList, entitySplitEnabled } from '../services/entityService'
import { writeAudit } from '../services/auditService'

function ctx(req: AuthRequest) {
  if (!req.user) throw new Error('Usuário não autenticado')
  return { clinicId: req.user.clinicId, tenantId: req.user.tenantId, actorId: req.user.id }
}

export async function entities(req: AuthRequest, res: Response) {
  const { clinicId } = ctx(req)
  return res.json({ enabled: entitySplitEnabled(clinicId), entities: entityList(clinicId) })
}

type Line = { received: number; toReceive: number; spent: number; toPay: number; transfersIn: number; transfersOut: number }
const blank = (): Line => ({ received: 0, toReceive: 0, spent: 0, toPay: 0, transfersIn: 0, transfersOut: 0 })

// Previsão de caixa do mês por empresa: entrou, gastou, saldo, e o que ainda falta entrar/sair. O global soma tudo SEM os repasses internos.
export async function forecast(req: AuthRequest, res: Response) {
  const { clinicId, tenantId } = ctx(req)
  if (!entitySplitEnabled(clinicId)) return res.status(404).json({ error: 'Separação por empresa não habilitada nesta clínica.' })
  const month = /^\d{4}-\d{2}$/.test(String(req.query.month || '')) ? String(req.query.month) : new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7)
  const start = new Date(`${month}-01T00:00:00Z`)
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0, 23, 59, 59))
  const rows = await prisma.financialEntry.findMany({
    where: { clinicId, tenantId, status: { not: 'CANCELLED' }, OR: [{ status: 'PAID', paidAt: { gte: start, lte: end } }, { status: { not: 'PAID' }, dueDate: { gte: start, lte: end } }] },
    select: { type: true, status: true, amount: true, issuerEntity: true, origin: true, originId: true },
    take: 8000,
  })
  const by = new Map<string, Line>(ENTITIES.map((e) => [e.code as string, blank()]))
  const global = blank()
  const robsonFrom = new Map<string, number>()
  for (const r of rows) {
    const key = by.has(r.issuerEntity || '') ? (r.issuerEntity as string) : 'INSTITUTO_RAVEL'
    const l = by.get(key)!
    const amount = Number(r.amount)
    const internal = r.origin === INTERNAL_ORIGIN
    const income = r.type === 'INCOME'
    if (internal) {
      if (income) { l.transfersIn += amount; if (key === 'ROBSON') robsonFrom.set(r.originId || '?', (robsonFrom.get(r.originId || '?') || 0) + amount) } else l.transfersOut += amount
      continue
    }
    const paid = r.status === 'PAID'
    if (income) { if (paid) { l.received += amount; global.received += amount } else { l.toReceive += amount; global.toReceive += amount } }
    else if (paid) { l.spent += amount; global.spent += amount } else { l.toPay += amount; global.toPay += amount }
  }
  const view = (code: string, label: string, l: Line) => ({
    code, label, ...l,
    balance: l.received + l.transfersIn - l.spent - l.transfersOut, // saldo realizado (já com repasses)
    projected: l.received + l.transfersIn + l.toReceive - l.spent - l.transfersOut - l.toPay, // previsão até o fim do mês
  })
  return res.json({
    month,
    entities: ENTITIES.map((e) => view(e.code, e.label, by.get(e.code)!)),
    global: { ...global, balance: global.received - global.spent, projected: global.received + global.toReceive - global.spent - global.toPay },
    robsonFrom: [...robsonFrom.entries()].map(([code, amount]) => ({ code, label: entityLabel(code), amount })),
  })
}

// Retirada: o dinheiro sai de uma empresa como despesa (pró-labore ou distribuição de lucro) e entra para o beneficiário como receita.
export async function transfer(req: AuthRequest, res: Response) {
  const { clinicId, tenantId, actorId } = ctx(req)
  if (!entitySplitEnabled(clinicId)) return res.status(404).json({ error: 'Separação por empresa não habilitada nesta clínica.' })
  const b = req.body || {}
  const from = String(b.from || ''), to = String(b.to || ''), amount = Number(b.amount)
  const kind = b.kind === 'PRO_LABORE' ? 'PRO_LABORE' : 'DISTRIBUICAO_LUCRO'
  const valid = new Set<string>(ENTITIES.map((e) => e.code))
  if (!valid.has(from) || !valid.has(to) || from === to) return res.status(400).json({ error: 'Escolha de qual empresa sai e para quem vai (diferentes).' })
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Informe um valor maior que zero.' })
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || '')) ? String(b.date) : new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)
  const when = new Date(`${day}T12:00:00Z`)
  const label = kind === 'PRO_LABORE' ? 'Pró-labore' : 'Distribuição de lucro'
  const note = b.note ? String(b.note).slice(0, 300) : null
  const common = { clinicId, tenantId, amount, dueDate: when, competenceDate: when, status: 'PAID', paidAt: when, paymentMethod: 'Transferência', provider: 'Manual', origin: INTERNAL_ORIGIN, settledById: actorId, notes: note }
  const [expense, income] = await prisma.$transaction([
    prisma.financialEntry.create({ data: { ...common, type: 'EXPENSE', description: `${label} para ${entityLabel(to)}`, category: kind, personName: entityLabel(to), issuerEntity: from, originId: to } }),
    prisma.financialEntry.create({ data: { ...common, type: 'INCOME', description: `${label} recebido de ${entityLabel(from)}`, category: 'REPASSE', personName: entityLabel(from), issuerEntity: to, originId: from } }),
  ])
  await writeAudit({ clinicId, tenantId, actorId, module: 'FINANCEIRO', action: 'ENTITY_TRANSFER', entityType: 'FinancialEntry', entityId: expense.id, summary: `${label}: ${entityLabel(from)} → ${entityLabel(to)} R$ ${amount.toFixed(2)}`, metadata: { from, to, amount, kind, incomeId: income.id } }).catch(() => undefined)
  return res.status(201).json({ ok: true, expenseId: expense.id, incomeId: income.id })
}
