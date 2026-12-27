import { PDFDocument } from 'pdf-lib'
import { buildBoletoSheet, fetchBeneficiary, fetchBoletoData, type BoletoFetched } from './boletoSheetService'
import { prisma } from '../lib/prisma'
import { cleanDataUrl, UploadRejected } from '../lib/uploadSafety'
import { AsaasError, asaasCall, createAsaasPayment, ensureAsaasCustomer, loadAsaasConn } from './asaasService'

const ymd = (d: Date) => d.toISOString().slice(0, 10)
const todayBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)
const money = (v: unknown) => Math.round(Number(v || 0) * 100) / 100
const ACTIVE = ['PENDENTE', 'VENCIDO']
type Ctx = { clinicId: string; tenantId: string; actorId: string }
const bad = (message: string, status = 400) => Object.assign(new Error(message), { status })

export const courseRow = (c: { id: string; name: string; category: string; workloadHours: number | null; price: unknown; maxInstallments: number; description: string | null; isActive: boolean; publicSale?: boolean; headline?: string | null; bannerUrl?: string | null; checkoutUrl?: string | null; accessUrl?: string | null }) =>
  ({ publicSale: Boolean(c.publicSale), headline: c.headline || null, bannerUrl: c.bannerUrl || null, checkoutUrl: c.checkoutUrl || null, accessUrl: c.accessUrl || null, id: c.id, name: c.name, category: c.category, workloadHours: c.workloadHours, price: money(c.price), maxInstallments: c.maxInstallments, description: c.description, isActive: c.isActive })

export async function listCourses(c: Ctx) {
  const rows = await prisma.academicCourse.findMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId }, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] })
  return rows.map(courseRow)
}

function httpsUrl(v: unknown, label: string) {
  const raw = String(v || '').trim()
  if (!raw) return null
  try { const u = new URL(raw); if (u.protocol !== 'https:') throw new Error('x'); return u.toString().slice(0, 500) } catch { throw bad(`O link de ${label} precisa começar com https://`) }
}
export async function saveCourse(c: Ctx, id: string | null, b: any) {
  const name = String(b?.name || '').trim()
  if (name.length < 3) throw bad('Informe o nome do curso.')
  const price = money(b?.price)
  if (!(price >= 0)) throw bad('Valor inválido.')
  const data = {
    name, category: String(b?.category || 'Especialização').trim() || 'Especialização',
    workloadHours: b?.workloadHours ? Math.max(1, Math.round(Number(b.workloadHours))) : null,
    price, maxInstallments: Math.min(60, Math.max(1, Math.round(Number(b?.maxInstallments || 12)))),
    description: String(b?.description || '').trim() || null, isActive: b?.isActive === undefined ? true : Boolean(b.isActive),
    publicSale: Boolean(b?.publicSale), headline: String(b?.headline || '').trim().slice(0, 200) || null,
    bannerUrl: httpsUrl(b?.bannerUrl, 'banner'), checkoutUrl: httpsUrl(b?.checkoutUrl, 'checkout'), accessUrl: httpsUrl(b?.accessUrl, 'conteúdo'),
  }
  if (data.publicSale || data.checkoutUrl) {
    const { sellerStatus } = await import('./courseSalesService')
    const seller = await sellerStatus(c.clinicId)
    if (!seller.own) {
      if (!seller.walletId) throw bad('Para vender cursos, cadastre antes a sua carteira Asaas (80% do valor líquido para você, 20% para o CompletoDonto).')
      if (data.checkoutUrl) throw bad('Autores usam o checkout do CompletoDonto (Asaas), que faz a divisão automática. Deixe o checkout externo em branco.')
    }
  }
  if (id) {
    const own = await prisma.academicCourse.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId } })
    if (!own) throw bad('Curso não encontrado.', 404)
    return courseRow(await prisma.academicCourse.update({ where: { id }, data }))
  }
  return courseRow(await prisma.academicCourse.create({ data: { ...data, clinicId: c.clinicId, tenantId: c.tenantId } }))
}

// Parcela i vence no mesmo dia do mês da primeira (31 vira o último dia dos meses curtos).
function dueAt(first: string, i: number) {
  const [y, m, d] = first.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + i + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + i, Math.min(d, last), 12, 0, 0))
}

