import { prisma } from '../lib/prisma'
import { sendMail } from './followUpService'
import { whatsappPhone } from './offsmartService'

// Mensagem de Ano Novo (30/12/2026, pedido do Robson): planilha de WhatsApp e disparo de e-mail com um clique.
// Cada paciente recebe uma única vez (flag GREET_2027:<paciente>), quem pediu SAIR (EmailOptOut) fica de fora.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const firstName = (n: string) => { const f = (n.trim().split(/\s+/)[0] || '').toLowerCase(); return f.replace(/^./, c => c.toUpperCase()) }
const cardUrl = () => `${(String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br').replace(/\/$/, '')}/cards/feliz-2027.png`
const flagKey = (patientId: string) => `GREET_2027:${patientId}`

export const greetingText = (clinicName: string, patientName: string) =>
  `Olá, ${firstName(patientName)}!\n\nPassando para agradecer de coração a sua confiança e a convivência durante 2026. Foi um privilégio cuidar do seu sorriso e da sua saúde.\n\nQue 2027 chegue cheio de esperanças, saúde e muitos motivos para sorrir! 🥂✨\n\nConte sempre com a gente. Um abraço de toda a equipe da ${clinicName}.`

async function activePatients(clinicId: string, tenantId: string) {
  return prisma.patient.findMany({ where: { clinicId, tenantId, isActive: true, NOT: { status: 'Inativo' } }, select: { id: true, fullName: true, phone: true, email: true }, orderBy: { fullName: 'asc' } })
}

export async function greetingOverview(clinicId: string, tenantId: string) {
  const patients = await activePatients(clinicId, tenantId)
  const opted = new Set((await prisma.emailOptOut.findMany({ where: { clinicId }, select: { email: true } })).map(o => o.email.toLowerCase()))
  const sent = new Set((await prisma.tenantFeatureFlag.findMany({ where: { clinicId, key: { startsWith: 'GREET_2027:' } }, select: { key: true } })).map(f => f.key))
  const withEmail = patients.filter(p => EMAIL_RE.test(String(p.email || '').trim()) && !opted.has(String(p.email).trim().toLowerCase()))
  return { patients: patients.length, withEmail: withEmail.length, alreadySent: withEmail.filter(p => sent.has(flagKey(p.id))).length, withWhatsapp: patients.filter(p => whatsappPhone(p.phone)).length, cardUrl: cardUrl() }
}

export async function sendGreetingEmails(c: { id: string; tenantId: string; name: string }) {
  const patients = await activePatients(c.id, c.tenantId)
  const opted = new Set((await prisma.emailOptOut.findMany({ where: { clinicId: c.id }, select: { email: true } })).map(o => o.email.toLowerCase()))
  const sent = new Set((await prisma.tenantFeatureFlag.findMany({ where: { clinicId: c.id, key: { startsWith: 'GREET_2027:' } }, select: { key: true } })).map(f => f.key))
  let ok = 0, failed = 0, skipped = 0
  for (const p of patients) {
    const to = String(p.email || '').trim().toLowerCase()
    if (!EMAIL_RE.test(to) || to.endsWith('.invalid') || opted.has(to) || sent.has(flagKey(p.id))) { skipped++; continue }
    const body = `${greetingText(c.name, p.fullName)}\n\nVeja o nosso cartão: ${cardUrl()}\n\nPara não receber mais mensagens como esta, responda este e-mail com SAIR.`
    const done = await sendMail(to, 'Feliz 2027! Obrigado por 2026', body).catch(() => false)
    if (done) {
      ok++
      await prisma.tenantFeatureFlag.upsert({ where: { clinicId_key: { clinicId: c.id, key: flagKey(p.id) } }, update: { enabled: true }, create: { clinicId: c.id, tenantId: c.tenantId, key: flagKey(p.id), enabled: true } })
    } else failed++
  }
  return { sent: ok, failed, skipped }
}

export async function greetingWhatsappRows(c: { id: string; tenantId: string; name: string }) {
  return (await activePatients(c.id, c.tenantId)).filter(p => whatsappPhone(p.phone)).map(p => {
    const text = `${greetingText(c.name, p.fullName)}\n\nPara não receber mais mensagens como esta, responda SAIR.`
    return { name: p.fullName, phone: whatsappPhone(p.phone), text, link: `https://wa.me/${whatsappPhone(p.phone)}?text=${encodeURIComponent(text)}` }
  })
}
