import { validEntity } from '../services/entityService'
import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { confirmTreatment } from '../services/treatmentStageService'
import { issueBudgetBoletos } from '../services/budgetBoletoService'

function ctx(req: AuthRequest) {
  if (!req.user) throw new Error('Não autenticado')
  return req.user
}

async function snapshotBudget(input: {
  budget: any
  reason: string
  clinicId: string
  tenantId: string
  actorId: string
  tx?: any
}) {
  const db = input.tx || prisma
  await db.budgetRevision.create({
    data: {
      clinicId: input.clinicId,
      tenantId: input.tenantId,
      budgetId: input.budget.id,
      version: input.budget.version,
      reason: input.reason,
      snapshot: input.budget,
      createdById: input.actorId,
    },
  })
}

export async function index(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const rows = await prisma.budget.findMany({
      where: { clinicId: u.clinicId, tenantId: u.tenantId },
      include: { patient: true, payments: true },
      orderBy: { createdAt: 'desc' },
    })
    return res.json(rows)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao listar orçamentos.' })
  }
}

export async function show(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const row = await prisma.budget.findFirst({
      where: { id: String(req.params.id), clinicId: u.clinicId, tenantId: u.tenantId },
      include: { patient: true, payments: true, revisions: { orderBy: { version: 'desc' } } },
    })
    if (!row) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    return res.json(row)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao buscar orçamento.' })
  }
}

export async function store(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const b = req.body
    if (!b.patientId || !b.description || !b.totalAmount || !b.validUntil) {
      return res.status(400).json({ error: 'Paciente, descrição, valor e validade são obrigatórios.' })
    }
    const patient = await prisma.patient.findFirst({ where: { id: String(b.patientId), clinicId: u.clinicId, tenantId: u.tenantId } })
    if (!patient) return res.status(404).json({ error: 'Paciente não encontrado.' })
    const installments = Math.max(1, Number(b.installments || 1))
    const total = Number(b.totalAmount)
    const row = await prisma.budget.create({
      data: {
        clinicId: u.clinicId,
        tenantId: u.tenantId,
        patientId: String(b.patientId),
        description: String(b.description),
        totalAmount: total,
        installments,
        installmentValue: Number(b.installmentValue || total / installments),
        status: String(b.status || 'PENDING'),
        discountPercent: Number(b.discountPercent || 0),
        entryAmount: Number(b.entryAmount || 0),
        monthlyRatePercent: Number(b.monthlyRatePercent || 0),
        paymentMethod: String(b.paymentMethod || 'PIX'),
        paymentProvider: String(b.paymentProvider || 'MANUAL'),
        validUntil: new Date(b.validUntil),
        optionsJson: b.optionsJson || undefined,
        simulaClinicJson: b.simulaClinicJson || undefined,
      },
    })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_CREATE', entityType: 'Budget', entityId: row.id, afterData: row, summary: `Orçamento ${row.description} criado.` })
    return res.status(201).json(row)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao criar orçamento.' })
  }
}

export async function update(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const id = String(req.params.id)
    const existing = await prisma.budget.findFirst({ where: { id, clinicId: u.clinicId, tenantId: u.tenantId } })
    if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    if (existing.status === 'CANCELLED') return res.status(409).json({ error: 'Orçamento cancelado não pode ser alterado.' })
    const b = req.body
    const data: any = { version: existing.version + 1 }
    for (const k of ['description', 'status', 'paymentMethod', 'paymentProvider', 'optionsJson', 'simulaClinicJson']) if (b[k] !== undefined) data[k] = b[k]
    for (const k of ['totalAmount', 'installmentValue', 'discountPercent', 'entryAmount', 'monthlyRatePercent']) if (b[k] !== undefined) data[k] = Number(b[k])
    if (b.installments !== undefined) data.installments = Math.max(1, Number(b.installments))
    if (b.validUntil !== undefined) data.validUntil = new Date(b.validUntil)
    const row = await prisma.$transaction(async tx => {
      await snapshotBudget({ budget: existing, reason: String(b.changeReason || 'BUDGET_UPDATE'), clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, tx })
      return tx.budget.update({ where: { id }, data })
    })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_UPDATE', entityType: 'Budget', entityId: id, beforeData: existing, afterData: row, summary: `Orçamento ${row.description} atualizado.` })
    return res.json(row)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao atualizar orçamento.' })
  }
}