const view = (e: any, entries: Map<string, { status: string; paidAt: Date | null }>) => ({
  id: e.id, courseId: e.courseId, courseName: e.courseName, workloadHours: e.workloadHours, cohort: e.cohort,
  studentName: e.studentName, cpf: e.cpf, rg: e.rg, email: e.email, phone: e.phone, birthDate: e.birthDate ? ymd(e.birthDate) : null,
  address: e.address, city: e.city, state: e.state,
  grossAmount: money(e.grossAmount), discountAmount: money(e.discountAmount), totalAmount: money(e.totalAmount), entryAmount: money(e.entryAmount),
  installmentsCount: e.installmentsCount, paymentMethod: e.paymentMethod, status: e.status, notes: e.notes, createdAt: e.createdAt,
  installments: (e.installments || []).sort((a: any, b: any) => a.number - b.number).map((p: any) => {
    const fe = p.financialEntryId ? entries.get(p.financialEntryId) : undefined
    const paid = fe ? fe.status === 'PAID' : p.status === 'PAID'
    return { id: p.id, number: p.number, amount: money(p.amount), dueDate: ymd(p.dueDate), status: fe?.status === 'CANCELLED' ? 'CANCELLED' : paid ? 'PAID' : 'PENDING', paidAt: fe?.paidAt || p.paidAt, hasBoleto: Boolean(p.bankSlipUrl), bankSlipUrl: p.bankSlipUrl || null }
  }),
})

export async function listEnrollments(c: Ctx) {
  const rows = await prisma.academicEnrollment.findMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId }, include: { installments: true }, orderBy: { createdAt: 'desc' }, take: 500 })
  const ids = rows.flatMap((r) => r.installments.map((p) => p.financialEntryId)).filter(Boolean) as string[]
  const fes = ids.length ? await prisma.financialEntry.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, paidAt: true } }) : []
  const map = new Map(fes.map((f) => [f.id, { status: f.status, paidAt: f.paidAt }]))
  return rows.map((r) => view(r, map))
}

