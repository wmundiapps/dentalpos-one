import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import ExcelJS from 'exceljs'
import { prisma } from '../lib/prisma'
import { writeAudit } from '../services/auditService'
import { MAX_AMOUNT, VALID_MONTHS, clampAmount, loadSettings, saveSettings, sendBlast, whatsappPhone, whatsappText } from '../services/offsmartService'

const fail = (res: Response, e: unknown, msg: string, status = 500) => { console.error('Offsmart:', e instanceof Error ? e.message : e); return res.status(status).json({ error: msg }) }
const clinicInfo = async (clinicId: string) => {
  const c = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, tenantId: true, name: true, displayName: true, phone: true, email: true } })
  if (!c) throw new Error('Clínica não encontrada.')
  return { id: c.id, tenantId: c.tenantId, name: c.displayName || c.name, phone: c.phone, email: c.email }
}
const statusOf = (v: { status: string; expiresAt: Date }) => (v.status === 'USED' ? 'USED' : v.expiresAt.getTime() < Date.now() ? 'EXPIRED' : 'ACTIVE')

export async function overview(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!
    const s = await loadSettings(clinicId)
    const all = await prisma.offsmartVoucher.findMany({ where: { clinicId }, select: { status: true, expiresAt: true, emailedAt: true, whatsappSentAt: true, amount: true, usedAmount: true } }).catch(() => [])
    const st = { issued: all.length, active: 0, used: 0, expired: 0, emailed: 0, whatsappSent: 0, usedTotal: 0 }
    for (const v of all) {
      const k = statusOf(v)
      if (k === 'USED') { st.used++; st.usedTotal += Number(v.usedAmount ?? v.amount) } else if (k === 'EXPIRED') st.expired++; else st.active++
      if (v.emailedAt) st.emailed++
      if (v.whatsappSentAt) st.whatsappSent++
    }
    return res.json({ settings: { enabled: s.enabled, amount: s.amount, autoEmail: s.autoEmail }, maxAmount: MAX_AMOUNT, validMonths: VALID_MONTHS, stats: st })
  } catch (e) { return fail(res, e, 'Erro ao carregar o Offsmart.') }
}

export async function updateSettings(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const s = await loadSettings(u.clinicId)
    if (typeof req.body?.enabled === 'boolean') s.enabled = req.body.enabled
    if (typeof req.body?.autoEmail === 'boolean') s.autoEmail = req.body.autoEmail
    if (req.body?.amount !== undefined) s.amount = clampAmount(req.body.amount)
    await saveSettings(u.clinicId, u.tenantId, s)
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'offsmart', action: 'OFFSMART_SETTINGS', summary: `Offsmart: ${s.enabled ? 'ligado' : 'desligado'}, desconto R$ ${s.amount.toFixed(2)}, e-mail automático ${s.autoEmail ? 'ligado' : 'desligado'}.` }).catch(() => undefined)
    return res.json({ enabled: s.enabled, amount: s.amount, autoEmail: s.autoEmail })
  } catch (e) { return fail(res, e, 'Não foi possível salvar.') }
}

export async function blast(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const r = await sendBlast(await clinicInfo(u.clinicId))
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'offsmart', action: 'OFFSMART_BLAST', summary: `Offsmart (Natal): ${r.created} cupom(ns) criado(s), ${r.emailed} e-mail(s) enviado(s), ${r.failed} falha(s).` }).catch(() => undefined)
    return res.json(r)
  } catch (e) { return fail(res, e, e instanceof Error && /desligado/.test(e.message) ? e.message : 'Não foi possível enviar.', 400) }
}

async function rows(clinicId: string, status?: string) {
  const vs = await prisma.offsmartVoucher.findMany({ where: { clinicId }, orderBy: { issuedAt: 'desc' }, take: 2000 })
  const patients = await prisma.patient.findMany({ where: { id: { in: [...new Set(vs.map(v => v.patientId))] } }, select: { id: true, fullName: true, phone: true, email: true } })
  const byId = new Map(patients.map(p => [p.id, p]))
  return vs.map(v => ({ ...v, amount: Number(v.amount), usedAmount: v.usedAmount === null ? null : Number(v.usedAmount), status: statusOf(v), patientName: byId.get(v.patientId)?.fullName || '', phone: byId.get(v.patientId)?.phone || '', email: byId.get(v.patientId)?.email || '' })).filter(v => !status || v.status === status)
}

export async function vouchers(req: AuthRequest, res: Response) {
  try { return res.json({ vouchers: await rows(req.user!.clinicId, req.query.status ? String(req.query.status) : undefined) }) }
  catch (e) { return fail(res, e, 'Erro ao listar os cupons.') }
}

