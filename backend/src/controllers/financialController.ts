import { validEntity } from '../services/entityService'
import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { AsaasError, cancelAsaasPayment, loadAsaasConn } from '../services/asaasService'
import { resolveFinancialAlertFromOperation } from '../services/financialAlertResolutionService'
import { ensureRecurringEntries } from '../services/financialPlanningService'
import { canSeePayables } from '../services/permissionService'

const PAYABLES_DENIED = { error: 'Contas a pagar são só do setor Financeiro. Peça acesso ao administrador ou ao gestor.' }

function context(req: AuthRequest) {
  if (!req.user) throw new Error('Não autenticado')
  return { clinicId: req.user.clinicId, tenantId: req.user.tenantId, actorId: req.user.id }
}

// Data só com dia (AAAA-MM-DD) vira meio-dia no horário de Brasília. Meia-noite UTC aparecia como o dia anterior no Brasil.
export function parseDay(value: unknown) {
  const raw = String(value ?? '').trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00-03:00`) : new Date(raw)
}

export async function index(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = context(req)
    await ensureRecurringEntries(clinicId, tenantId).catch((e) => console.error(e)); const payables = await canSeePayables(req.user!); const rows = await prisma.financialEntry.findMany({ where: { clinicId, tenantId, ...(payables ? {} : { type: 'INCOME' }) }, include: { patient: true }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }] })
    return res.json(rows)
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao listar lançamentos financeiros.' }) }
}

export async function store(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req)
    const b = req.body
    if (!b.description || !b.personName || !b.amount || !b.dueDate || !b.type) return res.status(400).json({ error: 'Descrição, pessoa, valor, vencimento e tipo são obrigatórios.' })
    if (String(b.type) === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json(PAYABLES_DENIED)
    const line = b.digitableLine ? String(b.digitableLine).replace(/\D/g, '').slice(0, 60) : null
    if (line) {
      const dup = await prisma.financialEntry.findFirst({ where: { clinicId, tenantId, digitableLine: line, status: { not: 'CANCELLED' } }, select: { id: true, description: true, dueDate: true } })
      if (dup) return res.status(409).json({ error: `Este boleto já está lançado (${dup.description}).` })
    }
    const row = await prisma.financialEntry.create({ data: { clinicId, tenantId, patientId: b.patientId || null, barcode: b.barcode ? String(b.barcode).replace(/\D/g, '').slice(0, 60) : null, digitableLine: line, supplier: b.supplier ? String(b.supplier).slice(0, 160) : null, costCenter: b.costCenter ? String(b.costCenter).trim().slice(0, 60) : null, accountingMode: b.accountingMode ? String(b.accountingMode) : null, type: String(b.type), description: String(b.description), category: String(b.category || 'GERAL'), personName: String(b.personName), amount: Number(b.amount), dueDate: parseDay(b.dueDate), competenceDate: b.competenceDate ? parseDay(b.competenceDate) : null, status: String(b.status || 'PENDING'), paymentMethod: b.paymentMethod ? String(b.paymentMethod) : null, provider: b.provider ? String(b.provider) : null, origin: String(b.origin || 'MANUAL'), originId: b.originId ? String(b.originId) : null, installment: b.installment ? Number(b.installment) : null, installments: b.installments ? Number(b.installments) : null, notes: b.notes ? String(b.notes) : null, supplierId: b.supplierId || null, accountingAccountId: b.accountingAccountId || null, costCenterId: b.costCenterId || null, documentNumber: b.documentNumber ? String(b.documentNumber) : null, fiscalDocumentType: b.fiscalDocumentType ? String(b.fiscalDocumentType) : null, taxWithheld: Number(b.taxWithheld || 0), netAmount: b.netAmount !== undefined && b.netAmount !== null ? Number(b.netAmount) : Number(b.amount), accountingStatus: String(b.accountingStatus || 'PENDING'), accountantNotes: b.accountantNotes ? String(b.accountantNotes) : null, recurrence: b.recurrence ? String(b.recurrence) : null, autoDebit: Boolean(b.autoDebit), issuerEntity: validEntity(clinicId, b.issuerEntity) } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_CREATE', entityType: 'FinancialEntry', entityId: row.id, afterData: row, summary: `${row.type}: ${row.description}` })
    return res.status(201).json(row)
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao criar lançamento financeiro.' }) }
}

export async function update(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req); const id = String(req.params.id)
    const existing = await prisma.financialEntry.findFirst({ where: { id, clinicId, tenantId } })
    if (!existing) return res.status(404).json({ error: 'Lançamento não encontrado.' })
    if (existing.type === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json(PAYABLES_DENIED)
    const b = req.body; const data: any = {}
    // Ninguém marca como pago por aqui: a baixa exige forma de pagamento, destino do dinheiro e comprovante (pedido de baixa + autorização).
    if ((b.status !== undefined && String(b.status).toUpperCase() === 'PAID' && existing.status !== 'PAID') || (b.paidAt && existing.status !== 'PAID')) return res.status(400).json({ error: 'Para dar baixa use o botão "Dar baixa": informe como foi pago, onde o dinheiro entrou e anexe o comprovante. A baixa só vale depois da autorização.' })
    for (const key of ['costCenter','type','description','category','personName','status','paymentMethod','provider','origin','originId','notes','externalId','documentNumber','fiscalDocumentType','accountingStatus','accountantNotes','recurrence','issuerEntity']) if (b[key] !== undefined) data[key] = key === 'issuerEntity' ? validEntity(clinicId, b[key]) : b[key]
    for (const key of ['amount','taxWithheld','netAmount']) if (b[key] !== undefined) data[key] = b[key] == null ? null : Number(b[key])
    for (const key of ['installment','installments']) if (b[key] !== undefined) data[key] = b[key] == null ? null : Number(b[key])
    if (b.patientId !== undefined) data.patientId = b.patientId || null
    if (b.autoDebit !== undefined) data.autoDebit = Boolean(b.autoDebit)
    if (b.amount !== undefined && b.notes === undefined && existing.notes && existing.notes.includes('Valor vari')) data.notes = existing.notes.split('\n').filter((l) => !l.startsWith('Valor vari')).join('\n').trim() || null
    if (b.supplierId !== undefined) data.supplierId = b.supplierId || null
    if (b.accountingAccountId !== undefined) data.accountingAccountId = b.accountingAccountId || null
    if (b.costCenterId !== undefined) data.costCenterId = b.costCenterId || null
    if (b.dueDate !== undefined) data.dueDate = parseDay(b.dueDate)
    if (b.competenceDate !== undefined) data.competenceDate = b.competenceDate ? parseDay(b.competenceDate) : null
    if (b.paidAt !== undefined) data.paidAt = b.paidAt ? new Date(b.paidAt) : null
    const row = await prisma.financialEntry.update({ where: { id }, data })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_UPDATE', entityType: 'FinancialEntry', entityId: id, beforeData: existing, afterData: row, summary: `Lançamento ${row.description} atualizado.` })
    return res.json(row)
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao atualizar lançamento.' }) }
}


// Destino do dinheiro recebido: "CAIXA" (ficou no caixa) ou "CONTA" (enviado a uma conta). Sem informar: dinheiro fica no caixa, o resto vai para conta.
export function cashDestinationOf(value: unknown, method: string | null | undefined) {
  const v = String(value || '').toUpperCase()
  if (v === 'CAIXA' || v === 'CONTA') return v
  return /dinheiro|cash/i.test(String(method || '')) ? 'CAIXA' : 'CONTA'
}

export async function settle(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req); const id = String(req.params.id)
    const existing = await prisma.financialEntry.findFirst({ where: { id, clinicId, tenantId } })
    if (!existing) return res.status(404).json({ error: 'Lançamento não encontrado.' })
    if (existing.type === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json(PAYABLES_DENIED)
    if (existing.status === 'PAID' || existing.status === 'CANCELLED') return res.status(409).json({ error: 'Este lan\u00e7amento j\u00e1 est\u00e1 baixado ou cancelado.' })
    const b = req.body || {}
    const hasMethod = typeof b.paymentMethod === 'string' && b.paymentMethod.trim()
    const isCash = /dinheiro|cash/i.test(String(b.paymentMethod || ''))
    const hasDest = (typeof b.destinationAccount === 'string' && b.destinationAccount.trim()) || (typeof b.paymentReceipt === 'string' && b.paymentReceipt.trim())
    if (!hasMethod || (!isCash && !hasDest) || (isCash && !hasDest && !(typeof b.settlementNote === 'string' && b.settlementNote.trim()))) return res.status(400).json({ error: 'Informe como foi pago e onde o dinheiro entrou (conta ou comprovante). Sem isso a baixa não é registrada.' })
    const paidAt = b.paidAt ? new Date(String(b.paidAt)) : new Date()
    if (Number.isNaN(paidAt.getTime())) return res.status(400).json({ error: 'Data de pagamento inv\u00e1lida.' })
    if (paidAt.getTime() > Date.now() + 36 * 60 * 60 * 1000) return res.status(400).json({ error: 'A data do pagamento n\u00e3o pode ser futura.' })
    const actor = await prisma.user.findFirst({ where: { id: actorId, clinicId }, select: { firstName: true, lastName: true, email: true } })
    const settledByName = actor ? (`${actor.firstName} ${actor.lastName}`.trim() || actor.email) : (req.user?.email || 'Usu\u00e1rio')
    const note = typeof b.settlementNote === 'string' ? b.settlementNote.trim().slice(0, 500) : ''
    const row = await prisma.financialEntry.update({ where: { id }, data: {
      status: 'PAID', paidAt, settledById: actorId, settledByName,
      paymentMethod: typeof b.paymentMethod === 'string' && b.paymentMethod.trim() ? b.paymentMethod.trim().slice(0, 40) : existing.paymentMethod,
      cashDestination: cashDestinationOf(b.cashDestination, typeof b.paymentMethod === 'string' && b.paymentMethod.trim() ? b.paymentMethod : existing.paymentMethod),
      destinationAccount: typeof b.destinationAccount === 'string' && b.destinationAccount.trim() ? b.destinationAccount.trim().slice(0, 80) : null,
      destinationAt: paidAt,
      paymentReceipt: typeof b.paymentReceipt === 'string' && b.paymentReceipt.trim() ? b.paymentReceipt.trim().slice(0, 120) : null,
      ...(note ? { notes: `${existing.notes ? existing.notes + '\n' : ''}[Baixa] ${note}` } : {}),
    } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_SETTLE', entityType: 'FinancialEntry', entityId: id, beforeData: existing, afterData: row, summary: `Baixa financeira: ${row.description}` })
    const resolution = await resolveFinancialAlertFromOperation({clinicId,tenantId,actorId,ipAddress:req.ip,userAgent:req.get('user-agent')},{sourceEntityType:'FinancialEntry',sourceEntityId:id,action:'SETTLEMENT'})
    return res.json({ ...row, resolutionProtocol:(resolution as any).protocol || null })
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao baixar lançamento.' }) }
}

export async function remove(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req); const id = String(req.params.id)
    const existing = await prisma.financialEntry.findFirst({ where: { id, clinicId, tenantId } })
    if (!existing) return res.status(404).json({ error: 'Lançamento não encontrado.' })
    if (existing.type === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json(PAYABLES_DENIED)
    if (existing.status === 'PAID') return res.status(409).json({ error: 'Lançamento já recebido/pago: não pode ser cancelado.' })
    const reasonText = String(req.body?.reason || '').trim().slice(0, 500)
    // Cobrança (boleto/Pix) em aberto no Asaas é cancelada junto, para o paciente não pagar um boleto que o sistema já considera cancelado.
    const openCharges = await prisma.receivableCharge.findMany({ where: { clinicId, financialEntryId: id, status: { notIn: ['PAGO', 'CANCELADO'] } } })
    if (openCharges.length) {
      const conn = await loadAsaasConn(clinicId)
      if (!conn) return res.status(409).json({ error: 'Há boleto/Pix em aberto no Asaas e a conta Asaas não está conectada. Cancele a cobrança antes.' })
      for (const charge of openCharges) {
        try { await cancelAsaasPayment(conn, charge.externalId, charge.installmentId) }
        catch (error) { if (!(error instanceof AsaasError && error.status === 404)) return res.status(422).json({ error: error instanceof Error ? error.message : 'Falha ao cancelar o boleto no Asaas.' }) }
        await prisma.receivableCharge.update({ where: { id: charge.id }, data: { status: 'CANCELADO' } })
        await prisma.paymentSplitLine.updateMany({ where: { chargeId: charge.id }, data: { status: 'CANCELADO' } }).catch(() => undefined)
      }
    }
    const who = await prisma.user.findUnique({ where: { id: actorId }, select: { firstName: true, lastName: true, email: true } })
    const stamp = `Cancelado em ${new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).split('-').reverse().join('/')} por ${who ? `${who.firstName} ${who.lastName}`.trim() || who.email : 'usuário'}${reasonText ? `. Motivo: ${reasonText}` : ''}`
    const row = await prisma.financialEntry.update({ where: { id }, data: { status: 'CANCELLED', notes: existing.notes ? `${existing.notes}\n${stamp}` : stamp } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_CANCEL', entityType: 'FinancialEntry', entityId: id, beforeData: existing, afterData: row, summary: `Lançamento cancelado: ${row.description}${reasonText ? ` — ${reasonText}` : ''}` })
    const resolution = await resolveFinancialAlertFromOperation({clinicId,tenantId,actorId,ipAddress:req.ip,userAgent:req.get('user-agent')},{sourceEntityType:'FinancialEntry',sourceEntityId:id,action:'CANCELLATION',reason:String(req.body?.reason||'Cancelado no fluxo financeiro.')})
    return res.json({ ...row, resolutionProtocol:(resolution as any).protocol || null })
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao cancelar lançamento.' }) }
}


export async function dashboard(req:AuthRequest,res:Response){
  try{const {clinicId,tenantId}=context(req);await ensureRecurringEntries(clinicId,tenantId).catch((e)=>console.error(e));const payables=await canSeePayables(req.user!);const rows=await prisma.financialEntry.findMany({where:{clinicId,tenantId,status:{not:'CANCELLED'},origin:{not:'REPASSE_INTERNO'},...(payables?{}:{type:'INCOME'})}});const now=new Date();const today=now.toISOString().slice(0,10);const income=rows.filter(x=>x.type==='INCOME');const expenses=rows.filter(x=>x.type==='EXPENSE');const sum=(xs:any[])=>xs.reduce((a,x)=>a+Number(x.amount),0);const overdue=income.filter(x=>x.status!=='PAID'&&x.dueDate.toISOString().slice(0,10)<today);const due7=new Date(now);due7.setDate(due7.getDate()+7);return res.json({receivable:sum(income.filter(x=>x.status!=='PAID')),overdue:sum(overdue),received:sum(income.filter(x=>x.status==='PAID')),payable:sum(expenses.filter(x=>x.status!=='PAID')),paidExpenses:sum(expenses.filter(x=>x.status==='PAID')),cashResult:sum(income.filter(x=>x.status==='PAID'))-sum(expenses.filter(x=>x.status==='PAID')),dueNext7Days:rows.filter(x=>x.status!=='PAID'&&x.dueDate>=now&&x.dueDate<=due7).map(x=>({id:x.id,type:x.type,description:x.description,personName:x.personName,amount:x.amount,dueDate:x.dueDate,status:x.status}))})}catch(e){console.error(e);return res.status(500).json({error:'Erro no painel financeiro.'})}
}

export async function importRules(req:AuthRequest,res:Response){try{const {clinicId,tenantId}=context(req);return res.json(await prisma.expenseImportRule.findMany({where:{clinicId,tenantId},orderBy:{name:'asc'}}))}catch(e){return res.status(500).json({error:'Erro ao listar regras.'})}}
export async function createImportRule(req:AuthRequest,res:Response){try{const {clinicId,tenantId}=context(req);const b=req.body;const row=await prisma.expenseImportRule.create({data:{clinicId,tenantId,name:String(b.name),matchText:b.matchText,matchDocument:b.matchDocument,category:String(b.category||'GERAL'),costCenter:b.costCenter,accountingMode:b.accountingMode,autoCreate:Boolean(b.autoCreate),isActive:b.isActive!==false}});return res.status(201).json(row)}catch(e){return res.status(500).json({error:'Erro ao criar regra.'})}}
export async function bankConnections(req:AuthRequest,res:Response){try{const {clinicId,tenantId}=context(req);return res.json(await prisma.bankConnection.findMany({where:{clinicId,tenantId},select:{id:true,provider:true,bankName:true,accountLabel:true,accountType:true,last4:true,isActive:true,syncMode:true,lastSyncAt:true,createdAt:true,updatedAt:true}}))}catch(e){return res.status(500).json({error:'Erro ao listar contas.'})}}


// Exclui de vez os lançamentos cancelados avulsos. Mantém os recorrentes (a chave de recorrência os recriaria como pendentes)
// e os ligados a documento fiscal. A auditoria guarda o que foi excluído.
export async function purgeCancelled(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req)
    const only = Array.isArray(req.body?.ids) ? (req.body.ids as unknown[]).map(String) : null
    const candidates = await prisma.financialEntry.findMany({
      where: { clinicId, tenantId, status: 'CANCELLED', recurrenceKey: null, ...(only ? { id: { in: only } } : {}) },
      select: { id: true, description: true, personName: true, amount: true, dueDate: true }
    })
    const fiscal = candidates.length ? await prisma.fiscalDocument.findMany({ where: { financialEntryId: { in: candidates.map(c => c.id) } }, select: { financialEntryId: true } }) : []
    const blocked = new Set(fiscal.map(f => f.financialEntryId))
    const removable = candidates.filter(c => !blocked.has(c.id))
    if (removable.length) {
      await prisma.financialEntry.deleteMany({ where: { id: { in: removable.map(c => c.id) }, clinicId, tenantId, status: 'CANCELLED' } })
      await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_PURGE', entityType: 'FinancialEntry', entityId: 'bulk', beforeData: { entries: removable }, summary: `${removable.length} lançamento(s) cancelado(s) excluído(s) definitivamente.` })
    }
    return res.json({ deleted: removable.length, keptFiscal: blocked.size })
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao excluir lançamentos cancelados.' }) }
}

// Depois de recebido: registra que o valor foi enviado a uma conta (ex.: deposito do dinheiro) ou que voltou/ficou no caixa.
export async function setDestination(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, actorId } = context(req); const id = String(req.params.id)
    const existing = await prisma.financialEntry.findFirst({ where: { id, clinicId, tenantId } })
    if (!existing || existing.status !== 'PAID') return res.status(404).json({ error: 'Lançamento pago não encontrado.' })
    if (existing.type === 'EXPENSE' && !(await canSeePayables(req.user!))) return res.status(403).json(PAYABLES_DENIED)
    const b = req.body || {}
    const dest = String(b.cashDestination || '').toUpperCase()
    if (dest !== 'CAIXA' && dest !== 'CONTA') return res.status(400).json({ error: 'Informe se o valor ficou no caixa ou foi enviado para uma conta.' })
    const account = typeof b.destinationAccount === 'string' && b.destinationAccount.trim() ? b.destinationAccount.trim().slice(0, 80) : null
    if (dest === 'CONTA' && !account) return res.status(400).json({ error: 'Informe o nome da conta que recebeu o valor.' })
    const row = await prisma.financialEntry.update({ where: { id }, data: { cashDestination: dest, destinationAccount: dest === 'CONTA' ? account : null, destinationAt: new Date() } })
    await writeAudit({ clinicId, tenantId, actorId, module: 'finance', action: 'FINANCIAL_ENTRY_DESTINATION', entityType: 'FinancialEntry', entityId: id, beforeData: { cashDestination: existing.cashDestination, destinationAccount: existing.destinationAccount }, afterData: { cashDestination: row.cashDestination, destinationAccount: row.destinationAccount }, summary: `Destino do valor: ${row.description}` })
    return res.json({ ok: true })
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Erro ao registrar o destino do valor.' }) }
}
