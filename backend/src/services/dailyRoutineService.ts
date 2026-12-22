import { prisma } from '../lib/prisma'
import { brtDay, debtors, managerEmails, loadSettings as loadFollowSettings, sendMail, unscheduledPatients, type Clinic } from './followUpService'
import { growthSnapshot, tipOfTheDay } from './growthService'

// Rotina diária por setor (decisão de 21/12/2026): lista de tarefas do dia para cada departamento, montada com os dados do sistema.
// Vai por e-mail para a administração (se a clínica tiver) ou para a recepção, que imprime e entrega em cada setor.
const DAY = 86400000
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const hhmm = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(11, 16)
const SURGERY_RE = /enxerto|implante|cirurgi|extra[cç]|exodont|siso|seio|regenera/i

export type RoutineSection = { code: string; title: string; items: string[] }

export async function buildRoutine(c: Clinic, now = new Date()): Promise<{ date: string; sections: RoutineSection[] }> {
  const today = brtDay(now)
  const dayStart = new Date(`${today}T03:00:00Z`), dayEnd = new Date(dayStart.getTime() + DAY), tomorrowEnd = new Date(dayEnd.getTime() + DAY)
  const apptSel = { select: { id: true, scheduledAt: true, procedure: true, status: true, confirmation: true, patientId: true, patient: { select: { fullName: true } }, doctor: { select: { user: { select: { firstName: true, lastName: true } } } } } } as const
  const [todayAppts, tomorrowAppts, debt, budgets, labs, reminders, payables, unsched, g] = await Promise.all([
    prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, scheduledAt: { gte: dayStart, lt: dayEnd }, status: { notIn: ['CANCELLED'] } }, orderBy: { scheduledAt: 'asc' }, ...apptSel }),
    prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, scheduledAt: { gte: dayEnd, lt: tomorrowEnd }, status: { notIn: ['CANCELLED'] } }, orderBy: { scheduledAt: 'asc' }, ...apptSel }),
    debtors(c.id, c.tenantId, now).catch(() => []),
    prisma.budget.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, status: 'PENDING', validUntil: { gte: new Date(now.getTime() - 30 * DAY) } }, select: { patientId: true, totalAmount: true, description: true, patient: { select: { fullName: true } } }, take: 300 }),
    prisma.labServiceOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, dueAt: { lte: new Date(dayEnd.getTime() + 2 * DAY) }, NOT: { status: { in: ['DELIVERED', 'CANCELLED', 'RECEIVED', 'Entregue', 'Cancelado'] } } }, select: { patientName: true, service: true, laboratoryName: true, dueAt: true }, orderBy: { dueAt: 'asc' }, take: 15 }).catch(() => []),
    prisma.dueReminder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, active: true, dueDate: { lte: new Date(`${today}T23:59:59Z`) } }, select: { title: true, kind: true, dueDate: true }, orderBy: { dueDate: 'asc' }, take: 20 }),
    prisma.financialEntry.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, type: 'EXPENSE', status: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { lte: new Date(`${today}T23:59:59Z`) }, origin: { not: 'REPASSE_INTERNO' } }, select: { description: true, personName: true, amount: true, dueDate: true }, orderBy: { dueDate: 'asc' }, take: 25 }),
    unscheduledPatients(c.id, c.tenantId, { now, minDays: 14, maxMonths: 12 }).catch(() => []),
    growthSnapshot(c, now).catch(() => null),
  ])
  const debtBy = new Map<string, (typeof debt)[number]>(debt.map((d) => [d.patientId, d] as [string, (typeof debt)[number]]))
  const budgetBy = new Map<string, { total: number; description: string }>()
  for (const b of budgets) budgetBy.set(b.patientId, { total: (budgetBy.get(b.patientId)?.total || 0) + b.totalAmount, description: b.description })
  const docName = (a: (typeof todayAppts)[number]) => `${a.doctor?.user?.firstName || ''} ${a.doctor?.user?.lastName || ''}`.trim() || 'dentista'
  const sections: RoutineSection[] = []

  const rec: string[] = []
  for (const a of todayAppts) {
    const d = debtBy.get(a.patientId)
    rec.push(`${hhmm(a.scheduledAt)} — ${a.patient.fullName} (${a.procedure}, com ${docName(a)})${a.confirmation ? '' : ' — CONFIRMAR presença'}${d ? ` — COBRAR ${brl(d.total)} em atraso antes do atendimento` : ''}`)
  }
  if (!todayAppts.length) rec.push('Nenhum paciente agendado para hoje: use o dia para ligar para os pacientes da lista abaixo e preencher a agenda.')
  if (budgets.length) rec.push(`Ligar/enviar WhatsApp para ${budgets.length} paciente(s) com orçamento aberto (veja a fila em Orçamentos salvos).`)
  for (const u of unsched.slice(0, 8)) rec.push(`Ligar para ${u.name}${u.phone ? ` (${u.phone})` : ''}: sem agendar há ${u.daysAway} dia(s). Convidar para retorno.`)
  if (debt.length) rec.push(`Cobrar ${debt.length} paciente(s) inadimplente(s) (${brl(debt.reduce((t, d) => t + d.total, 0))}): ${debt.slice(0, 5).map((d) => d.name).join(', ')}${debt.length > 5 ? '…' : ''}.`)
  sections.push({ code: 'RECEPCAO', title: 'Recepção', items: rec })

  const aux: string[] = todayAppts.map((a) => `${hhmm(a.scheduledAt)} — Confirmar se ${a.patient.fullName} chegou e avisar ${docName(a)} (${a.procedure}).`)
  for (const a of tomorrowAppts.filter((x) => SURGERY_RE.test(x.procedure))) aux.push(`Amanhã ${hhmm(a.scheduledAt)} — ${a.patient.fullName}: ${a.procedure}. Conferir se há osso/enxerto e materiais separados, kit cirúrgico e exames.`)
  for (const l of labs) aux.push(`Laboratório: ${l.service} de ${l.patientName} (${l.laboratoryName}) — prazo ${l.dueAt.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Conferir chegada ou pedir peça/dente.`)
  if (!aux.length) aux.push('Sem tarefas específicas hoje. Confira a reposição de materiais e a organização das salas.')
  sections.push({ code: 'AUXILIAR', title: 'Auxiliares', items: aux })

  const ster: string[] = [`Preparar kits para ${todayAppts.length} atendimento(s) de hoje${tomorrowAppts.length ? ` e conferir os ${tomorrowAppts.length} de amanhã` : ''}.`]
  for (const r of reminders.filter((x) => /autoclave|esteril|biol/i.test(`${x.title} ${x.kind}`))) ster.push(`${r.title} — vencimento ${r.dueDate.toISOString().slice(8, 10)}/${r.dueDate.toISOString().slice(5, 7)}. Fazer e registrar.`)
  ster.push('Fazer o teste da autoclave conforme a rotina da clínica e registrar o resultado.', 'Conferir validade dos materiais esterilizados.')
  sections.push({ code: 'ESTERILIZACAO', title: 'Esterilização', items: ster })

  const byDoc = new Map<string, string[]>()
  for (const a of todayAppts) {
    const k = docName(a)
    const bd = budgetBy.get(a.patientId)
    const line = `${hhmm(a.scheduledAt)} — ${a.patient.fullName}: ${a.procedure}${bd ? ` • Orçamento aberto de ${brl(bd.total)}: apresente hoje e feche o início do tratamento` : ''}`
    byDoc.set(k, [...(byDoc.get(k) || []), line])
  }
  const dent: string[] = []
  for (const [doc, lines] of byDoc) { dent.push(`Dr(a). ${doc}:`); dent.push(...lines.map((l) => `   ${l}`)) }
  if (!dent.length) dent.push('Nenhum paciente agendado para hoje.')
  dent.push('', `Meta de vendas: ${g?.goal ? `${g.pct}% da meta do mês (faltam ${brl(g.gap)})` : 'peça ao dono para definir a meta do mês em Crescimento'}.`, `Dica de venda do dia: ${g?.tip || tipOfTheDay(now)}`, 'Ao dar alta, ofereça manutenção, clareamento, placa de proteção ou estética e peça indicação de um amigo.')
  sections.push({ code: 'DENTISTA', title: 'Dentistas', items: dent })

  const fin: string[] = payables.map((p) => `Pagar ${brl(p.amount)} — ${p.description} (${p.personName})${p.dueDate.toISOString().slice(0, 10) < today ? ' — VENCIDA' : ' — vence hoje'}`)
  fin.push('Lançar no contas a pagar as contas e boletos recebidos ontem (e-mail, correio, WhatsApp).', 'Conferir baixas pendentes e recebimentos do Asaas.')
  if (debt.length) fin.push(`Acompanhar ${debt.length} inadimplente(s) com a recepção.`)
  sections.push({ code: 'FINANCEIRO', title: 'Financeiro', items: fin })

  if (g) {
    const adm = [g.goal ? `Meta do mês ${brl(g.goal)}: recebido ${brl(g.received)} (${g.pct}%), faltam ${brl(g.gap)}.` : 'Defina a meta de faturamento do mês em Crescimento.', ...g.suggestions.slice(0, 5).map((s) => `${s.title}: ${s.text}`)]
    sections.push({ code: 'ADMINISTRACAO', title: 'Administração e gestão', items: adm })
  }
  return { date: today, sections }
}