export async function approve(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const id = String(req.params.id)
    const existing = await prisma.budget.findFirst({ where: { id, clinicId: u.clinicId, tenantId: u.tenantId }, include: { patient: true, payments: true } })
    if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    if (existing.status === 'APPROVED') return res.json(existing)
    if (existing.status === 'CANCELLED') return res.status(409).json({ error: 'Orçamento cancelado não pode ser aprovado.' })

    const financed = Math.max(0, existing.totalAmount - existing.entryAmount)
    const count = Math.max(1, existing.installments)
    const corrected = financed * Math.pow(1 + existing.monthlyRatePercent / 100, count)
    const installmentValue = count ? corrected / count : 0
    const provider = existing.paymentProvider
    const method = existing.paymentMethod
    const now = new Date()
    // Vencimentos escolhidos pelo paciente: 1ª parcela e (opcional) entrada. Sem escolha, mantém o padrão (mensal a partir de hoje).
    const parseDay = (v: unknown) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)) : null }
    const firstDue = parseDay(req.body?.firstDueDate)
    const entryDue = parseDay(req.body?.entryDueDate) || now
    const issuerEntity = validEntity(u.clinicId, req.body?.issuerEntity)
    const acceptedByName = req.body?.acceptedByName ? String(req.body.acceptedByName) : existing.patient.fullName
    const acceptedByDocument = req.body?.acceptedByDocument ? String(req.body.acceptedByDocument) : null
    const acceptanceEvidence = req.body?.acceptanceEvidence || { source: 'authenticated-clinic-session', acceptedAt: now.toISOString() }

    await prisma.$transaction(async tx => {
      await snapshotBudget({ budget: existing, reason: 'BUDGET_APPROVE', clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, tx })
      await tx.budget.update({
        where: { id },
        data: { status: 'APPROVED', installmentValue, version: existing.version + 1, acceptedAt: now, acceptedByName, acceptedByDocument, acceptanceEvidence },
      })
      if (existing.entryAmount > 0) {
        await tx.payment.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, budgetId: id, amount: existing.entryAmount, grossAmount: existing.entryAmount, netAmount: existing.entryAmount, method, provider, installment: 0, dueDate: entryDue, status: 'PENDING' } })
        await tx.financialEntry.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, patientId: existing.patientId, type: 'INCOME', description: `${existing.description} • Entrada`, category: 'TRATAMENTO', personName: existing.patient.fullName, amount: existing.entryAmount, dueDate: entryDue, status: 'PENDING', paymentMethod: method, provider, origin: 'BUDGET', originId: id, installment: 0, installments: count, issuerEntity } })
      }
      for (let i = 1; i <= count && financed > 0; i++) {
        const due = new Date(firstDue || now)
        if (firstDue) {
          // Mantém o mesmo dia do mês (31 vira o último dia de meses curtos).
          const day = firstDue.getUTCDate()
          due.setUTCDate(1)
          due.setUTCMonth(firstDue.getUTCMonth() + i - 1)
          const last = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 1, 0)).getUTCDate()
          due.setUTCDate(Math.min(day, last))
        } else due.setMonth(due.getMonth() + i - (existing.entryAmount > 0 ? 0 : 1))
        await tx.payment.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, budgetId: id, amount: installmentValue, grossAmount: installmentValue, netAmount: installmentValue, method, provider, installment: i, dueDate: due, status: 'PENDING' } })
        await tx.financialEntry.create({ data: { clinicId: u.clinicId, tenantId: u.tenantId, patientId: existing.patientId, type: 'INCOME', description: `${existing.description} • Parcela ${i}/${count}`, category: 'TRATAMENTO', personName: existing.patient.fullName, amount: installmentValue, dueDate: due, status: 'PENDING', paymentMethod: method, provider, origin: 'BUDGET', originId: id, installment: i, installments: count, issuerEntity } })
      }
    })
    await confirmTreatment({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id }, existing.patientId, 'orçamento aprovado')
    const row = await prisma.budget.findUnique({ where: { id }, include: { patient: true, payments: true } })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_APPROVE', entityType: 'Budget', entityId: id, beforeData: existing, afterData: row || undefined, summary: 'Orçamento aprovado com aceite registrado e contas a receber geradas.' })
    return res.json(row)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao aprovar orçamento.' })
  }
}

