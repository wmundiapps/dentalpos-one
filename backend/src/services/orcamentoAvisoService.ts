import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'

// Aviso único (27/12/2026, pedido do Robson) aos dentistas em teste sobre o novo orçamento do CompletoDonto.
// Roda no cron, de 27 a 31/12/2026, a partir das 9h de Brasília; uma vez por clínica (flag ORCAMENTO_AVISO); respeita SAIR.
const KEY = 'ORCAMENTO_AVISO'
const TESTE = /(@example\.com$|^robsonravel@wmundi\.com$|^dentalposcursos@)/i

export const orcamentoSubject = 'Novo no CompletoDonto: orçamento que ajuda você a fechar o tratamento'
export function orcamentoBody(first: string) {
  return [
    `Olá${first ? `, ${first}` : ''}!`, '',
    'Você está testando o CompletoDonto e queremos mostrar uma novidade que ajuda a fechar mais tratamentos: o novo Gerar orçamento.', '',
    '• Orçamento completo, só prioridade alta e média, só prioridade alta, por fases (por exemplo, enxerto, implante e prótese) e por procedimento: o paciente escolhe o que cabe nele.',
    '• Condições de pagamento prontas (dinheiro, PIX, débito, crédito e boleto, com entrada e parcelas), calculadas pelas regras da sua tabela, para você não depreciar o seu valor com descontos improvisados.',
    '• Avisos claros no orçamento sobre o que está ou não incluso (por exemplo, a prótese definitiva sobre o implante).',
    '• Fechamento automático: o CompletoDonto lembra o paciente todos os dias na primeira semana, mostra a importância da saúde bucal e, depois, pergunta o que faltou para ele contratar. A recepção vê os orçamentos sem resposta e pode ligar ou chamar no WhatsApp.', '',
    'Importante: as condições e os lembretes são sugestões para organizar a sua negociação. Não são garantia de recebimento nem de que o paciente fechará o tratamento.', '',
    'Para ver, entre em https://app.completodonto.com.br e abra Orçamentos > Novo orçamento.', '',
    'Equipe CompletoDonto', '',
    'Se não quiser mais receber estes avisos, responda SAIR.',
  ].join('\n')
}

export async function processOrcamentoAviso(now = new Date()) {
  const today = brtDay(now)
  if (today < '2026-12-27' || today > '2026-12-31') return { sent: 0 }
  if (new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return { sent: 0 }
  const subs = await prisma.platformSubscription.findMany({ where: { status: 'TESTE' }, select: { clinicId: true, tenantId: true }, take: 300 })
  let sent = 0
  for (const s of subs) {
    const done = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: s.clinicId, key: KEY } } }).catch(() => null)
    if (done) continue
    const admin = await prisma.user.findFirst({ where: { clinicId: s.clinicId, role: 'ADMIN', isActive: true }, select: { email: true, firstName: true }, orderBy: { createdAt: 'asc' } })
    const to = String(admin?.email || '').trim().toLowerCase()
    if (!to || TESTE.test(to)) continue
    const optedOut = await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: to }, select: { email: true } })
    if (optedOut) continue
    const ok = await sendMail(to, orcamentoSubject, orcamentoBody(admin?.firstName || '')).catch(() => false)
    if (!ok) continue
    await prisma.tenantFeatureFlag.create({ data: { clinicId: s.clinicId, tenantId: s.tenantId, key: KEY, enabled: true, rolloutStage: 'GA', metadata: { sentAt: now.toISOString() } as never } }).catch(() => undefined)
    sent++
  }
  return { sent }
}