export function routineText(c: Clinic, r: { date: string; sections: RoutineSection[] }) {
  const d = `${r.date.slice(8, 10)}/${r.date.slice(5, 7)}/${r.date.slice(0, 4)}`
  const parts = [`ROTINA DIÁRIA — ${c.name} — ${d}`, 'Imprima e entregue cada setor ao responsável. Cada setor começa em uma nova folha.']
  for (const s of r.sections) parts.push('', '='.repeat(48), `SETOR: ${s.title.toUpperCase()}  (${d})`, '='.repeat(48), ...s.items.map((i) => (i ? (i.startsWith('   ') || i.endsWith(':') ? i : `[  ] ${i}`) : '')))
  return parts.join('\n')
}

// Destinatário: administração (se a clínica tiver) ou recepção; sem nenhum dos dois, os gestores.
export async function routineRecipients(c: Clinic) {
  const pick = async (code: string) => (await prisma.user.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, isActive: true, accessProfiles: { some: { profile: { code, isActive: true } } } }, select: { email: true }, take: 10 })).map((u) => u.email.toLowerCase())
  const adm = await pick('ADMINISTRACAO')
  if (adm.length) return { to: adm, via: 'Administração' }
  const rec = await pick('RECEPCAO')
  if (rec.length) return { to: rec, via: 'Recepção' }
  return { to: await managerEmails(c.id, c.tenantId, await loadFollowSettings(c.id)), via: 'Gestão' }
}

