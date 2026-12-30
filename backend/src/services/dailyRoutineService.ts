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
  // Dados extras do memorando (28/12/2026): ontem, próximos 4 dias, faltas, retorno e laboratório.
  const yStart = new Date(dayStart.getTime() - DAY), ahead = new Date(dayStart.getTime() + 4 * DAY)
  const sel2 = { select: { id: true, scheduledAt: true, procedure: true, status: true, patientId: true, patient: { select: { fullName: true, phone: true } } } } as const
  const [yesterday, upcoming, missed, old4, labsAhead] = await Promise.all([
    prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, scheduledAt: { gte: yStart, lt: dayStart }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } }, ...sel2, take: 200 }).catch(() => []),
    prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, scheduledAt: { gte: dayStart, lt: ahead }, status: { notIn: ['CANCELLED'] } }, orderBy: { scheduledAt: 'asc' }, ...sel2, take: 400 }).catch(() => []),
    prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, scheduledAt: { gte: new Date(dayStart.getTime() - 7 * DAY), lt: dayStart }, status: 'NO_SHOW' }, ...sel2, take: 100 }).catch(() => []),
    unscheduledPatients(c.id, c.tenantId, { now, minDays: 120, maxMonths: 24 }).catch(() => []),
    prisma.labServiceOrder.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, NOT: { status: { in: ['DELIVERED', 'CANCELLED', 'RECEIVED', 'Entregue', 'Cancelado'] } } }, select: { patientName: true, service: true, laboratoryName: true, dueAt: true }, take: 300 }).catch(() => []),
  ])
  const norm = (t: string) => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const dm = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })
  const futureRows = yesterday.length ? await prisma.appointment.findMany({ where: { clinicId: c.id, tenantId: c.tenantId, patientId: { in: [...new Set(yesterday.map((a) => a.patientId))] }, scheduledAt: { gte: now }, status: { notIn: ['CANCELLED', 'NO_SHOW'] } }, select: { patientId: true } }).catch(() => []) : []
  const hasFuture = new Set(futureRows.map((r) => r.patientId))
  const noReturn = [...new Map(yesterday.filter((a) => !hasFuture.has(a.patientId)).map((a) => [a.patientId, a])).values()]
  const labByName = new Map<string, (typeof labsAhead)>()
  for (const l of labsAhead) labByName.set(norm(l.patientName), [...(labByName.get(norm(l.patientName)) || []), l])
  // Antecipação: paciente agendado nos próximos 3 dias cujo serviço de laboratório ainda não chegou ou vence perto/depois da consulta.
  const anticipate: string[] = []
  for (const a of upcoming.filter((x) => x.scheduledAt.getTime() < dayStart.getTime() + 4 * DAY)) {
    for (const l of labByName.get(norm(a.patient.fullName)) || []) {
      const late = l.dueAt.getTime() > a.scheduledAt.getTime() - DAY
      anticipate.push(`${dm(a.scheduledAt)} ${hhmm(a.scheduledAt)} — ${a.patient.fullName}: ${l.service} (${l.laboratoryName}), prazo do laboratório ${dm(l.dueAt)}${late ? ' — RISCO: pode não chegar a tempo; cobrar o laboratório e avisar o dentista' : ' — conferir se chegou'}`)
    }
  }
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
  rec.push('', 'Tarefas fixas da recepção (marque ao concluir):')
  rec.push(`1) Cobranças — ligar e enviar WhatsApp; entregar ao gestor o relatório de quem deve, quanto e há quantos dias, para decidir: administrativo, jurídico ou cartório.${debt.length ? '' : ' (nenhum inadimplente hoje)'}`)
  for (const d of debt.slice(0, 15)) rec.push(`   ${d.name} — ${brl(d.total)} — ${d.daysOverdue} dia(s) em atraso${d.daysOverdue > 90 ? ' — SUGERIR jurídico/cartório' : d.daysOverdue > 30 ? ' — cobrança reforçada' : ''}${d.phone ? ` — ${d.phone}` : ''}`)
  rec.push(`2) Retorno de pacientes antigos — ${old4.length} paciente(s) sem vir há mais de 4 meses: ligar e enviar WhatsApp, e-mail ou SMS convidando para a revisão.`)
  for (const u of old4.slice(0, 10)) rec.push(`   ${u.name}${u.phone ? ` — ${u.phone}` : ''} — ${u.daysAway} dia(s) sem vir`)
  rec.push(`3) Conferir se os pacientes de ontem foram reagendados — ${noReturn.length ? `${noReturn.length} SEM retorno marcado:` : 'todos com retorno ou sem pendência.'}`)
  for (const a of noReturn.slice(0, 15)) rec.push(`   ${a.patient.fullName} (${a.procedure})${a.patient.phone ? ` — ${a.patient.phone}` : ''}`)
  rec.push(`4) Confirmar presença: ${todayAppts.length} de hoje + ${tomorrowAppts.length} de amanhã (2 confirmações).`)
  for (const a of tomorrowAppts.filter((x) => !x.confirmation).slice(0, 15)) rec.push(`   Amanhã ${hhmm(a.scheduledAt)} — ${a.patient.fullName} (${a.procedure}) — confirmar`)
  rec.push('5) Conferir os pacientes do dia: contrato, nota promissória, boleto lançado; se o lançamento cobre todos os trabalhos em andamento e se há valor novo para lançar (aviso "Conferir parcelas" na agenda).')
  const firstMissed = missed.filter((a) => /consulta|avalia|primeira/i.test(a.procedure))
  rec.push(`6) Consulta inicial que faltou — ${firstMissed.length ? 'ligar e remarcar (o paciente também recebe o link de reagendamento):' : 'nenhuma falta de consulta inicial nos últimos 7 dias.'}`)
  for (const a of firstMissed.slice(0, 10)) rec.push(`   ${a.patient.fullName}${a.patient.phone ? ` — ${a.patient.phone}` : ''} (faltou em ${dm(a.scheduledAt)})`)
  rec.push(`7) Orçamentos que não fecharam — ${budgets.length} em aberto: perguntar ao paciente se decidiu e registrar a resposta.`)
  rec.push('8) Laboratório — antecipar 2 ou 3 dias antes do agendamento para o paciente não vir sem o serviço estar com o dentista:')
  if (anticipate.length) rec.push(...anticipate.map((t) => `   ${t}`)); else rec.push('   Nenhum serviço de laboratório ligado a consultas dos próximos 4 dias.')
  sections.push({ code: 'RECEPCAO', title: 'Recepção', items: rec })

  const aux: string[] = todayAppts.map((a) => `${hhmm(a.scheduledAt)} — Confirmar se ${a.patient.fullName} chegou e avisar ${docName(a)} (${a.procedure}).`)
  for (const a of tomorrowAppts.filter((x) => SURGERY_RE.test(x.procedure))) aux.push(`Amanhã ${hhmm(a.scheduledAt)} — ${a.patient.fullName}: ${a.procedure}. Conferir se há osso/enxerto e materiais separados, kit cirúrgico e exames.`)
  for (const l of labs) aux.push(`Laboratório: ${l.service} de ${l.patientName} (${l.laboratoryName}) — prazo ${l.dueAt.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Conferir chegada ou pedir peça/dente.`)
  if (!aux.length) aux.push('Sem tarefas específicas hoje. Confira a reposição de materiais e a organização das salas.')
  aux.push('', 'Rotina fixa das auxiliares (marque ao concluir):')
  if (anticipate.length) { aux.push('Laboratório: cobrar da recepção o serviço (2 ou 3 dias antes do paciente vir). Antecipações de hoje:'); aux.push(...anticipate.map((t) => `   ${t}`)) }
  aux.push(
    'Conferir os materiais do dia e separar o que cada atendimento vai usar.',
    'Anotar o procedimento realizado nas fichas.',
    'Conferir se há procedimento que não está no orçamento: avisar o paciente e a recepcionista.',
    'Compressor e bomba de vácuo: ligar no início do expediente; desligar na hora do almoço; religar depois do almoço; no fim do dia esgotar o compressor e desligar bomba e compressor.',
    'Conferir material de consumo que está faltando e pedir.',
    'Conferir as gavetas e organizar os materiais (buscar na esterilização).',
    'Anotar a falta de instrumental e providenciar reposição; registrar no relatório o que aconteceu (sumiu, acabou, estragou...).',
    'Montar as mesas de acordo com cada atendimento.',
    'Fazer a antissepsia da sala e dos equipamentos entre um paciente e outro.',
    'Enviar os escaneamentos ao laboratório logo depois do atendimento, sempre com a ordem de serviço.',
    'Colocar exames, fotos, escaneamentos e projetos no prontuário do paciente.',
    'Entregar moldagens e serviços à recepção para envio ao laboratório competente, sempre com ordem de serviço preenchida e lançada no sistema.',
    'Conferir o que sobrou do dia: instrumental perdido, material usado e itens para repor amanhã.',
  )
  sections.push({ code: 'AUXILIAR', title: 'Auxiliares', items: aux })

  const ster: string[] = [`Preparar kits para ${todayAppts.length} atendimento(s) de hoje${tomorrowAppts.length ? ` e conferir os ${tomorrowAppts.length} de amanhã` : ''}.`]
  for (const r of reminders.filter((x) => /autoclave|esteril|biol/i.test(`${x.title} ${x.kind}`))) ster.push(`${r.title} — vencimento ${r.dueDate.toISOString().slice(8, 10)}/${r.dueDate.toISOString().slice(5, 7)}. Fazer e registrar.`)
  ster.push('Fazer o teste da autoclave conforme a rotina da clínica e registrar o resultado.', 'Conferir validade dos materiais esterilizados.')
  ster.push('', 'Rotina fixa da esterilização (marque ao concluir):',
    'Identificar o que faz parte de cada kit e repor o que está faltando.',
    'Fazer os testes da autoclave e anotar na folha de controle da vigilância sanitária.',
    'Usar sempre EPI: luva grossa para lavar e esterilizar os materiais.',
    'Descartar perfurocortantes em embalagem própria e acondicionar o lixo como lixo hospitalar.',
    'Não jogar fora peças ou objetos sem confirmar com o dentista se podem ser descartados ou reutilizados após esterilização.',
    'Embalar, acondicionar e classificar os materiais para não haver mistura.',
    'Enviar à sala de atendimento depois do fim do ciclo, para não acumular na esterilização nem faltar nas clínicas.',
    'Manter os equipamentos organizados e funcionando; avisar o responsável de qualquer defeito.')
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
  dent.push('', 'Rotina fixa dos dentistas (marque ao concluir):',
    'META DE VENDA DO DIA: R$ 1.000,00.',
    'Não deixar paciente sem sequência e sem agendar.')
  if (anticipate.length) { dent.push('Serviços de laboratório dos seus próximos pacientes (acompanhar e rastrear):'); dent.push(...anticipate.map((t) => `   ${t}`)) } else dent.push('Acompanhar o caso do paciente, pedir materiais para a próxima consulta e conferir o serviço no laboratório.')
  dent.push(
    'Verificar procedimentos que estão retornando para refazer e buscar solução para não repetir.',
    'Resolver reclamações do paciente; evitar transferir de dentista sem buscar solução para o problema.',
    'Conferir se o procedimento realizado foi anotado no sistema.',
    'Conferir se o paciente foi reagendado para retorno.',
    'Conferir se o serviço foi enviado ao laboratório com a ordem de serviço (digital ou analógica).',
    'Conferir se o serviço está pronto antes de atender o paciente.',
    'Relatar o paciente que não foi atendido e por quê; se não deu para fazer o programado, relatar se havia outro procedimento a fazer no lugar.',
    'Não atrasar paciente e jamais deixar ir embora quem veio à clínica sem ser atendido.',
    'Zelar pelos equipamentos e materiais.',
    'Semana (sexta-feira): montar relatório semanal — pacientes atendidos, casos finalizados, tratamentos novos iniciados, vendas novas em pacientes da clínica e índice de satisfação (pedir ao paciente que preencha na recepção).')
  sections.push({ code: 'DENTISTA', title: 'Dentistas', items: dent })

  const labDue = labsAhead.filter((l) => l.dueAt.getTime() < dayStart.getTime() + 3 * DAY).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
  const lab: string[] = [labDue.length ? 'Serviços com prazo nos próximos 3 dias (ou atrasados) — conferir se estão prontos:' : 'Nenhum serviço com prazo nos próximos 3 dias.']
  for (const l of labDue.slice(0, 25)) lab.push(`   ${l.service} — ${l.patientName} (${l.laboratoryName}) — prazo ${dm(l.dueAt)}${l.dueAt < dayStart ? ' — ATRASADO' : ''}`)
  lab.push('', 'Rotina fixa do laboratório (marque ao concluir):',
    'Conferir os serviços com 3 dias de antecedência e ver se estão prontos.',
    'Conferir materiais e produtos de consumo; não deixar acabar.',
    'Cuidar da limpeza e da manutenção dos equipamentos.',
    'Trabalhar sempre antecipado com os prazos.',
    'Não deixar trabalho para entregar no mesmo dia em que o paciente está agendado.')
  sections.push({ code: 'LABORATORIO', title: 'Laboratório', items: lab })

  const fin: string[] = payables.map((p) => `Pagar ${brl(p.amount)} — ${p.description} (${p.personName})${p.dueDate.toISOString().slice(0, 10) < today ? ' — VENCIDA' : ' — vence hoje'}`)
  fin.push('Lançar no contas a pagar as contas e boletos recebidos ontem (e-mail, correio, WhatsApp).', 'Conferir baixas pendentes e recebimentos do Asaas.')
  if (debt.length) fin.push(`Acompanhar ${debt.length} inadimplente(s) com a recepção.`)
  fin.push('Conferir o fechamento do caixa de ontem (quem pagou, forma, quem recebeu, dinheiro no caixa ou enviado à conta).', 'Conferir se todo pagamento recebido tem recibo ou nota emitida.', 'Receber da recepção o relatório de cobranças e decidir os casos: administrativo, jurídico ou cartório.')
  sections.push({ code: 'FINANCEIRO', title: 'Financeiro', items: fin })

  if (g) {
    const adm = [g.goal ? `Meta do mês ${brl(g.goal)}: recebido ${brl(g.received)} (${g.pct}%), faltam ${brl(g.gap)}.` : 'Defina a meta de faturamento do mês em Crescimento.', ...g.suggestions.slice(0, 5).map((s) => `${s.title}: ${s.text}`)]
    adm.push('', 'Conferência do gestor (marque ao concluir):',
      `Recepção: ${noReturn.length} paciente(s) de ontem sem retorno marcado; ${old4.length} sem vir há mais de 4 meses; ${debt.length} inadimplente(s).`,
      'Conferir se cada setor entregou a lista de ontem preenchida e assinada; cobrar o que ficou pendente.',
      'Conferir a meta de venda diária dos dentistas (R$ 1.000,00) e a de faturamento do mês.',
      'Conferir os serviços de laboratório com prazo nos próximos 3 dias.',
      'Conferir o relatório da auxiliar sobre instrumental e materiais que faltaram, sumiram ou estragaram.')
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
