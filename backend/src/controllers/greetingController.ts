import type { Response } from 'express'
import ExcelJS from 'exceljs'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import { writeAudit } from '../services/auditService'
import { greetingOverview, greetingWhatsappRows, sendGreetingEmails } from '../services/greetingService'

const fail = (res: Response, e: unknown, msg: string) => { console.error('Feliz 2027:', e instanceof Error ? e.message : e); return res.status(500).json({ error: msg }) }
const clinic = async (id: string) => {
  const c = await prisma.clinic.findUnique({ where: { id }, select: { id: true, tenantId: true, name: true, displayName: true } })
  if (!c) throw new Error('Clínica não encontrada.')
  return { id: c.id, tenantId: c.tenantId, name: c.displayName || c.name }
}

export async function overview(req: AuthRequest, res: Response) {
  try { const c = await clinic(req.user!.clinicId); return res.json(await greetingOverview(c.id, c.tenantId)) } catch (e) { return fail(res, e, 'Erro ao carregar.') }
}

export async function sendEmails(req: AuthRequest, res: Response) {
  try {
    const u = req.user!
    const c = await clinic(u.clinicId)
    const r = await sendGreetingEmails(c)
    await writeAudit({ clinicId: u.clinicId, tenantId: u.tenantId, actorId: u.id, module: 'marketing', action: 'GREETING_2027_EMAIL', summary: `Mensagem de Ano Novo por e-mail: ${r.sent} enviado(s), ${r.failed} falha(s), ${r.skipped} ignorado(s).` }).catch(() => undefined)
    return res.json(r)
  } catch (e) { return fail(res, e, 'Não foi possível enviar.') }
}

export async function whatsappXlsx(req: AuthRequest, res: Response) {
  try {
    const items = await greetingWhatsappRows(await clinic(req.user!.clinicId))
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Feliz 2027')
    ws.columns = [{ header: 'Paciente', key: 'n', width: 34 }, { header: 'Telefone', key: 'p', width: 18 }, { header: 'Enviado', key: 's', width: 10 }, { header: 'Clique para enviar', key: 'l', width: 28 }, { header: 'Mensagem', key: 't', width: 80 }]
    ws.getRow(1).font = { bold: true }
    for (const i of items) {
      const r = ws.addRow({ n: i.name, p: i.phone, s: '', l: { text: 'Enviar no WhatsApp', hyperlink: i.link }, t: i.text })
      r.getCell('l').font = { color: { argb: 'FF0563C1' }, underline: true }
      r.getCell('t').alignment = { wrapText: true, vertical: 'top' }
    }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', 'attachment; filename="feliz-2027-whatsapp.xlsx"')
    await wb.xlsx.write(res)
    return res.end()
  } catch (e) { return fail(res, e, 'Erro ao gerar a planilha.') }
}
