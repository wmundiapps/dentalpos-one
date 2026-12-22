import { prisma } from '../lib/prisma'
import { brtDay, managerEmails, loadSettings as loadFollowSettings, sendMail, unscheduledPatients, debtors, type Clinic } from './followUpService'
import { loadSettings as loadOffsmart } from './offsmartService'

// Inteligência de crescimento (decisão de 22/12/2026): o dono define a meta de faturamento do mês e o sistema sugere ações todo dia.
// Meta e controle de envio ficam na flag da clínica (sem tabela nova).
export const GROWTH_KEY = 'GROWTH_GOAL'
const DAY = 86400000
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export type GrowthSettings = { monthlyGoal: number; digest: boolean; lastDigest: string | null; planOn: boolean; planBase: number; planStart: string }

// Plano de crescimento (22/12/2026): +50% ao mês nos 4 primeiros meses, depois 30, 25, 20 e 15%, e 10% ao mês dali em diante.
export const PLAN_RATES = [50, 50, 50, 50, 30, 25, 20, 15]
export const PLAN_FINAL_RATE = 10
const monthIndex = (ym: string) => { const [y, m] = ym.split('-').map(Number); return y * 12 + (m - 1) }
export function planGoalFor(base: number, startYm: string, ym: string) {
  const n = monthIndex(ym) - monthIndex(startYm)
  if (n < 0 || base <= 0) return 0
  let g = base
  for (let i = 0; i <= n; i++) g *= 1 + (i < PLAN_RATES.length ? PLAN_RATES[i] : PLAN_FINAL_RATE) / 100
  return Math.round(g * 100) / 100
}
export function planTable(base: number, startYm: string, months = 14) {
  return Array.from({ length: months }, (_, i) => {
    const ym = new Date(Date.UTC(Math.floor(monthIndex(startYm) / 12), (monthIndex(startYm) % 12) + i, 1)).toISOString().slice(0, 7)
    return { month: ym, rate: i < PLAN_RATES.length ? PLAN_RATES[i] : PLAN_FINAL_RATE, goal: planGoalFor(base, startYm, ym) }
  })
}
export async function loadGrowth(clinicId: string): Promise<GrowthSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: GROWTH_KEY } } }).catch(() => null)
  const m = (row?.metadata || {}) as Partial<GrowthSettings>
  return { monthlyGoal: Math.max(0, Number(m.monthlyGoal) || 0), digest: m.digest !== false, lastDigest: m.lastDigest || null, planOn: m.planOn === true, planBase: Math.max(0, Number(m.planBase) || 0), planStart: /^\d{4}-\d{2}$/.test(String(m.planStart || '')) ? String(m.planStart) : '' }
}
export async function saveGrowth(clinicId: string, tenantId: string, s: GrowthSettings) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: GROWTH_KEY } },
    update: { enabled: true, metadata: s as never },
    create: { clinicId, tenantId, key: GROWTH_KEY, enabled: true, rolloutStage: 'GA', metadata: s as never },
  })
}

// Dicas diárias para ensinar a equipe a vender (uma por dia, em rodízio).
export const SALES_TIPS = [
  'Todo paciente sentado na cadeira é uma oportunidade: antes de dispensar, pergunte "o que mais incomoda no seu sorriso?" e anote.',
  'Mostre o problema com a câmera intraoral ou o espelho. O paciente só valoriza o que consegue ver.',
  'Apresente sempre três caminhos: o essencial, o ideal e o completo. O paciente decide melhor e o ticket médio sobe.',
  'Ofereça tratar por fases: quem não pode pagar tudo de uma vez começa pelo mais urgente e continua depois.',
  'Orçamento não fechado na consulta precisa de retorno em até 48 horas. Depois de uma semana a chance de fechar cai muito.',
  'Quem concluiu um tratamento está no melhor momento para comprar: ofereça limpeza de manutenção, clareamento ou placa de proteção.',
  'Peça indicação no momento da alta: "conhece alguém que também gostaria de cuidar do sorriso?" Use o voucher de indicação.',
  'Fale de benefício, não de procedimento: "mastigar sem dor" vende mais do que "reabilitação com implante".',
  'Paciente de limpeza é porta de entrada: avalie sempre e registre o que viu para o dentista apresentar depois.',
  'Se o paciente diz "vou pensar", pergunte o que falta: preço, tempo ou medo? Cada resposta tem um caminho diferente.',
  'Confirme a consulta de retorno antes de ele sair. Paciente sem próxima consulta marcada tende a sumir.',
  'Combine procedimentos no mesmo dia quando fizer sentido: menos idas, mais conforto, mais resultado para a clínica.',
  'Estética é desejo, não urgência: mostre antes e depois de casos reais (com autorização) para despertar o interesse.',
  'Cobrança é cuidado: ligar para quem está atrasado mantém o caixa saudável e o paciente em tratamento.',
  'Pergunte sobre a família: o cônjuge e os filhos também são pacientes em potencial.',
  'Agradeça o paciente que fechou: mensagem no mesmo dia aumenta a chance de ele voltar e indicar.',
  'Uma agenda cheia na semana que vem é feita hoje: ligue para quem tem orçamento aberto e ofereça os horários vagos.',
  'Use o PIX e o dinheiro como incentivo: o desconto à vista ajuda o caixa e ainda fecha o negócio.',
  'Se a agenda tem buraco amanhã, ofereça o horário para quem tem tratamento em aberto e já pediu urgência.',
  'Treine a frase de convite: "Posso deixar o seu primeiro horário reservado para quinta?" Quem marca na hora, comparece.',
]
export const tipOfTheDay = (now = new Date()) => SALES_TIPS[Math.floor((now.getTime() - 3 * 3600000) / DAY) % SALES_TIPS.length]

