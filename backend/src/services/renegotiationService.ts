import { prisma } from '../lib/prisma'
import { cleanDataUrl, UploadRejected } from '../lib/uploadSafety'
import { AsaasError, asaasCall, cancelAsaasPayment, createAsaasPayment, ensureAsaasCustomer, loadAsaasConn } from './asaasService'
import { buildBoletoSheet, fetchBeneficiary, fetchBoletoData, type BoletoFetched } from './boletoSheetService'

type Ctx = { clinicId: string; tenantId: string; actorId: string }
const bad = (message: string, status = 400) => Object.assign(new Error(message), { status })
const money = (v: unknown) => Math.round(Number(v || 0) * 100) / 100
const ymd = (d: Date) => d.toISOString().slice(0, 10)
const todayBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00Z`).getTime())

type PlanLine = { label: string; dueDate: string; amount: number }

// Contrato fechado: cria as parcelas novas, marca as antigas como renegociadas, gera os boletos (se a forma for boleto) e guarda tudo congelado.
export async function createRenegotiation(c: Ctx, patientId: string, b: any) {
  const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId: c.clinicId, tenantId: c.tenantId } })
  if (!patient) throw bad('Paciente não encontrado.', 404)
  const debtIds: string[] = Array.isArray(b?.debtIds) ? [...new Set<string>(b.debtIds.map(String))] : []
  if (!debtIds.length) throw bad('Selecione ao menos uma parcela para renegociar.')
  const debts = await prisma.financialEntry.findMany({ where: { id: { in: debtIds }, clinicId: c.clinicId, tenantId: c.tenantId, patientId, type: 'INCOME' } })
  if (debts.length !== debtIds.length) throw bad('Alguma parcela selecionada não pertence a este paciente ou não é uma conta a receber.')
  if (debts.some((d) => d.status !== 'PENDING')) throw bad('Alguma parcela selecionada já foi paga ou cancelada. Atualize a tela e selecione de novo.', 409)
  const principal = money(debts.reduce((s, d) => s + Number(d.amount), 0))
  if (Math.abs(principal - money(b?.principal)) > 0.01) throw bad('O valor das parcelas mudou desde que a tela foi aberta. Atualize e refaça a renegociação.', 409)

  const lines: PlanLine[] = Array.isArray(b?.lines) ? b.lines.map((l: any) => ({ label: String(l?.label || '').slice(0, 40), dueDate: String(l?.dueDate || ''), amount: money(l?.amount) })) : []
  if (!lines.length || lines.length > 61) throw bad('Cronograma inválido.')
  if (lines.some((l) => !l.label || !isDate(l.dueDate) || !(l.amount > 0))) throw bad('Cronograma com data ou valor inválido.')
  const total = money(b?.total)
  if (Math.abs(money(lines.reduce((s, l) => s + l.amount, 0)) - total) > 0.01) throw bad('A soma das parcelas não confere com o total renegociado.')
  const charges = Math.max(0, money(b?.charges))
  const discount = Math.max(0, money(b?.discount))
  if (Math.abs(principal + charges - discount - total) > 0.01) throw bad('Principal, encargos e desconto não conferem com o total.')
  const method = String(b?.paymentMethod || '').trim().slice(0, 40)
  if (!method) throw bad('Informe a forma de pagamento.')
  const contractDate = isDate(b?.contractDate) ? String(b.contractDate) : todayBr()
  const cancelOld = b?.cancelOld !== false
  const isBoleto = /boleto/i.test(method)

  // 1) novas parcelas (primeiro cria, depois cancela as antigas: se algo falhar no meio, sobra parcela a mais, nunca dívida perdida)
  const stamp = contractDate.split('-').reverse().join('/')
  const created = await prisma.$transaction(lines.map((l) => prisma.financialEntry.create({ data: {
    clinicId: c.clinicId, tenantId: c.tenantId, patientId, type: 'INCOME', description: `Renegociação de débitos — ${l.label}`, category: 'Renegociação',
    personName: patient.fullName, amount: l.amount, dueDate: new Date(`${l.dueDate}T12:00:00Z`), status: 'PENDING', paymentMethod: method, provider: isBoleto ? 'Asaas' : 'Manual',
    origin: 'RENEGOCIACAO', notes: `Contrato de renegociação de ${stamp}. Origem: ${debts.length} parcela(s) antiga(s) (R$ ${principal.toFixed(2)}).`,
    installment: l.label === 'Entrada' ? 0 : Number(/^Parcela (\d+)\//.exec(l.label)?.[1] || 0) || null, installments: lines.filter((x) => x.label !== 'Entrada').length || null,
  } })))

  // 2) parcelas antigas viram "renegociadas" (cancela também boleto/Pix em aberto no Asaas)
  const notCancelled: Array<{ id: string; description: string; reason: string }> = []
  const cancelled: string[] = []
  if (cancelOld) {
    const conn = await loadAsaasConn(c.clinicId).catch(() => null)
    for (const d of debts) {
      try {
        const open = await prisma.receivableCharge.findMany({ where: { clinicId: c.clinicId, financialEntryId: d.id, status: { notIn: ['PAGO', 'CANCELADO'] } } })
        if (open.length && !conn) throw new Error('Há boleto/Pix em aberto no Asaas e a conta Asaas não está conectada.')
        for (const ch of open) {
          try { await cancelAsaasPayment(conn!, ch.externalId, ch.installmentId) } catch (e) { if (!(e instanceof AsaasError && e.status === 404)) throw e }
          await prisma.receivableCharge.update({ where: { id: ch.id }, data: { status: 'CANCELADO' } })
          await prisma.paymentSplitLine.updateMany({ where: { chargeId: ch.id }, data: { status: 'CANCELADO' } }).catch(() => undefined)
        }
        const note = `Renegociado — contrato de reparcelamento de ${stamp}`
        await prisma.financialEntry.update({ where: { id: d.id }, data: { status: 'CANCELLED', notes: d.notes ? `${d.notes}\n${note}` : note } })
        cancelled.push(d.id)
      } catch (e) { notCancelled.push({ id: d.id, description: d.description, reason: e instanceof Error ? e.message : 'Falha ao cancelar.' }) }
    }
  }

  // 3) boletos das parcelas novas (só quando a forma é boleto); falha aqui não desfaz a renegociação: dá para emitir o que faltou depois
  let boletoErrors: string[] = []
  let pdfBase64: string | null = null
  if (isBoleto) {
    const r = await issueBoletos(c, patient, created)
    boletoErrors = r.errors
    pdfBase64 = r.pdfBase64
  }

  const row = await prisma.debtRenegotiation.create({ data: {
    clinicId: c.clinicId, tenantId: c.tenantId, patientId, contractDate: new Date(`${contractDate}T12:00:00Z`), principal, charges, discount, total, paymentMethod: method,
    snapshot: { debts: debts.map((d) => ({ id: d.id, description: d.description, installment: d.installment, installments: d.installments, amount: Number(d.amount), dueDate: ymd(d.dueDate) })), terms: b?.terms || {}, lines, cancelOld },
    oldEntryIds: cancelled, newEntryIds: created.map((e) => e.id), createdById: c.actorId,
  } })
  return { id: row.id, pdfBase64, boletoErrors, notCancelled, createdCount: created.length, patientName: patient.fullName, total }
}

type EntryRow = { id: string; description: string; amount: unknown; dueDate: Date }

// Emite (ou recupera) o boleto de cada parcela e monta a folha compacta. É seguro repetir: antes de criar, procura no Asaas
// uma cobrança já existente para a parcela (referência = id do lançamento), para nunca duplicar boleto.
async function issueBoletos(c: Ctx, patient: { id: string; fullName: string; email: string | null; phone: string | null; cpf: string | null }, entries: EntryRow[]) {
  const errors: string[] = []
  let recovered = 0
  let issued = 0
  const items: Array<{ data: BoletoFetched }> = []
  try {
    const doc = String(patient.cpf || '').replace(/\D/g, '')
    if (doc.length !== 11 && doc.length !== 14) throw new Error('O paciente precisa ter CPF ou CNPJ válido no cadastro para emitir boletos.')
    const conn = await loadAsaasConn(c.clinicId)
    if (!conn) throw new Error('Conecte a conta Asaas da clínica em Financeiro → Recebimentos online para emitir boletos.')
    const customerId = await ensureAsaasCustomer(conn, { externalReference: patient.id, name: patient.fullName, email: patient.email, phone: patient.phone, cpfCnpj: doc })
    for (const e of entries) {
      try {
        const have = await prisma.receivableCharge.findFirst({ where: { clinicId: c.clinicId, financialEntryId: e.id, billingType: 'BOLETO', status: { notIn: ['CANCELADO'] } } })
        let externalId = have?.externalId || ''
        if (!externalId) {
          let found: { id?: string; invoiceUrl?: string; status?: string } | undefined
          try { found = (await asaasCall(conn, `/payments?externalReference=${encodeURIComponent(e.id)}&limit=10`))?.data?.find((p: { status?: string }) => !['DELETED', 'REFUNDED'].includes(String(p.status))) } catch { /* sem busca: cria */ }
          const due = ymd(e.dueDate) < todayBr() ? todayBr() : ymd(e.dueDate)
          let invoiceUrl: string | undefined
          let installmentId: string | undefined
          let pixCopyPaste: string | undefined
          if (found?.id) { externalId = found.id; invoiceUrl = found.invoiceUrl; recovered++ }
          else {
            const ch = await createAsaasPayment(conn, { customerId, billingType: 'BOLETO', value: money(e.amount), dueDate: due, description: e.description.slice(0, 500), externalReference: e.id })
            externalId = ch.externalId; invoiceUrl = ch.invoiceUrl; installmentId = ch.installmentId; pixCopyPaste = ch.pixCopyPaste
            issued++
          }
          const data = await fetchBoletoData(conn, externalId)
          await prisma.$transaction([
            prisma.receivableCharge.create({ data: { clinicId: c.clinicId, tenantId: c.tenantId, financialEntryId: e.id, provider: 'ASAAS', externalId, installmentId, billingType: 'BOLETO', installmentCount: 1, value: money(e.amount), dueDate: new Date(`${due}T12:00:00Z`), status: 'PENDENTE', invoiceUrl, pixCopyPaste, barcode: data.barCode, digitableLine: data.linha, createdById: c.actorId } }),
            prisma.financialEntry.update({ where: { id: e.id }, data: { externalId, provider: 'Asaas', documentUrl: invoiceUrl || undefined, barcode: data.barCode, digitableLine: data.linha } }),
          ])
          items.push({ data })
        } else {
          items.push({ data: await fetchBoletoData(conn, externalId) })
        }
      } catch (err) { errors.push(`${e.description}: ${err instanceof Error ? err.message : 'falha ao emitir'}`) }
    }
    let pdfBase64: string | null = null
    if (items.length) {
      const benef = (await fetchBeneficiary(conn)) || { name: 'Instituto Ravel de Ensino Superior', doc: null }
      const sheet = await buildBoletoSheet(items, benef, { name: patient.fullName, doc: patient.cpf })
      pdfBase64 = Buffer.from(sheet.bytes).toString('base64')
    }
    return { pdfBase64, errors, issued, recovered }
  } catch (err) { errors.push(err instanceof Error ? err.message : 'Falha ao emitir boletos.') }
  return { pdfBase64: null as string | null, errors, issued, recovered }
}

// Emite os boletos que faltaram numa renegociação (sem duplicar os já existentes) e devolve a folha completa.
export async function retryBoletos(c: Ctx, id: string) {
  const r = await own(c, id)
  const patient = await prisma.patient.findFirst({ where: { id: r.patientId, clinicId: c.clinicId, tenantId: c.tenantId } })
  if (!patient) throw bad('Paciente não encontrado.', 404)
  const entries = await prisma.financialEntry.findMany({ where: { id: { in: r.newEntryIds }, clinicId: c.clinicId, status: 'PENDING' }, orderBy: { dueDate: 'asc' } })
  if (!entries.length) throw bad('Esta renegociação não tem parcelas em aberto.', 404)
  const out = await issueBoletos(c, patient, entries)
  return out
}

export async function listRenegotiations(c: Ctx, patientId: string) {
  const rows = await prisma.debtRenegotiation.findMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId, patientId }, orderBy: { createdAt: 'desc' }, select: { id: true, contractDate: true, status: true, principal: true, total: true, paymentMethod: true, signedName: true, signedAt: true, createdAt: true } })
  return rows.map((r) => ({ id: r.id, contractDate: ymd(r.contractDate), status: r.status, principal: Number(r.principal), total: Number(r.total), paymentMethod: r.paymentMethod, signed: Boolean(r.signedName), signedName: r.signedName, signedAt: r.signedAt, createdAt: r.createdAt }))
}

async function own(c: Ctx, id: string) {
  const r = await prisma.debtRenegotiation.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId } })
  if (!r) throw bad('Renegociação não encontrada.', 404)
  return r
}

// Dados congelados no dia do contrato, para reabrir/reimprimir o contrato com os mesmos valores.
export async function getRenegotiation(c: Ctx, id: string) {
  const r = await own(c, id)
  const s = r.snapshot as { debts?: unknown[]; terms?: unknown; lines?: unknown[] }
  return { id: r.id, patientId: r.patientId, contractDate: ymd(r.contractDate), principal: Number(r.principal), charges: Number(r.charges), discount: Number(r.discount), total: Number(r.total), paymentMethod: r.paymentMethod, debts: s.debts || [], terms: s.terms || {}, lines: s.lines || [], signed: Boolean(r.signedName), signedName: r.signedName }
}

export async function attachSigned(c: Ctx, id: string, b: any) {
  await own(c, id)
  let clean
  try { clean = await cleanDataUrl({ name: String(b?.name || 'contrato-assinado'), dataUrl: String(b?.dataUrl || '') }) } catch (e) { if (e instanceof UploadRejected) throw bad(e.message); throw e }
  await prisma.debtRenegotiation.update({ where: { id }, data: { signedName: clean.name.slice(0, 120), signedMime: clean.mime, signedData: clean.dataUrl, signedAt: new Date() } })
  return { ok: true }
}
export async function getSigned(c: Ctx, id: string) {
  const r = await own(c, id)
  if (!r.signedData) throw bad('Nenhum contrato assinado anexado.', 404)
  return { name: r.signedName, mime: r.signedMime, dataUrl: r.signedData }
}
export async function removeSigned(c: Ctx, id: string) {
  await own(c, id)
  await prisma.debtRenegotiation.update({ where: { id }, data: { signedName: null, signedMime: null, signedData: null, signedAt: null } })
  return { ok: true }
}

// Reimprime os boletos da renegociação (folha compacta) a partir das cobranças já emitidas.
export async function reprintBoletos(c: Ctx, id: string) {
  const r = await own(c, id)
  const patient = await prisma.patient.findFirst({ where: { id: r.patientId, clinicId: c.clinicId } })
  const conn = await loadAsaasConn(c.clinicId)
  if (!conn || !patient) throw bad('Conta Asaas não conectada.', 409)
  const charges = await prisma.receivableCharge.findMany({ where: { clinicId: c.clinicId, financialEntryId: { in: r.newEntryIds }, billingType: 'BOLETO', status: { notIn: ['CANCELADO'] } }, orderBy: { dueDate: 'asc' } })
  const items: Array<{ data: BoletoFetched }> = []
  for (const ch of charges) { try { items.push({ data: await fetchBoletoData(conn, ch.externalId) }) } catch { /* pula o que não carregar */ } }
  if (!items.length) throw bad('Esta renegociação não tem boletos emitidos.', 404)
  const benef = (await fetchBeneficiary(conn)) || { name: 'Instituto Ravel de Ensino Superior', doc: null }
  const sheet = await buildBoletoSheet(items, benef, { name: patient.fullName, doc: patient.cpf })
  return { pdfBase64: Buffer.from(sheet.bytes).toString('base64') }
}