export async function remove(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const id = String(req.params.id)
    const existing = await prisma.budget.findFirst({ where: { id, clinicId: u.clinicId, tenantId: u.tenantId } })
    if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    const row = await prisma.$transaction(async tx => {
      await snapshotBudget({ budget: existing, reason: String(req.body?.reason || 'BUDGET_CANCEL'), clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, tx })
      return tx.budget.update({ where: { id }, data: { status: 'CANCELLED', version: existing.version + 1 } })
    })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_CANCEL', entityType: 'Budget', entityId: id, beforeData: existing, afterData: row, summary: 'Orçamento cancelado sem exclusão física.' })
    return res.json(row)
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao cancelar orçamento.' })
  }
}

// Exclusão definitiva (orçamento lançado errado). Só é permitida sem nenhum valor recebido; remove as parcelas em aberto geradas por ele.
export async function destroy(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const id = String(req.params.id)
    const existing = await prisma.budget.findFirst({ where: { id, clinicId: u.clinicId, tenantId: u.tenantId }, include: { payments: true, patient: { select: { fullName: true } } } })
    if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    const received = existing.payments.some((p) => p.status === 'PAID' || p.status === 'RECEIVED' || Boolean(p.paidDate))
    if (received) return res.status(409).json({ error: 'Este orçamento já tem valores recebidos e não pode ser excluído. Use Cancelar.' })
    await prisma.$transaction(async (tx) => {
      await tx.financialEntry.deleteMany({ where: { clinicId: u.clinicId, tenantId: u.tenantId, origin: 'BUDGET', originId: id, status: { not: 'PAID' } } })
      await tx.budget.delete({ where: { id } })
    })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_DELETE', entityType: 'Budget', entityId: id, beforeData: { ...existing, payments: undefined }, summary: `Orçamento "${existing.description}" de ${existing.patient.fullName} excluído.` })
    return res.json({ ok: true })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao excluir orçamento.' })
  }
}

// Ajuste de vencimentos de um orçamento aprovado: só parcelas ainda não recebidas.
export async function updateDueDates(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const id = String(req.params.id)
    const list: Array<{ installment: number; dueDate: string }> = Array.isArray(req.body?.dues) ? req.body.dues : []
    if (!list.length) return res.status(400).json({ error: 'Informe os vencimentos.' })
    const existing = await prisma.budget.findFirst({ where: { id, clinicId: u.clinicId, tenantId: u.tenantId }, include: { payments: true } })
    if (!existing) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    if (existing.status !== 'APPROVED') return res.status(409).json({ error: 'Só é possível alterar vencimentos de orçamento aprovado.' })
    const changes: Array<{ installment: number; from: Date; to: Date }> = []
    await prisma.$transaction(async (tx) => {
      for (const d of list) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d.dueDate || ''))
        if (!m) throw new Error('DATA')
        const to = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0))
        const pay = existing.payments.find((p) => p.installment === Number(d.installment))
        if (!pay) continue
        if (pay.status === 'PAID' || pay.status === 'RECEIVED' || pay.paidDate) continue
        if (pay.dueDate.toISOString().slice(0, 10) === to.toISOString().slice(0, 10)) continue
        await tx.payment.update({ where: { id: pay.id }, data: { dueDate: to } })
        await tx.financialEntry.updateMany({ where: { clinicId: u.clinicId, tenantId: u.tenantId, origin: 'BUDGET', originId: id, installment: pay.installment, status: { not: 'PAID' } }, data: { dueDate: to } })
        changes.push({ installment: pay.installment, from: pay.dueDate, to })
      }
    })
    if (changes.length) await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_DUE_DATES', entityType: 'Budget', entityId: id, afterData: { changes }, summary: `Vencimentos do orçamento "${existing.description}" alterados (${changes.length} parcela(s)).` })
    const row = await prisma.budget.findUnique({ where: { id }, include: { patient: true, payments: true } })
    return res.json(row)
  } catch (error) {
    if ((error as Error).message === 'DATA') return res.status(400).json({ error: 'Data inválida.' })
    console.error(error)
    return res.status(500).json({ error: 'Erro ao alterar vencimentos.' })
  }
}