export type Suggestion = { title: string; text: string; link?: string }
export type GrowthSnapshot = {
  goal: number; received: number; expectedMonth: number; gap: number; pct: number; daysLeft: number; perDayNeeded: number
  overdueTotal: number; overdueCount: number; openBudgets: number; openBudgetsValue: number; unscheduled: number; upsellCandidates: number; avgTicket: number
  offsmartOn: boolean; suggestions: Suggestion[]; tip: string
  plan: { on: boolean; base: number; start: string; rows: Array<{ month: string; rate: number; goal: number }> } | null
}

export async function growthSnapshot(c: Clinic, now = new Date()): Promise<GrowthSnapshot> {
  const s = await loadGrowth(c.id)
  const brt = new Date(now.getTime() - 3 * 3600000)
  const y = brt.getUTCFullYear(), mo = brt.getUTCMonth()
  const monthStart = new Date(Date.UTC(y, mo, 1, 3)), nextMonth = new Date(Date.UTC(y, mo + 1, 1, 3))
  const daysLeft = Math.max(1, Math.round((nextMonth.getTime() - now.getTime()) / DAY))
  const base = { clinicId: c.id, tenantId: c.tenantId, type: 'INCOME', origin: { not: 'REPASSE_INTERNO' } } as const
  const [paid, pending, d90, budgets, unsched, debt, offs, finished] = await Promise.all([
    prisma.financialEntry.aggregate({ _sum: { amount: true }, where: { ...base, status: 'PAID', paidAt: { gte: monthStart, lt: nextMonth } } }),
    prisma.financialEntry.aggregate({ _sum: { amount: true }, where: { ...base, status: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { gte: now, lt: nextMonth } } }),
    prisma.financialEntry.findMany({ where: { ...base, status: 'PAID', paidAt: { gte: new Date(now.getTime() - 90 * DAY) } }, select: { amount: true, patientId: true }, take: 5000 }),
    prisma.budget.aggregate({ _sum: { totalAmount: true }, _count: true, where: { clinicId: c.id, tenantId: c.tenantId, status: 'PENDING', validUntil: { gte: new Date(now.getTime() - 30 * DAY) } } }),
    unscheduledPatients(c.id, c.tenantId, { now, minDays: 30, maxMonths: 24 }).catch(() => []),
    debtors(c.id, c.tenantId, now).catch(() => []),
    loadOffsmart(c.id).catch(() => ({ enabled: false })),
    prisma.$queryRaw<Array<{ n: bigint }>>`SELECT count(*)::bigint AS n FROM "Patient" p WHERE p."clinicId" = ${c.id} AND p."isActive" = true AND EXISTS (SELECT 1 FROM "TreatmentItem" t WHERE t."patientId" = p."id" AND t."status" = 'COMPLETED' AND t."completedAt" >= ${new Date(now.getTime() - 30 * DAY)}) AND NOT EXISTS (SELECT 1 FROM "TreatmentItem" t WHERE t."patientId" = p."id" AND t."status" = 'PLANNED')`.catch(() => [{ n: 0n }]),
  ])
  const received = Number(paid._sum.amount || 0), expected = Number(pending._sum.amount || 0)
  const ym = brt.toISOString().slice(0, 7)
  const planGoal = s.planOn && s.planBase > 0 && s.planStart ? planGoalFor(s.planBase, s.planStart, ym) : 0
  const goal = planGoal > 0 ? planGoal : s.monthlyGoal, gap = Math.max(0, goal - received)
  const patientsPaid = new Set(d90.map((e) => e.patientId).filter(Boolean)).size
  const avgTicket = patientsPaid ? d90.reduce((t, e) => t + Number(e.amount), 0) / patientsPaid : 0
  const overdueTotal = debt.reduce((t, d) => t + d.total, 0)
  const openBudgets = budgets._count, openBudgetsValue = Number(budgets._sum.totalAmount || 0)
  const upsell = Number(finished[0]?.n || 0)
  const out: Suggestion[] = []
  if (goal > 0) {
    out.push({ title: gap > 0 ? `Faltam ${brl(gap)} para a meta do mês` : 'Meta do mês batida', text: gap > 0 ? `São ${brl(gap / daysLeft)} por dia nos ${daysLeft} dias que restam. Já estão previstos ${brl(expected)} a receber ainda neste mês${expected >= gap ? ', o que cobre a diferença se for tudo pago em dia' : ''}.` : `Você já recebeu ${brl(received)}. Aproveite para antecipar o mês seguinte: ofereça tratamentos e campanhas hoje.` })
  }
  if (openBudgets > 0) out.push({ title: `Converter orçamentos abertos (${openBudgets})`, text: `Há ${brl(openBudgetsValue)} em orçamentos esperando decisão. Fechar só 25% deles traz ${brl(openBudgetsValue * 0.25)}. Ligue ou mande WhatsApp hoje e ofereça tratar por fases ou prazo maior.`, link: '/orcamentos-salvos' })
  if (overdueTotal > 0) out.push({ title: `Receber os atrasados (${brl(overdueTotal)})`, text: `${debt.length} paciente(s) com parcela vencida. Entre em contato hoje: recuperar o que já foi vendido é o caminho mais rápido de aumentar o caixa.`, link: '/financeiro' })
  if (unsched.length > 0) out.push({ title: `Reativar pacientes sem agendar (${unsched.length})`, text: `Eles já conhecem a clínica. Ligue ou mande WhatsApp oferecendo avaliação de retorno e limpeza; cada retorno agendado vira receita nos próximos dias.`, link: '/painel-atendimentos' })
  if (upsell > 0) out.push({ title: `Oferecer mais para quem acabou de tratar (${upsell})`, text: `Pacientes que concluíram o tratamento recentemente estão satisfeitos: ofereça clareamento, limpeza de manutenção, placa de proteção oclusal, botox e preenchimento. Faça isso no mesmo dia da alta.` })
  if (!offs.enabled) out.push({ title: 'Ligar o Offsmart', text: 'O clube de descontos envia cupons para pacientes que concluíram o tratamento ou estão sumidos e traz esse pessoal de volta.', link: '/offsmart' })
  else out.push({ title: 'Campanha Offsmart e voucher de indicação', text: 'Dispare a campanha do mês pelo Offsmart e peça a cada paciente satisfeito para indicar um amigo com voucher: indicação costuma ser o paciente de menor custo.', link: '/offsmart' })
  if (goal > 0 && gap > 0 && avgTicket > 0) {
    const need = Math.ceil(Math.max(0, gap - expected) / avgTicket)
    if (need > 0) out.push({ title: `Atrair cerca de ${need} paciente(s) novo(s)`, text: `Com ticket médio de ${brl(avgTicket)} (últimos 90 dias), é essa a quantidade que cobre o que ainda falta além do já previsto. Use anúncios no Meta e no Google com chamada para o WhatsApp, e e-mail marketing para a base antiga.` })
  } else out.push({ title: 'Anúncios e e-mail marketing', text: 'Mantenha um anúncio no Meta e no Google levando para o WhatsApp e envie um e-mail marketing por semana para a base de pacientes com uma oferta clara.' })
  return { goal, received, expectedMonth: expected, gap, pct: goal ? Math.min(100, Math.round((received / goal) * 100)) : 0, daysLeft, perDayNeeded: gap / daysLeft, overdueTotal, overdueCount: debt.length, openBudgets, openBudgetsValue, unscheduled: unsched.length, upsellCandidates: upsell, avgTicket, offsmartOn: !!offs.enabled, suggestions: out, tip: tipOfTheDay(now), plan: s.planOn && s.planBase > 0 && s.planStart ? { on: true, base: s.planBase, start: s.planStart, rows: planTable(s.planBase, s.planStart) } : null }
}

