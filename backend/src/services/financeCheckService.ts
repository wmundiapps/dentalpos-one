import { prisma } from '../lib/prisma'

// Conferência financeira da agenda: avisa a recepção quando o tratamento foi aprovado mas as parcelas não foram
// lançadas (ex.: só a entrada), quando o paciente tem tratamento sem nenhum lançamento, e marca a primeira consulta.
export type FinanceCheck = { kind: 'FALTAM_PARCELAS' | 'SEM_FINANCEIRO' | 'PRIMEIRA_CONSULTA'; text: string; missing?: number }

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export async function financeChecks(clinicId: string, tenantId: string, now = new Date()): Promise<Record<string, FinanceCheck>> {
  const from = new Date(now.getTime() - 86400000)
  const to = new Date(now.getTime() + 60 * 86400000)
  const appts = await prisma.appointment.findMany({
    where: { clinicId, tenantId, scheduledAt: { gte: from, lte: to }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } },
    select: { patientId: true, patient: { select: { fullName: true } } },
  })
  const ids = [...new Set(appts.map(a => a.patientId))]
  if (!ids.length) return {}
  const [budgets, entries, past] = await Promise.all([
    prisma.budget.findMany({ where: { clinicId, tenantId, patientId: { in: ids }, status: 'APPROVED' }, select: { patientId: true, description: true, totalAmount: true } }),
    prisma.financialEntry.findMany({
      where: { clinicId, tenantId, patientId: { in: ids }, type: 'INCOME', status: { not: 'CANCELLED' } },
      select: { patientId: true, description: true, amount: true, origin: true },
    }),
    prisma.appointment.groupBy({ by: ['patientId'], where: { clinicId, tenantId, patientId: { in: ids }, scheduledAt: { lt: from }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } }, _count: { _all: true } }),
  ])
  const hadBefore = new Set(past.map(p => p.patientId))
  const out: Record<string, FinanceCheck> = {}
  for (const a of appts) {
    const id = a.patientId
    const key = a.patient.fullName.trim().toLowerCase()
    if (out[key]) continue
    const myBudgets = budgets.filter(b => b.patientId === id)
    const myEntries = entries.filter(e => e.patientId === id && e.origin !== 'REPASSE_INTERNO')
    // 1) Tratamento aprovado com valor lançado menor que o total (ex.: só a entrada).
    let missing = 0
    for (const b of myBudgets) {
      const booked = myEntries.filter(e => e.description.startsWith(`${b.description} • `)).reduce((s, e) => s + e.amount, 0)
      if (booked < b.totalAmount - 1) missing += b.totalAmount - booked
    }
    if (missing > 0) { out[key] = { kind: 'FALTAM_PARCELAS', missing, text: `Conferir parcelas: faltam ${brl(missing)} lançar` }; continue }
    if (myBudgets.length || myEntries.length) continue
    // 2) Sem nenhum lançamento: primeira consulta ou tratamento sem financeiro.
    out[key] = hadBefore.has(id)
      ? { kind: 'SEM_FINANCEIRO', text: 'Lançar financeiro (nada lançado)' }
      : { kind: 'PRIMEIRA_CONSULTA', text: 'Primeira consulta – ver valor' }
  }
  return out
}