export async function issueBoletos(req: AuthRequest, res: Response) {
  try {
    const u = ctx(req)
    const out = await issueBudgetBoletos({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id }, String(req.params.id))
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'finance', action: 'BUDGET_BOLETOS', entityType: 'Budget', entityId: String(req.params.id), summary: `Boletos emitidos (${out.boletos.filter((b) => !b.error).length}/${out.boletos.length}) para ${out.patientName}.` })
    return res.json(out)
  } catch (error) {
    const st = (error as { status?: number }).status
    if (st) return res.status(st).json({ error: (error as Error).message })
    console.error(error)
    return res.status(502).json({ error: (error as Error).message || 'Erro ao emitir boletos.' })
  }
}

// Envia o orçamento (PDF gerado na tela) por e-mail para o paciente, com o PDF anexado.
export async function sendByEmail(req: AuthRequest, res: Response) {
  try {
    const user = ctx(req)
    const budget = await prisma.budget.findFirst({
      where: { id: String(req.params.id), clinicId: user.clinicId, tenantId: user.tenantId },
      include: { patient: { select: { fullName: true, email: true } }, clinic: { select: { name: true, displayName: true } } } as any,
    }) as any
    if (!budget) return res.status(404).json({ error: 'Orçamento não encontrado.' })
    const to = String(req.body?.to || budget.patient?.email || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({ error: 'O paciente não tem e-mail cadastrado. Informe um e-mail válido.' })
    const pdfBase64 = String(req.body?.pdfBase64 || '')
    if (!pdfBase64 || pdfBase64.length > 6_000_000) return res.status(400).json({ error: 'PDF do orçamento ausente ou grande demais.' })
    const apiKey = String(process.env.RESEND_API_KEY || '').trim()
    if (!apiKey) return res.status(503).json({ error: 'O envio de e-mail não está configurado (RESEND_API_KEY).' })
    const clinicName = budget.clinic?.displayName || budget.clinic?.name || 'Clínica'
    const first = String(budget.patient?.fullName || 'Paciente').split(' ')[0]
    const text = [
      `Olá, ${first}!`, '',
      `Segue em anexo o orçamento do seu tratamento na ${clinicName}.`,
      `Valor total: ${Number(budget.totalAmount).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. Válido até ${new Date(budget.validUntil).toLocaleDateString('pt-BR')}.`,
      '', 'Qualquer dúvida, é só responder este e-mail.', '', clinicName,
    ].join('\n')
    const fileName = String(req.body?.fileName || 'orcamento.pdf').replace(/[^\w.\- ]+/g, '').slice(0, 80) || 'orcamento.pdf'
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${clinicName} <contato@dentalpos.com.br>`, to: [to], subject: `Orçamento do seu tratamento — ${clinicName}`, text, attachments: [{ filename: fileName, content: pdfBase64 }] }),
      signal: AbortSignal.timeout(20000),
    })
    if (!r.ok) return res.status(502).json({ error: 'Não foi possível enviar o e-mail agora. Tente de novo.' })
    await writeAudit({ clinicId: user.clinicId, tenantId: user.tenantId, actorId: user.id, module: 'finance', action: 'BUDGET_EMAILED', entityType: 'Budget', entityId: budget.id, metadata: { to } })
    return res.json({ ok: true, to })
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao enviar o orçamento por e-mail.' })
  }
}
