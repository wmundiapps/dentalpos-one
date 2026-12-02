import { prisma } from '../lib/prisma'
import { decryptSecret } from './secretVault'
import { dispatchRevah, type RevahChannel } from './revahProviderService'
import { brtDay, dunningMessage } from './dunningService'
import { writeAudit } from './auditService'

// "Entrar em contato agora": a recepção cobra um lançamento a receber na hora, por WhatsApp, SMS, Telegram e e-mail.
// Antes de enviar a tela mostra a mensagem e quais canais estão disponíveis; só vai o que a pessoa marcar.
export const CONTACT_CHANNELS: RevahChannel[] = ['WHATSAPP', 'SMS', 'TELEGRAM', 'EMAIL']
const DAY = 86400000
const digits = (v?: string | null) => String(v || '').replace(/\D/g, '')
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const daysBetween = (fromISO: string, toISO: string) => Math.round((new Date(`${toISO}T12:00:00Z`).getTime() - new Date(`${fromISO}T12:00:00Z`).getTime()) / DAY)

export class ContactError extends Error {
  status: number
  constructor(message: string, status = 400) { super(message); this.status = status }
}

async function plan(clinicId: string, tenantId: string, entryId: string) {
  const entry = await prisma.financialEntry.findFirst({ where: { id: entryId, clinicId, tenantId }, include: { patient: true } })
  if (!entry) throw new ContactError('Lançamento não encontrado.', 404)
  if (entry.type !== 'INCOME') throw new ContactError('Só lançamentos a receber podem ser cobrados.')
  if (entry.status === 'PAID' || entry.status === 'CANCELLED') throw new ContactError('Este lançamento já foi pago ou cancelado.', 409)
  const patient = entry.patient
  if (!patient) throw new ContactError('Este lançamento não está ligado a um paciente cadastrado.')

  const clinic = await prisma.clinic.findFirst({ where: { id: clinicId }, select: { name: true, displayName: true } })
  const clinicName = clinic?.displayName || clinic?.name || 'Clínica'
  const dueISO = brtDay(entry.dueDate)
  const daysOverdue = Math.max(0, daysBetween(dueISO, brtDay(new Date())))
  const charge = await prisma.receivableCharge.findFirst({ where: { clinicId, financialEntryId: entry.id, status: { in: ['PENDENTE', 'VENCIDO'] } }, orderBy: { createdAt: 'desc' } })
  const link = charge?.invoiceUrl || null
  const amount = Number(entry.amount)
  const first = patient.fullName.trim().split(/\s+/)[0] || 'paciente'
  let message: string
  if (daysOverdue >= 1) {
    // Nunca o texto jurídico: no contato manual a cobrança é sempre amigável.
    const stage = daysOverdue >= 30 ? 'D30' : daysOverdue >= 20 ? 'D20' : `D${Math.min(daysOverdue, 15)}`
    message = dunningMessage(stage, { patientName: patient.fullName, clinicName, amount, dueISO, daysOverdue, link })
  } else {
    message = `${clinicName}: ${first}, lembrete do pagamento de ${brl(amount)} com vencimento em ${dmy(dueISO)}.${link ? ` Para pagar agora: ${link}` : ' Para regularizar, fale com a nossa recepção.'} Se já pagou, desconsidere esta mensagem.`
  }

  const phone = digits(patient.phone)
  const contact = await prisma.revahContact.findFirst({
    where: { clinicId, OR: [{ patientId: patient.id }, ...(phone.length >= 10 ? [{ phone: { contains: phone.slice(-10) } }] : []), ...(patient.email ? [{ email: patient.email }] : [])] },
  })
  const optedOut = Boolean(contact?.optedOutAt)
  const channels = CONTACT_CHANNELS.map((channel) => {
    let destination = ''
    let reason = ''
    if (channel === 'WHATSAPP' || channel === 'SMS') {
      destination = phone.length >= 10 ? phone : ''
      if (!destination) reason = 'Paciente sem telefone cadastrado.'
    } else if (channel === 'EMAIL') {
      destination = String(patient.email || '').trim()
      if (!destination) reason = 'Paciente sem e-mail cadastrado.'
    } else {
      destination = contact?.telegramOptIn && contact.telegramChatId ? contact.telegramChatId : ''
      if (!destination) reason = 'Paciente não conectou o Telegram (precisa iniciar conversa com o robô e autorizar).'
    }
    if (destination && optedOut) { destination = ''; reason = 'O paciente pediu para não receber mensagens.' }
    return { channel, destination, available: Boolean(destination), reason }
  })
  return { entry, patient, clinicName, daysOverdue, message, channels, imported: ['CLINICORP', 'IMPORTACAO'].includes(String(entry.origin || '')) }
}

