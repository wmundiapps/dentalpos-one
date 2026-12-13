import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { getUserPermissionCodes } from '../services/permissionService'
import { brtDay, debtors, recentPayers } from '../services/followUpService'
import { asaasCall, loadAsaasConn } from '../services/asaasService'

const DAY = 86400000
type Row = { title: string; detail?: string; amount?: number; path?: string; phone?: string }
type Block = { count: number; total?: number; rows: Row[] }
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '')

// Números clicáveis da tela inicial: cada um traz a lista com nomes. Contas e cobranças só para quem tem permissão financeira.
export async function numbers(req: AuthRequest, res: Response) {
  if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
  const { clinicId, tenantId, id } = req.user
  const now = new Date()
  const today = brtDay(now)
  const since = new Date(now.getTime() - DAY)
  const isAdmin = req.user.role === 'ADMIN'
  const codes = isAdmin ? [] : await getUserPermissionCodes(id).catch(() => [] as string[])
  const finance = isAdmin || codes.includes('finance.approve')
  const out: Record<string, Block> = {}

  const [lso, lo, lsoDone, loDone] = await Promise.all([
    prisma.labServiceOrder.findMany({ where: { clinicId, tenantId, status: { in: ['SENT', 'RECEIVED'] } }, select: { patientName: true, service: true, laboratoryName: true, status: true, stage: true, dueAt: true }, orderBy: { dueAt: 'asc' }, take: 200 }),
    prisma.labOrder.findMany({ where: { clinicId, tenantId, deletedAt: null, NOT: { status: 'Entregue' } }, select: { patientName: true, workType: true, status: true, dueDate: true }, orderBy: { dueDate: 'asc' }, take: 200 }),
    prisma.labServiceOrder.findMany({ where: { clinicId, tenantId, status: 'DELIVERED', deliveredAt: { gte: since } }, select: { patientName: true, service: true, laboratoryName: true, deliveredAt: true }, take: 100 }),
    prisma.labOrder.findMany({ where: { clinicId, tenantId, deletedAt: null, status: 'Entregue', deliveredAt: { gte: since } }, select: { patientName: true, workType: true, deliveredAt: true }, take: 100 }),
  ])
  const late = (d: Date | null) => (d && iso(d) < today ? ' — ATRASADO' : '')
  const labRows: Row[] = [
    ...lso.map((o) => ({ title: o.patientName, detail: `${o.service} (${o.laboratoryName}) — ${o.status === 'SENT' ? 'enviado, aguardando recebimento' : o.stage === 'FINISHED' ? 'pronto' : 'em produção'} — prazo ${o.dueAt ? dmy(iso(o.dueAt)) : 'sem data'}${late(o.dueAt)}`, path: '/laboratorio' })),
    ...lo.map((o) => ({ title: o.patientName, detail: `${o.workType} (${o.status}) — prazo ${o.dueDate ? dmy(iso(o.dueDate)) : 'sem data'}${late(o.dueDate)}`, path: '/laboratorio' })),
  ]
  out.lab = { count: labRows.length, rows: labRows }
  const doneRows: Row[] = [
    ...lsoDone.map((o) => ({ title: o.patientName, detail: `${o.service} (${o.laboratoryName}) — entregue em ${o.deliveredAt ? dmy(iso(o.deliveredAt)) : ''}`, path: '/laboratorio' })),
    ...loDone.map((o) => ({ title: o.patientName, detail: `${o.workType} — entregue em ${o.deliveredAt ? dmy(iso(o.deliveredAt)) : ''}`, path: '/laboratorio' })),
  ]
  out.delivered = { count: doneRows.length, rows: doneRows }

  let asaas: { connected: boolean; balance?: number; environment?: string; url?: string } = { connected: false }
  if (finance) {
    const last = new Date(new Date(`${today}T12:00:00Z`).getTime() + 5 * DAY).toISOString().slice(0, 10)
    const [debt, paid, expenses, conn] = await Promise.all([
      debtors(clinicId, tenantId, now),
      recentPayers(clinicId, tenantId, now, 3),
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'EXPENSE', status: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { lte: new Date(`${last}T23:59:59Z`) } }, select: { description: true, amount: true, dueDate: true, personName: true }, orderBy: { dueDate: 'asc' }, take: 300 }),
      loadAsaasConn(clinicId).catch(() => null),
    ])
    out.overdue = { count: debt.length, total: debt.reduce((a, d) => a + d.total, 0), rows: debt.map((d) => ({ title: d.name, detail: `${d.phone || 'sem telefone'} — ${d.count} lançamento(s), vencido há ${d.daysOverdue} dia(s)`, amount: d.total, phone: d.phone, path: `/pacientes/${d.patientId}` })) }
    out.paid = { count: paid.length, total: paid.reduce((a, p) => a + p.amount, 0), rows: paid.map((p) => ({ title: p.name, detail: `${p.description} — ${p.method || 'forma não informada'} — ${dmy(iso(p.paidAt))}`, amount: p.amount, phone: p.phone, path: '/financeiro?tipo=Receita' })) }
    const exp = expenses.map((e) => ({ day: iso(e.dueDate as Date), title: `${e.description}${e.personName ? ` (${e.personName})` : ''}`, amount: Number(e.amount) }))
    const upcoming = exp.filter((e) => e.day >= today)
    out.payables = { count: exp.length, total: exp.reduce((a, e) => a + e.amount, 0), rows: exp.map((e) => ({ title: e.title, detail: e.day < today ? `VENCIDA em ${dmy(e.day)}` : e.day === today ? 'vence HOJE' : `vence em ${dmy(e.day)}`, amount: e.amount, path: '/financeiro?tipo=Despesa' })) }
    out.payablesSoon = { count: upcoming.length, total: upcoming.reduce((a, e) => a + e.amount, 0), rows: [] }
    // Novidades das últimas 72h, pagadores do mês e passivos (o que explica os números que subiram).
    const since72 = new Date(now.getTime() - 3 * DAY)
    const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
    const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0, 23, 59, 59))
    const [newOver, paidMonth, newRec, liab, monthExp] = await Promise.all([
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'INCOME', status: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { gte: since72, lt: now } }, select: { description: true, amount: true, dueDate: true, patientId: true, personName: true, patient: { select: { fullName: true, phone: true } } }, orderBy: { dueDate: 'desc' }, take: 200 }),
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'INCOME', status: 'PAID', origin: { not: 'REPASSE_INTERNO' }, paidAt: { gte: monthStart, lte: monthEnd } }, select: { description: true, amount: true, paidAt: true, paymentMethod: true, patientId: true, personName: true, patient: { select: { fullName: true, phone: true } } }, orderBy: { paidAt: 'desc' }, take: 400 }),
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'INCOME', status: { notIn: ['PAID', 'CANCELLED'] }, createdAt: { gte: since72 } }, select: { description: true, amount: true, dueDate: true, createdAt: true, origin: true, patientId: true, personName: true, patient: { select: { fullName: true, phone: true } } }, orderBy: { createdAt: 'desc' }, take: 300 }),
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'EXPENSE', status: { notIn: ['PAID', 'CANCELLED'] } }, select: { description: true, amount: true, dueDate: true, personName: true, category: true }, orderBy: { dueDate: 'asc' }, take: 500 }),
      prisma.financialEntry.findMany({ where: { clinicId, tenantId, type: 'EXPENSE', status: { not: 'CANCELLED' }, dueDate: { gte: monthStart, lte: monthEnd } }, select: { description: true, amount: true, dueDate: true, personName: true, category: true, status: true }, orderBy: { dueDate: 'asc' }, take: 500 }),
    ])
    const who = (e: { patient?: { fullName: string } | null; personName?: string | null }) => e.patient?.fullName || e.personName || '(sem nome)'
    const sum = (l: { amount: unknown }[]) => l.reduce((a, e) => a + Number(e.amount), 0)
    out.newOverdue = { count: newOver.length, total: sum(newOver), rows: newOver.map((e) => ({ title: who(e), detail: `${e.description} — venceu em ${dmy(iso(e.dueDate as Date))} e não foi pago`, amount: Number(e.amount), phone: e.patient?.phone || undefined, path: e.patientId ? `/pacientes/${e.patientId}` : '/financeiro?tipo=Receita' })) }
    out.paidMonth = { count: paidMonth.length, total: sum(paidMonth), rows: paidMonth.map((e) => ({ title: who(e), detail: `${e.description} — ${e.paymentMethod || 'forma não informada'} — pago em ${dmy(iso(e.paidAt as Date))}`, amount: Number(e.amount), phone: e.patient?.phone || undefined, path: e.patientId ? `/pacientes/${e.patientId}` : '/financeiro?tipo=Receita' })) }
    out.newReceivables = { count: newRec.length, total: sum(newRec), rows: newRec.map((e) => ({ title: who(e), detail: `${e.description} — lançado em ${dmy(iso(e.createdAt))}, vence ${dmy(iso(e.dueDate as Date))}`, amount: Number(e.amount), phone: e.patient?.phone || undefined, path: e.patientId ? `/pacientes/${e.patientId}` : '/financeiro?tipo=Receita' })) }
    out.liabilities = { count: liab.length, total: sum(liab), rows: liab.map((e) => ({ title: `${e.description}${e.personName ? ` (${e.personName})` : ''}`, detail: `${e.category || 'Despesa'} — ${iso(e.dueDate as Date) < today ? 'VENCIDA em' : 'vence em'} ${dmy(iso(e.dueDate as Date))}`, amount: Number(e.amount), path: '/financeiro?tipo=Despesa' })) }
    out.monthExpenses = { count: monthExp.length, total: sum(monthExp), rows: monthExp.map((e) => ({ title: `${e.description}${e.personName ? ` (${e.personName})` : ''}`, detail: `${e.category || 'Despesa'} — vence ${dmy(iso(e.dueDate as Date))} — ${e.status === 'PAID' ? 'PAGA' : 'a pagar'}`, amount: Number(e.amount), path: '/financeiro?tipo=Despesa' })) }
    if (conn) {
      const environment = conn.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX'
      try {
        const data = (await asaasCall(conn, '/finance/balance')) as { balance?: number }
        asaas = { connected: true, balance: Number(data?.balance ?? 0), environment, url: environment === 'PRODUCTION' ? 'https://www.asaas.com/login' : 'https://sandbox.asaas.com/login' }
      } catch {
        asaas = { connected: true, environment, url: environment === 'PRODUCTION' ? 'https://www.asaas.com/login' : 'https://sandbox.asaas.com/login' }
      }
    }
  }
  return res.json({ finance, blocks: out, asaas })
}