async function whatsappRows(clinicId: string) {
  const c = await clinicInfo(clinicId)
  return (await rows(clinicId, 'ACTIVE')).filter(v => whatsappPhone(v.phone)).map(v => {
    const text = whatsappText(c.name, v.patientName, { code: v.code, amount: v.amount, expiresAt: v.expiresAt })
    return { id: v.id, patientName: v.patientName, phone: v.phone, code: v.code, amount: v.amount, expiresAt: v.expiresAt, sent: Boolean(v.whatsappSentAt), link: `https://wa.me/${whatsappPhone(v.phone)}?text=${encodeURIComponent(text)}`, text }
  })
}

export async function whatsappList(req: AuthRequest, res: Response) {
  try { return res.json({ items: await whatsappRows(req.user!.clinicId) }) } catch (e) { return fail(res, e, 'Erro ao montar a lista.') }
}

export async function whatsappXlsx(req: AuthRequest, res: Response) {
  try {
    const items = await whatsappRows(req.user!.clinicId)
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('WhatsApp Offsmart')
    ws.columns = [{ header: 'Paciente', key: 'n', width: 34 }, { header: 'Telefone', key: 'p', width: 18 }, { header: 'Código', key: 'c', width: 12 }, { header: 'Desconto (R$)', key: 'a', width: 14 }, { header: 'Válido até', key: 'v', width: 12 }, { header: 'Enviado', key: 's', width: 10 }, { header: 'Clique para enviar', key: 'l', width: 28 }, { header: 'Mensagem', key: 't', width: 80 }]
    ws.getRow(1).font = { bold: true }
    items.forEach((i, idx) => {
      const r = ws.addRow({ n: i.patientName, p: i.phone, c: i.code, a: i.amount, v: new Date(i.expiresAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }), s: i.sent ? 'Sim' : '', l: { text: 'Enviar no WhatsApp', hyperlink: i.link }, t: i.text })
      r.getCell('l').font = { color: { argb: 'FF0563C1' }, underline: true }
      r.getCell('t').alignment = { wrapText: true, vertical: 'top' }
      void idx
    })
    ws.views = [{ state: 'frozen', ySplit: 1 }]
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', 'attachment; filename="offsmart-whatsapp.xlsx"')
    await wb.xlsx.write(res)
    return res.end()
  } catch (e) { return fail(res, e, 'Erro ao gerar a planilha.') }
}

export async function markWhatsappSent(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const v = await prisma.offsmartVoucher.findFirst({ where: { id: String(req.params.id), clinicId: u.clinicId } })
    if (!v) return res.status(404).json({ error: 'Cupom não encontrado.' })
    await prisma.offsmartVoucher.update({ where: { id: v.id }, data: { whatsappSentAt: new Date(), whatsappSentById: u.id } })
    return res.json({ ok: true })
  } catch (e) { return fail(res, e, 'Não foi possível marcar.') }
}

export async function redeem(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const v = await prisma.offsmartVoucher.findFirst({ where: { id: String(req.params.id), clinicId: u.clinicId } })
    if (!v) return res.status(404).json({ error: 'Cupom não encontrado.' })
    if (statusOf(v) !== 'ACTIVE') return res.status(409).json({ error: 'Este cupom já foi usado ou venceu.' })
    const used = Math.min(Number(v.amount), Math.max(0.01, Number(req.body?.amountUsed ?? v.amount) || Number(v.amount)))
    await prisma.offsmartVoucher.update({ where: { id: v.id }, data: { status: 'USED', usedAt: new Date(), usedAmount: used, usedById: u.id } })
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'offsmart', action: 'OFFSMART_REDEEM', entityType: 'Patient', entityId: v.patientId, summary: `Cupom Offsmart ${v.code} usado: R$ ${used.toFixed(2)}.` }).catch(() => undefined)
    return res.json({ ok: true, used })
  } catch (e) { return fail(res, e, 'Não foi possível dar baixa.') }
}

export async function optOut(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const s = await loadSettings(u.clinicId)
    const id = String(req.params.patientId)
    if (!s.optOut.includes(id)) s.optOut.push(id)
    await saveSettings(u.clinicId, u.tenantId, s)
    return res.json({ ok: true })
  } catch (e) { return fail(res, e, 'Não foi possível salvar.') }
}

// Cupom ativo do paciente (aparece na ficha e na agenda).
export async function forPatient(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = req.user!
    const s = await loadSettings(clinicId)
    if (!s.enabled) return res.json({ enabled: false, voucher: null })
    const v = await prisma.offsmartVoucher.findFirst({ where: { clinicId, patientId: String(req.params.id), status: 'ACTIVE', expiresAt: { gt: new Date() } }, orderBy: { issuedAt: 'desc' } }).catch(() => null)
    return res.json({ enabled: true, voucher: v ? { id: v.id, code: v.code, amount: Number(v.amount), expiresAt: v.expiresAt } : null })
  } catch (e) { return fail(res, e, 'Erro ao consultar o cupom.') }
}