export async function createEnrollment(c: Ctx, b: any) {
  const course = await prisma.academicCourse.findFirst({ where: { id: String(b?.courseId || ''), clinicId: c.clinicId, tenantId: c.tenantId, isActive: true } })
  if (!course) throw bad('Escolha o curso.', 404)
  const studentName = String(b?.studentName || '').trim()
  const cpf = String(b?.cpf || '').replace(/\D/g, '')
  if (studentName.length < 5) throw bad('Informe o nome completo do aluno.')
  if (cpf.length !== 11 && cpf.length !== 14) throw bad('CPF inválido: informe 11 dígitos.')
  // Plano em faixas (ex.: 6 parcelas de 500 e 12 de 700): o total passa a ser a entrada + a soma das faixas.
  const plan: Array<{ count: number; amount: number }> = Array.isArray(b?.plan)
    ? b.plan.map((t: any) => ({ count: Math.round(Number(t?.count)), amount: money(t?.amount) })).filter((t: { count: number; amount: number }) => t.count > 0 && t.amount > 0)
    : []
  if (plan.length && plan.reduce((s, t) => s + t.count, 0) > 60) throw bad('No máximo 60 parcelas.')
  let gross = money(b?.grossAmount ?? course.price)
  let discount = Math.min(gross, Math.max(0, money(b?.discountAmount)))
  let total = money(gross - discount)
  let entry = Math.min(total, Math.max(0, money(b?.entryAmount)))
  if (plan.length) {
    entry = Math.max(0, money(b?.entryAmount))
    total = money(entry + plan.reduce((s, t) => s + t.count * t.amount, 0))
    if (gross < total) gross = total
    discount = money(gross - total)
  }
  if (!(total > 0)) throw bad('O valor do curso precisa ser maior que zero.')
  const n = plan.length ? plan.reduce((s, t) => s + t.count, 0) : Math.min(60, Math.max(1, Math.round(Number(b?.installments || 1))))
  const balance = money(total - entry)
  const first = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.firstDueDate || '')) ? String(b.firstDueDate) : ''
  if ((balance > 0 || plan.length) && !first) throw bad('Informe o vencimento da 1ª parcela.')
  const entryDue = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.entryDueDate || '')) ? String(b.entryDueDate) : todayBr()
  const method = String(b?.paymentMethod || 'Boleto')

  const parts: Array<{ number: number; amount: number; due: Date }> = []
  if (entry > 0) parts.push({ number: 0, amount: entry, due: new Date(`${entryDue}T12:00:00.000Z`) })
  if (plan.length) {
    let k = 0
    for (const t of plan) for (let j = 0; j < t.count; j++) { parts.push({ number: k + 1, amount: t.amount, due: dueAt(first, k) }); k++ }
  } else if (balance > 0) {
    const each = Math.floor((balance / n) * 100) / 100
    let acc = 0
    for (let i = 0; i < n; i++) {
      const amount = i === n - 1 ? money(balance - acc) : each
      acc = money(acc + amount)
      parts.push({ number: i + 1, amount, due: dueAt(first, i) })
    }
  }
  const birth = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.birthDate || '')) ? new Date(`${b.birthDate}T12:00:00.000Z`) : null
  const created = await prisma.$transaction(async (tx) => {
    const e = await tx.academicEnrollment.create({ data: {
      clinicId: c.clinicId, tenantId: c.tenantId, courseId: course.id, courseName: course.name, workloadHours: course.workloadHours,
      cohort: String(b?.cohort || '').trim() || null, studentName, cpf, rg: String(b?.rg || '').trim() || null, email: String(b?.email || '').trim().toLowerCase() || null,
      phone: String(b?.phone || '').trim() || null, birthDate: birth, address: String(b?.address || '').trim() || null, city: String(b?.city || '').trim() || null, state: String(b?.state || '').trim() || null,
      grossAmount: gross, discountAmount: discount, totalAmount: total, entryAmount: entry, installmentsCount: balance > 0 ? n : 0, paymentMethod: method, notes: String(b?.notes || '').trim() || null, createdById: c.actorId,
    } })
    for (const p of parts) {
      const fe = await tx.financialEntry.create({ data: {
        clinicId: c.clinicId, tenantId: c.tenantId, type: 'INCOME', description: `${course.name} • ${p.number === 0 ? 'Entrada' : `Parcela ${p.number}/${n}`}`, category: 'CURSO', personName: studentName,
        amount: p.amount, dueDate: p.due, status: 'PENDING', paymentMethod: method, origin: 'ACADEMICO', originId: e.id, installment: p.number, installments: n, issuerEntity: 'INSTITUTO_RAVEL',
      } })
      await tx.academicInstallment.create({ data: { enrollmentId: e.id, clinicId: c.clinicId, tenantId: c.tenantId, number: p.number, amount: p.amount, dueDate: p.due, financialEntryId: fe.id } })
    }
    return e.id
  })
  const full = await prisma.academicEnrollment.findUniqueOrThrow({ where: { id: created }, include: { installments: true } })
  return view(full, new Map())
}

export async function cancelEnrollment(c: Ctx, id: string, reason: string) {
  const e = await prisma.academicEnrollment.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId }, include: { installments: true } })
  if (!e) throw bad('Matrícula não encontrada.', 404)
  if (e.status === 'CANCELLED') return { ok: true }
  if (String(reason || '').trim().length < 3) throw bad('Informe o motivo do cancelamento.')
  const ids = e.installments.map((p) => p.financialEntryId).filter(Boolean) as string[]
  await prisma.$transaction([
    prisma.academicEnrollment.update({ where: { id }, data: { status: 'CANCELLED', notes: `${e.notes ? `${e.notes}\n` : ''}Cancelada: ${String(reason).trim()}` } }),
    prisma.financialEntry.updateMany({ where: { id: { in: ids }, status: 'PENDING' }, data: { status: 'CANCELLED' } }),
  ])
  return { ok: true }
}

