import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'

// Presente de Natal WMundi (25/12/2026, pedido do Robson): um e-mail único para os leads da landing (tabela landing_lead)
// sobre a agenda liberada até o Natal de 2027 e o Mercado (empregos e classificados). Roda no cron, só de 25 a 31/12/2026,
// a partir das 9h de Brasília, e marca cada lead (status = 'natal-enviado') para nunca repetir. Todo e-mail leva "responda SAIR".
export const NATAL_MARK = 'natal-enviado'
const TESTE = /(@example\.com$|^robsonravel@wmundi\.com$|^dentalposcursos@|zedocugrande|^ssjd@|^joao@gmail\.com$)/i
const OK = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

export const natalSubject = '🎁 Presente de Natal da WMundi: agenda grátis até o Natal de 2027'
export function natalBody(nome: string) {
  const first = String(nome || '').trim().split(/\s+/)[0]
  return [
    `Olá${first ? `, ${first}` : ''}!`, '',
    'A WMundi preparou um presente de Natal para você, dentista:', '',
    '1. Agenda do CompletoDonto liberada até o Natal de 2027.',
    'Organize os horários, os pacientes e os lembretes da sua clínica, sem pagar nada pela agenda.', '',
    '2. Novidade: Mercado do CompletoDonto.',
    'Um banco de empregos e classificados feito para a odontologia. Você anuncia vagas, encontra profissionais (auxiliar, dentista, protético, marketing, administração) e divulga consultório para venda ou locação por dia, hora ou mês. É grátis, com 2 anúncios e 2 vagas por mês.', '',
    'Para ativar, leva 2 minutos:',
    'https://app.completodonto.com.br/cadastro', '',
    'Feliz Natal e um 2027 cheio de agenda cheia!',
    'Equipe WMundi', '',
    'Se não quiser mais receber nossos e-mails, responda SAIR.',
  ].join('\n')
}

export async function processNatalLeads(now = new Date()) {
  const today = brtDay(now)
  if (today < '2026-12-25' || today > '2026-12-31') return { sent: 0 }
  if (new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return { sent: 0 }
  const rows = await prisma.$queryRaw<Array<{ id: bigint; nome: string | null; email: string | null }>>`
    select id, nome, email from landing_lead where coalesce(status, 'novo') = 'novo' order by id limit 60`
  let sent = 0
  for (const r of rows) {
    const to = String(r.email || '').trim().toLowerCase()
    if (!OK.test(to) || TESTE.test(to)) {
      await prisma.$executeRaw`update landing_lead set status = 'natal-ignorado' where id = ${r.id}`
      continue
    }
    const ok = await sendMail(to, natalSubject, natalBody(r.nome || '')).catch(() => false)
    if (ok) { await prisma.$executeRaw`update landing_lead set status = ${NATAL_MARK} where id = ${r.id}`; sent++ }
  }
  return { sent }
}
