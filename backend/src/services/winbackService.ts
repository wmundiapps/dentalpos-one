import { prisma } from '../lib/prisma'
import { brtDay, sendMail } from './followUpService'
import { notifyOwner } from './subscriptionService'

// Série de e-mails de retorno (decisão de 22/12/2026): contas com teste vencido e sem cartão que receberam a oferta EXCLUSIVA
// de 50% de desconto nos 6 primeiros meses. A conta entra na série quando a assinatura tem lastEvent = 'OFERTA_VOLTA50'
// (marcado junto com promoCycles = 6 e promoPrice = metade, por SQL aprovado pelo Robson). Não é um código público.
// 5 e-mails em 15 dias (dias 0, 3, 7, 11 e 15), a partir das 9h de Brasília, para quando o cartão for cadastrado ou a pessoa pedir SAIR.
export const WINBACK_MARK = 'OFERTA_VOLTA50'
const KEY = 'WINBACK_50'
const STEPS = [0, 3, 7, 11, 15]
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const addDays = (iso: string, n: number) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10)

function build(step: number, o: { first: string; clinic: string; full: number; promo: number; until: string; trialEnd: string | null }) {
  const oferta = `Oferta exclusiva para a ${o.clinic}: 50% de desconto nos 6 primeiros meses. Em vez de ${brl(o.full)}, você paga ${brl(o.promo)} por mês durante 6 meses; depois, o valor normal. Esta condição não está aberta ao público e vale até ${dmy(o.until)}.`
  const como = ['Como ativar (leva 2 minutos):', '1. Entre em https://app.completodonto.com.br', '2. Vá em Configurações > Minha assinatura', '3. Clique em cadastrar o cartão e informe o CPF/CNPJ do titular', o.trialEnd ? `Nada é cobrado agora: seu teste grátis segue até ${dmy(o.trialEnd)} e a primeira cobrança, já com 50% de desconto, só acontece depois. Sem fidelidade: você cancela quando quiser.` : 'Seu acesso volta na hora e todos os seus dados continuam guardados. A primeira cobrança só acontece no dia seguinte. Sem fidelidade: você cancela quando quiser.']
  const fim = ['', 'Se precisar de ajuda, responda este e-mail ou chame no WhatsApp (44) 98453-5069.', 'Se não quiser mais receber estes avisos, responda SAIR.', '', 'Equipe CompletoDonto']
  const t: Array<[string, string[]]> = [
    [`${o.first}, uma condição exclusiva para você voltar ao CompletoDonto`, [`Olá, ${o.first}!`, '', o.trialEnd ? `Seu teste grátis do CompletoDonto segue até ${dmy(o.trialEnd)}. Preparamos uma condição exclusiva para você continuar depois dele.` : `Seu período de teste do CompletoDonto terminou e sua conta está em modo somente leitura, com todos os dados preservados.`, '', oferta, '', ...como]],
    [`${o.first}, seus dados estão guardados esperando você`, [`Olá, ${o.first}!`, '', `Passando para lembrar: a agenda, os pacientes e o financeiro da ${o.clinic} continuam salvos. ${o.trialEnd ? 'Cadastre o cartão agora para garantir a condição exclusiva.' : 'Basta cadastrar o cartão para voltar a usar tudo.'}`, '', oferta, '', ...como]],
    [`${o.first}, quanto tempo a sua clínica perde sem o sistema?`, [`Olá, ${o.first}!`, '', 'Agenda organizada, orçamentos que viram tratamento, cobranças em dia e lembretes automáticos para o paciente: é isso que a clínica deixa de ter sem o sistema.', '', oferta, '', ...como]],
    [`${o.first}, faltam poucos dias para sua oferta de 50%`, [`Olá, ${o.first}!`, '', `A condição exclusiva de 50% por 6 meses termina em ${dmy(o.until)}.`, '', oferta, '', ...como]],
    [`Último dia: oferta de 50% por 6 meses para a ${o.clinic}`, [`Olá, ${o.first}!`, '', 'Hoje é o último dia da sua condição exclusiva.', '', oferta, '', ...como]],
  ]
  return { subject: t[step][0], text: [...t[step][1], ...fim].join('\n') }
}

export async function processWinback(now = new Date()) {
  const today = brtDay(now)
  if (new Date(now.getTime() - 3 * 3600000).getUTCHours() < 9) return { sent: 0 }
  const subs = await prisma.platformSubscription.findMany({ where: { lastEvent: WINBACK_MARK, asaasSubscriptionId: null }, select: { clinicId: true, tenantId: true, fullPrice: true, promoPrice: true, trialEndsAt: true } })
  let sent = 0
  for (const s of subs) {
    const flag = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: s.clinicId, key: KEY } } }).catch(() => null)
    const st = (flag?.metadata || {}) as { start?: string; sent?: number[]; last?: string }
    const start = st.start || today
    const done = st.sent || []
    if (st.last === today) continue
    const offset = Math.round((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) / 86400000)
    const step = STEPS.findIndex((d, i) => offset >= d && !done.includes(i))
    if (step < 0) continue
    const [clinic, admin] = await Promise.all([
      prisma.clinic.findUnique({ where: { id: s.clinicId }, select: { name: true } }),
      prisma.user.findFirst({ where: { clinicId: s.clinicId, role: 'ADMIN', isActive: true }, select: { email: true, firstName: true }, orderBy: { createdAt: 'asc' } }),
    ])
    const to = String(admin?.email || '').trim().toLowerCase()
    const optedOut = to ? await prisma.emailOptOut.findFirst({ where: { clinicId: s.clinicId, email: to }, select: { email: true } }) : null
    const m = build(step, { first: admin?.firstName || 'Olá', clinic: clinic?.name || 'sua clínica', full: Number(s.fullPrice), promo: Number(s.promoPrice), until: addDays(start, 16), trialEnd: s.trialEndsAt.getTime() > now.getTime() ? brtDay(s.trialEndsAt) : null })
    let ok = false
    if (to && !optedOut) ok = await sendMail(to, m.subject, m.text).catch(() => false)
    const meta = { start, sent: ok ? [...done, step] : done, last: ok ? today : st.last }
    await prisma.tenantFeatureFlag.upsert({
      where: { clinicId_key: { clinicId: s.clinicId, key: KEY } },
      update: { enabled: true, metadata: meta as never },
      create: { clinicId: s.clinicId, tenantId: s.tenantId, key: KEY, enabled: true, rolloutStage: 'GA', metadata: meta as never },
    })
    if (ok) { sent++; await notifyOwner(s.clinicId, `Série de retorno: e-mail ${step + 1} de ${STEPS.length} enviado`, [`Para: ${to}`, `Assunto: ${m.subject}`, '', m.text]) }
  }
  return { sent }
}