export async function sendDailyRoutine(c: Clinic, opts: { force?: boolean; now?: Date } = {}) {
  const now = opts.now || new Date()
  const today = brtDay(now)
  const brt = new Date(now.getTime() - 3 * 3600000)
  const flag = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId: c.id, key: 'DAILY_ROUTINE' } } }).catch(() => null)
  const last = ((flag?.metadata || {}) as { lastSent?: string }).lastSent || null
  if (!opts.force && (last === today || brt.getUTCHours() < 7 || brt.getUTCDay() === 0)) return false
  const { to } = await routineRecipients(c)
  if (!to.length) return false
  const text = routineText(c, await buildRoutine(c, now))
  let ok = 0
  for (const e of [...new Set(to)]) if (await sendMail(e, `Rotina diária por setor — ${c.name} — ${today.slice(8, 10)}/${today.slice(5, 7)}`, text)) ok++
  if (ok) await prisma.tenantFeatureFlag.upsert({ where: { clinicId_key: { clinicId: c.id, key: 'DAILY_ROUTINE' } }, update: { enabled: true, metadata: { lastSent: today } as never }, create: { clinicId: c.id, tenantId: c.tenantId, key: 'DAILY_ROUTINE', enabled: true, rolloutStage: 'GA', metadata: { lastSent: today } as never } })
  return ok > 0
}
