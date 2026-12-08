import { prisma } from '../lib/prisma'
import { decryptSecret } from './secretVault'
import { dispatchRevah } from './revahProviderService'

// E-mail da plataforma para avisos internos (relatórios, alertas): usa o remetente de e-mail da clínica, se houver,
// ou a conta da plataforma. Nunca dependa de o canal estar configurado.
export async function sendClinicEmail(clinicId: string, tenantId: string, to: string, subject: string, text: string, fromName = 'CompletoDonto') {
  const sender = await prisma.revahSender.findFirst({ where: { clinicId, tenantId, channel: 'EMAIL', isActive: true, isDefault: true } })
  let creds: Record<string, unknown> | null = null
  let from = `${fromName} <contato@dentalpos.com.br>`
  if (sender) { try { creds = decryptSecret<Record<string, unknown>>(sender.encryptedCredentials) || null; from = sender.address } catch { creds = null } }
  if ((!creds || creds.simulated === true) && process.env.RESEND_API_KEY) { creds = { apiKey: process.env.RESEND_API_KEY }; from = `${fromName} <contato@dentalpos.com.br>` }
  if (!creds) throw new Error('Canal de e-mail não configurado.')
  const r = await dispatchRevah('EMAIL', to, text, { ...creds, subject }, from)
  if (r.simulated) throw new Error('Envio de e-mail em modo simulado.')
}