// Emite (ou reaproveita) o boleto de cada parcela em aberto da matrícula (Asaas) e junta tudo em um PDF.
export async function issueEnrollmentBoletos(c: Ctx, id: string) {
  const e = await prisma.academicEnrollment.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId }, include: { installments: true } })
  if (!e) throw bad('Matrícula não encontrada.', 404)
  if (e.status !== 'ACTIVE') throw bad('Matrícula cancelada.', 409)
  const conn = await loadAsaasConn(c.clinicId)
  if (!conn) throw bad('Conecte a conta Asaas da clínica em Financeiro → Recebimentos online para emitir boletos.', 409)
  const doc = e.cpf.replace(/\D/g, '')
  const customerId = await ensureAsaasCustomer(conn, { externalReference: `aluno-${e.id}`, name: e.studentName, email: e.email, phone: e.phone, cpfCnpj: doc })
  const pays = e.installments.filter((p) => p.status !== 'PAID').sort((a, b) => a.number - b.number)
  const feStatus = new Map((await prisma.financialEntry.findMany({ where: { id: { in: pays.map((p) => p.financialEntryId || '') } }, select: { id: true, status: true } })).map((f) => [f.id, f.status]))
  const results: Array<{ number: number; amount: number; dueDate: string; bankSlipUrl: string | null; paymentId?: string; error?: string }> = []
  for (const p of pays) {
    const base = { number: p.number, amount: money(p.amount), dueDate: ymd(p.dueDate) }
    try {
      if (!p.financialEntryId) throw new Error('Lançamento financeiro da parcela não encontrado.')
      if (feStatus.get(p.financialEntryId) === 'PAID' || feStatus.get(p.financialEntryId) === 'CANCELLED') continue
      const existing = await prisma.receivableCharge.findFirst({ where: { clinicId: c.clinicId, financialEntryId: p.financialEntryId, status: { in: ACTIVE }, billingType: 'BOLETO' } })
      if (existing) {
        const remote = await asaasCall(conn, `/payments/${existing.externalId}`)
        const url = remote?.bankSlipUrl || existing.invoiceUrl || null
        await prisma.academicInstallment.update({ where: { id: p.id }, data: { bankSlipUrl: url } })
        results.push({ ...base, bankSlipUrl: url })
        continue
      }
      const dueDate = ymd(p.dueDate) < todayBr() ? todayBr() : ymd(p.dueDate)
      const created = await createAsaasPayment(conn, { customerId, billingType: 'BOLETO', value: money(p.amount), dueDate, description: `${e.courseName} • ${p.number === 0 ? 'Entrada' : `Parcela ${p.number}`}`.slice(0, 500), externalReference: p.financialEntryId })
      const url = (created.raw as { bankSlipUrl?: string })?.bankSlipUrl || created.invoiceUrl || null
      await prisma.$transaction(async (tx) => {
        await tx.receivableCharge.create({ data: { clinicId: c.clinicId, tenantId: c.tenantId, financialEntryId: p.financialEntryId as string, provider: 'ASAAS', externalId: created.externalId, installmentId: created.installmentId, billingType: 'BOLETO', installmentCount: 1, value: money(p.amount), dueDate: new Date(`${dueDate}T12:00:00Z`), status: 'PENDENTE', invoiceUrl: created.invoiceUrl, pixCopyPaste: created.pixCopyPaste, barcode: created.barcode, digitableLine: created.digitableLine, createdById: c.actorId } })
        await tx.financialEntry.update({ where: { id: p.financialEntryId as string }, data: { externalId: created.externalId, provider: 'Asaas', documentUrl: created.invoiceUrl || undefined, barcode: created.barcode || undefined, digitableLine: created.digitableLine || undefined } })
        await tx.academicInstallment.update({ where: { id: p.id }, data: { bankSlipUrl: url } })
      })
      results.push({ ...base, dueDate, bankSlipUrl: url, paymentId: created.externalId })
    } catch (err) {
      results.push({ ...base, bankSlipUrl: null, error: err instanceof AsaasError || err instanceof Error ? err.message : 'Falha ao emitir.' })
    }
  }
  // Folha compacta: 3 boletos por folha A4, só a ficha com código de barras e o QR Code do Pix dentro dela.
  const sheetItems: Array<{ data: BoletoFetched }> = []
  const fallback: typeof results = []
  for (const r of results) {
    if (!r.paymentId) { if (r.bankSlipUrl) fallback.push(r); continue }
    try { sheetItems.push({ data: await fetchBoletoData(conn, r.paymentId) }) } catch { fallback.push(r) }
  }
  const benef = (await fetchBeneficiary(conn)) || { name: 'Instituto Ravel de Ensino Superior', doc: null }
  const merged = await PDFDocument.create()
  let pages = 0
  if (sheetItems.length) {
    const sheet = await buildBoletoSheet(sheetItems, benef, { name: e.studentName, doc: e.cpf })
    const src = await PDFDocument.load(sheet.bytes)
    ;(await merged.copyPages(src, src.getPageIndices())).forEach((pg) => { merged.addPage(pg); pages++ })
  }
  for (const r of fallback) {
    try {
      const resp = await fetch(r.bankSlipUrl as string, { redirect: 'follow' })
      const buf = new Uint8Array(await resp.arrayBuffer())
      if (!resp.ok || String(resp.headers.get('content-type') || '').indexOf('pdf') < 0) throw new Error('PDF indisponível')
      const src = await PDFDocument.load(buf)
      ;(await merged.copyPages(src, src.getPageIndices())).forEach((pg) => { merged.addPage(pg); pages++ })
    } catch { r.error = r.error || 'Boleto emitido, mas o PDF não pôde ser baixado agora.' }
  }
  return { boletos: results, pdfBase64: pages ? Buffer.from(await merged.save()).toString('base64') : null, studentName: e.studentName }
}

