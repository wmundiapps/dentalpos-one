import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'

// E-mails mensais aos assinantes (27/12/2026, pedido do Robson):
// 1) fiscal e livro-caixa, no dia 29 (em fevereiro, no último dia); 2) campanhas para novos pacientes, no dia 1.
// Rodam no cron diário (9h de Brasília), uma vez por clínica e por mês (flag MAIL_<tipo>_<AAAA-MM>); só contas ATIVA; respeita SAIR.
const TESTE = /(@example\.com$|^robsonravel@wmundi\.com$|^dentalposcursos@)/i
const APP = 'https://app.completodonto.com.br'

export function fiscalMail(first: string) {
  return {
    subject: 'Seus recibos e seu livro-caixa do mês estão em dia?',
    text: [
      `Olá${first ? `, ${first}` : ''}!`, '',
      'O mês está chegando ao fim. Já lançou todos os recibos deste mês? E o livro-caixa, já está fechado? Com ele você enxerga quanto realmente recebeu e gastou, e confere se o imposto que paga está no tamanho certo.', '',
      'Dedicar estes últimos dias do mês à parte escrita e fiscal ajuda a:',
      '• evitar problemas com a Receita Federal, o estado e o município;',
      '• saber como está a saúde financeira do seu consultório ou clínica;',
      '• acompanhar seu faturamento e suas retiradas.', '',
      'O CompletoDonto ajuda nessa rotina:',
      `• Administrativo > Contábil e Fiscal: escrituração, livro-caixa e obrigações fiscais. ${APP}/contabil-fiscal`,
      `• Administrativo > Automação Fiscal: recibos e documentos fiscais. ${APP}/automacao-fiscal`,
      `• Financeiro: contas a receber, contas a pagar e visão geral do caixa. ${APP}/financeiro`, '',
      'Vale sempre conversar com o seu contador, para confirmar se você está no melhor caminho e se há novidades de tributação para o seu segmento.', '',
      'Equipe CompletoDonto', '',
      'Se não quiser mais receber estes lembretes, responda SAIR.',
    ].join('\n'),
  }
}

export function campanhaMail(first: string, month: number, year: number) {
  const fim = month === 12 ? `Boas festas e um próspero ${year + 1}!` : month === 1 ? `Um próspero ${year}!` : 'Vamos prosperar juntos!'
  return {
    subject: 'Campanha do mês: traga novos pacientes para a sua agenda',
    text: [
      `Olá${first ? `, ${first}` : ''}!`, '',
      'Você sabia que os primeiros dez dias do mês costumam ser os melhores para campanhas de marketing? É quando muita gente já recebeu ou está para receber o salário. E a segunda-feira é o dia em que a pessoa volta do descanso com vontade de decidir, mudar e cuidar de si.', '',
      'E você, já preparou algo para este mês? Que tal uma campanha de e-mail para a sua base de pacientes?', '',
      'Como começar agora:',
      `1. Abra Marketing > Disparador de e-mail: ${APP}/email-marketing`,
      '2. Crie a campanha, escreva o assunto e a mensagem, escolha o público (por exemplo, pacientes que não voltam há algum tempo) e confirme o envio.',
      `3. Para chamar pacientes que sumiram, veja também Marketing > Recall e Reativação: ${APP}/recall`,
      `4. Para usar SMS ou WhatsApp, configure os canais em Marketing > Canais de Envio: ${APP}/canais-envio`, '',
      'Se você ainda não tem número validado no Meta nem pacote de SMS, comece pelo e-mail. Comece agora, com o que você tem. Não é preciso esperar tudo ficar perfeito.', '',
      'Dúvidas? Pergunte ao Assistente de IA, dentro do sistema.', '',
      fim, 'Equipe CompletoDonto', '',
      'Se não quiser mais receber estes avisos, responda SAIR.',
    ].join('\n'),
  }
}

export async function processEmailsMensais(now = new Date()) {
  const today = brtDay(now)
  const [y, m, d] = today.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const fiscalDay = Math.min(29, lastDay)
  const kinds: Array<{ kind: 'FISCAL' | 'CAMPANHA'; due: boolean }> = [
    { kind: 'FISCAL', due: d >= fiscalDay },
    { kind: 'CAMPANHA', due: d >= 1 && d <= 5 },
  ]
  const ym = today.slice(0, 7)
  let sent = 0
  const subs = await prisma.platformSubscription.findMany({ where: { status: 'ATIVA' }, select: { clinicId: true, tenantId: true }, take: 500 })
  for (const s of subs) {
    for (const k of kinds.filter((x) => x.due)) {
      const key = `MAIL_${k.kind}_${ym}`
      const done = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: s.clinicId, key } } }).catch(() => null)
      if (done) continue
      const admin = await prisma.user.findFirst({ where: { clinicId: s.clinicId, role: 'ADMIN', isActive: true }, select: { email: true, firstName: true }, orderBy: { createdAt: 'asc' } })
      const to = String(admin?.email || '').trim().toLowerCase()
      if (!to || TESTE.test(to)) continue
      const opted = await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: to }, select: { email: true } })
      if (opted) continue
      const mail = k.kind === 'FISCAL' ? fiscalMail(admin?.firstName || '') : campanhaMail(admin?.firstName || '', m, y)
      const ok = await sendMail(to, mail.subject, mail.text).catch(() => false)
      if (!ok) continue
      await prisma.tenantFeatureFlag.create({ data: { clinicId: s.clinicId, tenantId: s.tenantId, key, enabled: true, rolloutStage: 'GA', metadata: { sentAt: now.toISOString() } as never } }).catch(() => undefined)
      sent++
    }
  }
  return { sent }
}
