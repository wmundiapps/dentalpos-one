import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { collectItems, todayBR } from '../services/dueRemindersService'

// Gestão Operacional com dados reais: vencimentos e rotinas cadastradas, autoclave, estoque baixo e validade de produtos.
const DAY = 86_400_000
const ymd = (d: Date) => d.toISOString().slice(0, 10)

export async function summary(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!
    const today = todayBR()
    const in30 = new Date(Date.now() + 30 * DAY)
    const [due, products] = await Promise.all([
      collectItems({ clinicId, today, horizon: 10, back: 60 }),
      prisma.salesProduct.findMany({ where: { clinicId, active: true }, select: { id: true, name: true, stockQuantity: true, minStock: true, expiresAt: true }, take: 3000 }),
    ])
    // Só o que é rotina da clínica (não financeiro): alvará, autoclave, outros, produtos e documentos.
    const rotinas = due.filter(i => i.source === 'CUSTOM' || i.source === 'PRODUCT' || i.source === 'HR_DOC' || i.source === 'DOCTOR_DOC')
    const row = (i: typeof due[number]) => ({ title: i.title, detail: i.daysLeft < 0 ? `Atrasado há ${-i.daysLeft} dia(s) — venceu em ${i.dueDate.split('-').reverse().join('/')}` : i.daysLeft === 0 ? 'Vence hoje' : `Vence em ${i.daysLeft} dia(s) — ${i.dueDate.split('-').reverse().join('/')}`, path: i.path, daysLeft: i.daysLeft })
    const hoje = rotinas.filter(i => i.daysLeft <= 0)
    const manut = rotinas.filter(i => i.source === 'CUSTOM' && i.kind === 'AUTOCLAVE')
    const compra = products.filter(p => Number(p.minStock) > 0 && Number(p.stockQuantity) <= Number(p.minStock))
    const vencendo = products.filter(p => p.expiresAt && Number(p.stockQuantity) > 0 && p.expiresAt <= in30)
    return res.json({
      today,
      hoje: hoje.map(row),
      manutencoes: manut.map(row),
      compras: compra.map(p => ({ title: p.name, detail: `Estoque ${Number(p.stockQuantity)} (mínimo ${Number(p.minStock)})`, path: '/estoque' })),
      validade: vencendo.map(p => ({ title: p.name, detail: `${Number(p.stockQuantity)} em estoque — validade ${ymd(p.expiresAt!).split('-').reverse().join('/')}${p.expiresAt! < new Date() ? ' (VENCIDO)' : ''}`, path: '/estoque' })),
      proximos: rotinas.filter(i => i.daysLeft > 0).map(row),
    })
  } catch (e) {
    console.error('Gestão operacional:', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Erro ao carregar a gestão operacional.' })
  }
}