// Atualiza os dados cadastrais do aluno (vale para todas as matrículas dele, pelo CPF) e as observações desta matrícula.
export async function updateStudent(c: Ctx, id: string, b: any) {
  const e = await prisma.academicEnrollment.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId } })
  if (!e) throw bad('Matrícula não encontrada.', 404)
  const txt = (v: unknown, max = 200) => { const t = String(v ?? '').trim().slice(0, max); return t || null }
  const name = String(b?.studentName ?? e.studentName).trim()
  const cpf = String(b?.cpf ?? e.cpf).replace(/\D/g, '')
  if (name.length < 5) throw bad('Informe o nome completo do aluno.')
  if (cpf.length < 11) throw bad('CPF inválido.')
  const birth = b?.birthDate ? new Date(`${String(b.birthDate).slice(0, 10)}T12:00:00Z`) : null
  if (birth && Number.isNaN(birth.getTime())) throw bad('Data de nascimento inválida.')
  await prisma.$transaction([
    prisma.academicEnrollment.updateMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId, cpf: e.cpf }, data: { studentName: name, cpf, rg: txt(b?.rg, 30), email: txt(b?.email), phone: txt(b?.phone, 30), birthDate: birth, address: txt(b?.address, 300), city: txt(b?.city, 100), state: txt(b?.state, 30) } }),
    prisma.academicEnrollment.update({ where: { id }, data: { notes: txt(b?.notes, 2000), cohort: b?.cohort !== undefined ? txt(b.cohort, 60) : e.cohort } }),
  ])
  return { ok: true }
}