async function dispatchOne(clinicId: string, tenantId: string, channel: RevahChannel, destination: string, message: string, contactName: string): Promise<{ ok: boolean; reason?: string }> {
  const sender = await prisma.revahSender.findFirst({ where: { clinicId, tenantId, channel, isDefault: true, isActive: true } })
  const platformKey = channel === 'EMAIL' && !sender ? String(process.env.RESEND_API_KEY || '').trim() : ''
  if (!sender && !platformKey) return { ok: false, reason: `Canal ${channel} não configurado (Marketing > Canais de Envio).` }
  let credentials: Record<string, unknown> = {}
  if (sender) {
    try { credentials = decryptSecret<Record<string, unknown>>(sender.encryptedCredentials) || {} } catch { return { ok: false, reason: `Credenciais de ${channel} não puderam ser abertas.` } }
  } else credentials = { apiKey: platformKey }
  if (!Object.keys(credentials).length || credentials.simulated === true) return { ok: false, reason: `Credenciais reais de ${channel} ainda não configuradas.` }
  const address = sender ? sender.address : 'CompletoDonto <contato@dentalpos.com.br>'
  try {
    const result = await dispatchRevah(channel, destination, message, channel === 'EMAIL' ? { ...credentials, subject: 'Lembrete de pagamento' } : credentials, address)
    if (result.simulated) return { ok: false, reason: `O provedor ${result.provider} está em modo simulado.` }
    await prisma.revahMessage.create({ data: { clinicId, tenantId, senderId: sender?.id ?? null, channel, destination, content: message, contactName, provider: result.provider, providerMessageId: result.providerMessageId, status: 'SENT', sentAt: new Date() } })
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : 'Falha no envio.' }
  }
}

export async function previewContact(clinicId: string, tenantId: string, entryId: string) {
  const p = await plan(clinicId, tenantId, entryId)
  const last = await prisma.auditLog.findFirst({ where: { clinicId, action: 'DEBT_CONTACT_NOW', entityId: entryId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } })
  return {
    patientName: p.patient.fullName, amount: Number(p.entry.amount), dueISO: brtDay(p.entry.dueDate), daysOverdue: p.daysOverdue, imported: p.imported, message: p.message,
    channels: p.channels.map(({ channel, available, reason }) => ({ channel, available, reason })),
    lastContactAt: last?.createdAt || null,
  }
}

export async function sendContact(input: { clinicId: string; tenantId: string; actorId: string; entryId: string; channels: unknown; force?: boolean }) {
  const p = await plan(input.clinicId, input.tenantId, input.entryId)
  const wanted = (Array.isArray(input.channels) ? input.channels : []).map(String).filter((c): c is RevahChannel => (CONTACT_CHANNELS as string[]).includes(c))
  if (!wanted.length) throw new ContactError('Escolha ao menos um canal.')
  const last = await prisma.auditLog.findFirst({ where: { clinicId: input.clinicId, action: 'DEBT_CONTACT_NOW', entityId: input.entryId, createdAt: { gt: new Date(Date.now() - 6 * 3600000) } }, select: { id: true } })
  if (last && !input.force) throw new ContactError('Este paciente já foi contatado sobre este lançamento nas últimas 6 horas. Confirme para enviar de novo.', 409)
  const results: Array<{ channel: string; ok: boolean; reason?: string }> = []
  for (const channel of wanted) {
    const info = p.channels.find((c) => c.channel === channel)
    if (!info?.available) { results.push({ channel, ok: false, reason: info?.reason || 'Canal indisponível.' }); continue }
    results.push({ channel, ...(await dispatchOne(input.clinicId, input.tenantId, channel, info.destination, p.message, p.patient.fullName)) })
  }
  await writeAudit({ clinicId: input.clinicId, tenantId: input.tenantId, actorId: input.actorId, module: 'finance', action: 'DEBT_CONTACT_NOW', entityType: 'FinancialEntry', entityId: input.entryId, summary: `Contato de cobrança com ${p.patient.fullName}: ${results.map((r) => `${r.channel} ${r.ok ? 'enviado' : 'falhou'}`).join(', ')}.`, metadata: { results } }).catch((e: unknown) => console.error(e))
  return { results, sent: results.filter((r) => r.ok).length }
}
