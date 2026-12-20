import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { getUserPermissionCodes } from '../services/permissionService'

const DAY = 86400000

// Faixa "Resultados dos últimos 30 dias" da tela inicial: só leitura, não altera nenhum dado.
// Valores de dinheiro só para quem tem permissão financeira (mesma regra dos números do dia).
export async function results(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const { clinicId, tenantId, id } = req.user
    const now = new Date()
    const from = new Date(now.getTime() - 30 * DAY)
    const isAdmin = req.user.role === 'ADMIN'
    const codes = isAdmin ? [] : await getUserPermissionCodes(id).catch(() => [] as string[])
    const finance = isAdmin || codes.includes('finance.approve')

    // Faltas: das consultas que já deveriam ter acontecido, quantas o paciente não veio.
    const past = await prisma.appointment.groupBy({
      by: ['status'], where: { clinicId, tenantId, scheduledAt: { gte: from, lt: now }, status: { notIn: ['CANCELLED'] } }, _count: { _all: true },
    })
    const noShow = past.filter(p => p.status === 'NO_SHOW').reduce((s, p) => s + p._count._all, 0)
    const heldPlusNoShow = past.reduce((s, p) => s + p._count._all, 0)

    // Pacientes que sumiram no meio do tratamento: orçamento aprovado há mais de 45 dias, sem consulta nos últimos 45 dias nem futura.
    const cut = new Date(now.getTime() - 45 * DAY)
    const approvedOld = await prisma.budget.findMany({
      where: { clinicId, tenantId, status: 'APPROVED', acceptedAt: { lt: cut } }, select: { patientId: true, patient: { select: { fullName: true } } }, take: 1000,
    })
    const patientIds = [...new Set(approvedOld.map(b => b.patientId))]
    const active = patientIds.length
      ? await prisma.appointment.findMany({
          where: { clinicId, tenantId, patientId: { in: patientIds }, OR: [{ scheduledAt: { gte: cut } }], status: { notIn: ['CANCELLED', 'NO_SHOW'] } },
          select: { patientId: true }, distinct: ['patientId'],
        })
      : []
    const activeSet = new Set(active.map(a => a.patientId))
    const gone = patientIds.filter(p => !activeSet.has(p))
    const goneNames = [...new Set(approvedOld.filter(b => gone.includes(b.patientId)).map(b => b.patient.fullName))].slice(0, 30)

    const out: Record<string, unknown> = {
      finance,
      noShow: { count: noShow, total: heldPlusNoShow, percent: heldPlusNoShow ? Math.round((noShow / heldPlusNoShow) * 1000) / 10 : 0 },
      gone: { count: gone.length, names: goneNames },
    }

    if (finance) {
      const [created, approved] = await Promise.all([
        prisma.budget.count({ where: { clinicId, tenantId, createdAt: { gte: from }, status: { not: 'CANCELLED' } } }),
        prisma.budget.findMany({ where: { clinicId, tenantId, status: 'APPROVED', acceptedAt: { gte: from } }, select: { patientId: true, description: true, totalAmount: true } }),
      ])
      const pids = [...new Set(approved.map(b => b.patientId))]
      const entries = pids.length
        ? await prisma.financialEntry.findMany({
            where: { clinicId, tenantId, patientId: { in: pids }, type: 'INCOME', status: { not: 'CANCELLED' } },
            select: { patientId: true, description: true, amount: true, status: true },
          })
        : []
      let totalApproved = 0, booked = 0, received = 0
      for (const b of approved) {
        totalApproved += b.totalAmount
        for (const e of entries) {
          if (e.patientId !== b.patientId || !e.description.startsWith(`${b.description} • `)) continue
          booked += e.amount
          if (e.status === 'PAID') received += e.amount
        }
      }
      out.budgets = { created, approved: approved.length, approvalPercent: created ? Math.round((approved.length / created) * 1000) / 10 : 0 }
      out.money = { approved: totalApproved, booked: Math.min(booked, totalApproved), received: Math.min(received, totalApproved) }
    }
    return res.json(out)
  } catch (e) {
    console.error('dashboard/results', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível calcular os resultados.' })
  }
}