async function ownEnrollment(c: Ctx, id: string) {
  const e = await prisma.academicEnrollment.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId }, select: { id: true, studentName: true } })
  if (!e) throw bad('Matrícula não encontrada.', 404)
  return e
}
export async function listDocs(c: Ctx, id: string) {
  await ownEnrollment(c, id)
  return prisma.academicEnrollmentDoc.findMany({ where: { enrollmentId: id, clinicId: c.clinicId }, select: { id: true, kind: true, name: true, mime: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50 })
}
export async function addDoc(c: Ctx, id: string, b: any) {
  await ownEnrollment(c, id)
  let clean
  try { clean = await cleanDataUrl({ name: String(b?.name || 'contrato-assinado'), dataUrl: String(b?.dataUrl || '') }) } catch (err) { if (err instanceof UploadRejected) throw bad(err.message); throw err }
  const count = await prisma.academicEnrollmentDoc.count({ where: { enrollmentId: id } })
  if (count >= 20) throw bad('Limite de 20 anexos por matrícula.')
  const row = await prisma.academicEnrollmentDoc.create({ data: { enrollmentId: id, clinicId: c.clinicId, tenantId: c.tenantId, kind: 'CONTRATO_ASSINADO', name: clean.name.slice(0, 120), mime: clean.mime, dataUrl: clean.dataUrl, createdById: c.actorId }, select: { id: true, kind: true, name: true, mime: true, createdAt: true } })
  return row
}
export async function getDoc(c: Ctx, id: string, docId: string) {
  await ownEnrollment(c, id)
  const d = await prisma.academicEnrollmentDoc.findFirst({ where: { id: docId, enrollmentId: id, clinicId: c.clinicId } })
  if (!d) throw bad('Anexo não encontrado.', 404)
  return { name: d.name, mime: d.mime, dataUrl: d.dataUrl }
}
// Baixa manual de uma parcela (quando o pagamento do boleto não caiu sozinho). Exige o comprovante (número e/ou arquivo).
export async function settleInstallment(c: Ctx, id: string, instId: string, b: any) {
  const e = await ownEnrollment(c, id)
  const inst = await prisma.academicInstallment.findFirst({ where: { id: instId, enrollmentId: id } })
  if (!inst || !inst.financialEntryId) throw bad('Parcela não encontrada.', 404)
  const fe = await prisma.financialEntry.findFirst({ where: { id: inst.financialEntryId, clinicId: c.clinicId, tenantId: c.tenantId } })
  if (!fe) throw bad('Lançamento financeiro da parcela não encontrado.', 404)
  if (fe.status === 'PAID') throw bad('Esta parcela já está paga.', 409)
  if (fe.status === 'CANCELLED') throw bad('Esta parcela está cancelada.', 409)
  const method = String(b?.paymentMethod || '').trim().slice(0, 40)
  if (!method) throw bad('Informe a forma de pagamento.')
  const receipt = String(b?.paymentReceipt || '').trim().slice(0, 120)
  const hasFile = Boolean(b?.dataUrl)
  if (!receipt && !hasFile) throw bad('Informe o número do comprovante ou anexe o comprovante de pagamento.')
  const paidAt = b?.paidAt ? new Date(String(b.paidAt)) : new Date()
  if (Number.isNaN(paidAt.getTime())) throw bad('Data de pagamento inválida.')
  if (paidAt.getTime() > Date.now() + 36 * 3600000) throw bad('A data do pagamento não pode ser futura.')
  let clean: { name: string; mime: string; dataUrl: string } | null = null
  if (hasFile) {
    try { clean = await cleanDataUrl({ name: String(b?.name || 'comprovante'), dataUrl: String(b.dataUrl) }) } catch (err) { if (err instanceof UploadRejected) throw bad(err.message); throw err }
  }
  const actor = await prisma.user.findFirst({ where: { id: c.actorId, clinicId: c.clinicId }, select: { firstName: true, lastName: true, email: true } })
  const settledByName = actor ? (`${actor.firstName} ${actor.lastName}`.trim() || actor.email) : 'Usuário'
  const isCash = /dinheiro|cash/i.test(method)
  const note = String(b?.note || '').trim().slice(0, 400)
  const label = inst.number === 0 ? 'entrada' : `parcela ${inst.number}`
  await prisma.$transaction(async (tx) => {
    await tx.financialEntry.update({ where: { id: fe.id }, data: {
      status: 'PAID', paidAt, settledById: c.actorId, settledByName, paymentMethod: method,
      cashDestination: isCash ? 'CAIXA' : 'CONTA', destinationAccount: isCash ? null : (String(b?.destinationAccount || '').trim().slice(0, 80) || 'Asaas'), destinationAt: paidAt,
      paymentReceipt: receipt || 'Comprovante anexado',
      notes: `${fe.notes ? `${fe.notes}\n` : ''}[Baixa manual] ${note || 'Pagamento conferido manualmente (baixa automática não ocorreu).'}`
    } })
    await tx.academicInstallment.update({ where: { id: inst.id }, data: { status: 'PAID', paidAt } })
    if (clean) {
      const count = await tx.academicEnrollmentDoc.count({ where: { enrollmentId: id } })
      if (count >= 60) throw bad('Limite de anexos da matrícula atingido.')
      await tx.academicEnrollmentDoc.create({ data: { enrollmentId: id, clinicId: c.clinicId, tenantId: c.tenantId, kind: 'COMPROVANTE', name: `Comprovante ${label} — ${clean.name}`.slice(0, 120), mime: clean.mime, dataUrl: clean.dataUrl, createdById: c.actorId } })
    }
  })
  return { ok: true, studentName: e.studentName, label, amount: money(fe.amount) }
}

export async function deleteDoc(c: Ctx, id: string, docId: string) {
  await ownEnrollment(c, id)
  await prisma.academicEnrollmentDoc.deleteMany({ where: { id: docId, enrollmentId: id, clinicId: c.clinicId } })
  return { ok: true }
}