export function growthText(c: Clinic, g: GrowthSnapshot) {
  const lines = [`Resumo de crescimento da ${c.name}`, '']
  if (g.goal > 0) lines.push(`Meta do mês: ${brl(g.goal)} • Recebido: ${brl(g.received)} (${g.pct}%) • Faltam ${brl(g.gap)} em ${g.daysLeft} dia(s)`, '')
  lines.push('O que fazer hoje para vender mais:')
  g.suggestions.slice(0, 7).forEach((s, i) => lines.push(`${i + 1}. ${s.title}: ${s.text}`))
  lines.push('', `Dica de vendas do dia: ${g.tip}`)
  return lines.join('\n')
}

// E-mail diário ao dono e gestores (a partir das 8h de Brasília), só quando o dono definiu a meta.
export async function sendGrowthDigest(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const s = await loadGrowth(c.id)
  if (!s.digest || (s.monthlyGoal <= 0 && !(s.planOn && s.planBase > 0))) return false
  const today = brtDay(now)
  if (!opts.force && (s.lastDigest === today || new Date(now.getTime() - 3 * 3600000).getUTCHours() < 8)) return false
  const to = await managerEmails(c.id, c.tenantId, await loadFollowSettings(c.id))
  if (!to.length) return false
  const g = await growthSnapshot(c, now)
  let ok = 0
  for (const e of to) if (await sendMail(e, `Meta do mês: ${g.pct}% • ações para vender mais hoje`, growthText(c, g))) ok++
  if (ok) await saveGrowth(c.id, c.tenantId, { ...s, lastDigest: today })
  return ok > 0
}
