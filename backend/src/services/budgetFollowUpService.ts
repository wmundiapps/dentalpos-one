import { prisma } from '../lib/prisma'
import { dispatchRevah } from './revahProviderService'
import { brtDay, sendMail, managerEmails, loadSettings as loadFollowSettings, type Clinic } from './followUpService'

// Régua de avisos dos orçamentos em aberto (decisão de 22/12/2026): e-mail e SMS automáticos; WhatsApp em fila (a recepção envia um a um).
// Estado de cada orçamento fica em Budget.optionsJson.followUp (sem tabela nova). Config na flag da clínica.
export const BF_KEY = 'BUDGET_FOLLOWUP'
const DAY = 86400000
const RAVEL_CLINIC_ID = 'cmu2rt54z0001nta95jn2544c'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export type BudgetFollowSettings = { enabled: boolean; email: boolean; sms: boolean; maxMessages: number; windowDays: number; lastRun: string | null }
export async function loadBudgetFollow(clinicId: string): Promise<BudgetFollowSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: BF_KEY } } }).catch(() => null)
  const m = (row?.metadata || {}) as Partial<BudgetFollowSettings>
  return {
    enabled: row ? row.enabled && m.enabled !== false : clinicId === RAVEL_CLINIC_ID,
    email: m.email !== false, sms: m.sms === true,
    maxMessages: Math.min(60, Math.max(2, Number(m.maxMessages) || 14)), windowDays: Math.min(180, Math.max(7, Number(m.windowDays) || 60)),
    lastRun: m.lastRun || null,
  }
}
export async function saveBudgetFollow(clinicId: string, tenantId: string, s: BudgetFollowSettings) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: BF_KEY } },
    update: { enabled: s.enabled, metadata: s as never },
    create: { clinicId, tenantId, key: BF_KEY, enabled: s.enabled, rolloutStage: 'GA', metadata: s as never },
  })
}

// ---------- o que acontece se não tratar (texto de orientação ao paciente; revisar com o dentista responsável) ----------
type Info = { re: RegExp; label: string; benefit: string; risk: string }
const INFO: Info[] = [
  { re: /restaura|resina|cárie|carie/i, label: 'restauração', benefit: 'Tratar cedo preserva o dente, costuma ser rápido e mais simples.', risk: 'Uma cárie pequena que não é tratada pode se aprofundar até o nervo e evoluir para um problema de canal, com dor e custo bem maiores.' },
  { re: /canal|endodont|pulpo/i, label: 'tratamento de canal', benefit: 'O canal tratado elimina a dor e permite manter o seu dente natural.', risk: 'Sem tratar, a infecção pode formar um abscesso, destruir o osso ao redor e levar à perda do dente. Em alguns casos a infecção pode se espalhar, e bactérias da boca podem cair na corrente sanguínea, o que preocupa especialmente quem tem problema de coração (como risco de endocardite bacteriana).' },
  { re: /extra[cç]|exodont|siso/i, label: 'extração', benefit: 'Resolver a causa tira a dor e a infecção e deixa o caminho livre para repor o dente.', risk: 'Um dente comprometido que fica na boca pode manter infecção, afetar os vizinhos e piorar a perda de osso.' },
  { re: /implante|enxerto|seio|osso|regenera/i, label: 'implante / enxerto', benefit: 'Repor o dente devolve mastigação, estética e segurança para sorrir.', risk: 'Com o tempo sem o dente, o osso diminui de volume, os dentes vizinhos se movem e o tratamento fica mais longo e mais caro.' },
  { re: /prótese|protese|coroa|faceta|protocolo|lente|onlay|inlay/i, label: 'prótese', benefit: 'A reabilitação devolve função e estética e protege os dentes que restam.', risk: 'Dentes enfraquecidos podem fraturar e a mordida pode se desequilibrar, sobrecarregando os outros dentes.' },
  { re: /perio|gengiv|raspagem|periodont|tártaro|tartaro/i, label: 'tratamento da gengiva', benefit: 'Gengiva saudável mantém os dentes firmes e ajuda na saúde do corpo todo.', risk: 'A inflamação da gengiva pode avançar, destruir o osso que sustenta o dente e causar mobilidade e perda dentária. Ela também se associa a piora de diabetes e de problemas cardiovasculares.' },
  { re: /ortodon|aparelho|alinhador|ortopedia/i, label: 'tratamento ortodôntico', benefit: 'Dentes alinhados são mais fáceis de limpar e a mordida trabalha de forma equilibrada.', risk: 'O desalinhamento pode acumular placa, desgastar os dentes e sobrecarregar a articulação da mandíbula.' },
  { re: /placa|bruxismo|atm|dtm/i, label: 'placa de proteção', benefit: 'A placa protege os dentes e alivia dores e tensão.', risk: 'O ranger dos dentes desgasta o esmalte, pode trincar dentes e causar dor de cabeça e na articulação da mandíbula.' },
  { re: /limpeza|profilaxia|prevenção|prevencao|manuten/i, label: 'limpeza e manutenção', benefit: 'A prevenção evita problemas maiores e custa muito menos que o tratamento.', risk: 'Sem limpeza profissional, o tártaro se acumula e favorece cáries, gengivite e mau hálito.' },
  { re: /clareamento|estétic|estetic|harmoniza|botox|preenchimento|skinbooster/i, label: 'tratamento estético', benefit: 'Cuidar do sorriso e da face aumenta a autoestima e a confiança no dia a dia.', risk: 'Adiar não traz riscos à saúde, mas quem cuida do resultado com acompanhamento mantém o efeito por mais tempo.' },
]
const FALLBACK: Info = { re: /./, label: 'tratamento', benefit: 'Começar o tratamento no tempo certo costuma ser mais simples, mais rápido e mais econômico.', risk: 'Problemas bucais que não são tratados tendem a evoluir, trazendo mais dor, mais consultas e custo maior.' }
export const infoFor = (name: string) => INFO.find((i) => i.re.test(name)) || FALLBACK

type Item = { name: string; total?: number }
export function budgetItems(b: { description: string; optionsJson: any }): Item[] {
  const pi = b.optionsJson?.priceItems
  if (Array.isArray(pi) && pi.length) return pi.map((i: any) => ({ name: String(i.name), total: Number(i.total) || undefined }))
  return String(b.description || '').split(/[,;•\n]+/).map((s) => ({ name: s.trim() })).filter((i) => i.name).slice(0, 12)
}

export function buildMessage(step: number, ctx: { first: string; clinic: string; phone: string; total: number; installments: number; installmentValue: number; items: Item[]; validUntil: Date }): { subject: string; text: string } {
  const { first, clinic, phone, total, installments, installmentValue, items, validUntil } = ctx
  const contact = phone ? `Responda esta mensagem ou ligue para ${phone}` : 'Responda esta mensagem'
  const list = items.map((i) => `• ${i.name}${i.total ? ` — ${brl(i.total)}` : ''}`).join('\n')
  const pay = installments > 1 ? `${brl(total)} em até ${installments}x de ${brl(installmentValue)}` : brl(total)
  const invite = `Que tal reservar já o seu primeiro horário? ${contact} e escolhemos o melhor dia para você.`
  const opt = `\n\nSe não quiser mais receber estes avisos, responda SAIR.`
  if (step === 1) return { subject: `${first}, o seu orçamento na ${clinic}`, text: `Olá, ${first}! Aqui é da ${clinic}.\n\nSeparamos o orçamento do seu tratamento:\n${list}\n\nValor total: ${pay}.\nValidade: ${validUntil.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Também temos desconto no PIX e condições especiais de parcelamento.\n\n${invite}${opt}` }
  if (step === 2) return { subject: `${first}, o seu orçamento continua reservado`, text: `Olá, ${first}! Passando para lembrar que o seu orçamento (${pay}) continua reservado, mas a validade é até ${validUntil.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.\n\nSe ficou alguma dúvida sobre o tratamento ou sobre o pagamento, é só falar com a gente: tiramos todas as dúvidas sem compromisso.\n\n${invite}${opt}` }
  // Mensagem 8 (uma semana depois): pergunta o que faltou para fechar e convida a voltar para ajustar o tratamento.
  if (step === 8) return { subject: `${first}, o que faltou para você começar o seu tratamento?`, text: `Olá, ${first}! Aqui é da ${clinic}.\n\nJá faz uma semana que preparamos o seu orçamento (${pay}) e queremos entender o que faltou para você contratar:\n\n• O valor ficou pesado? Podemos alongar o prazo ou tratar por fases, pagando só a etapa que você começar.\n• Ficou com dúvida sobre algum procedimento?\n• Prefere outro dia, horário ou profissional?\n• Quer uma segunda opinião ou ajustar o que foi proposto?\n\nVolte à clínica para ajustarmos o orçamento do jeito que cabe em você. ${contact}.${opt}` }
  const idx = step > 8 ? step - 4 : step - 3
  const item = items.length ? items[idx % items.length] : { name: 'seu tratamento' }
  const info = infoFor(item.name)
  const kind = idx % 4
  const header = `Olá, ${first}! Aqui é da ${clinic}.\n\n`
  if (kind === 0) return { subject: `${first}, por que começar o seu tratamento agora`, text: `${header}Sobre ${item.name}: ${info.benefit}\n\nNo seu orçamento temos ${items.length} procedimento(s) para cuidar da sua saúde bucal. Começar logo faz diferença.\n\n${invite}${opt}` }
  if (kind === 1) return { subject: `${first}, o que pode acontecer se o tratamento esperar`, text: `${header}Queremos que você fique tranquilo(a), mas é importante saber: ${info.risk}\n\nPor isso vale não deixar para depois. ${invite}${opt}` }
  if (kind === 2) return { subject: `${first}, condições para caber no seu bolso`, text: `${header}Se o valor foi o que fez você esperar, podemos ajudar: temos prazos maiores de pagamento e também a opção de tratar por fases, pagando só a etapa que você escolher agora e as demais depois. Assim você começa a cuidar do que é mais urgente sem pesar no orçamento.\n\n${invite}${opt}` }
  return { subject: `${first}, cuidar de ${info.label} faz bem à sua saúde`, text: `${header}${info.benefit} ${info.risk}\n\nVamos começar pelo mais importante? Podemos montar o tratamento por fases e com prazo maior. ${invite}${opt}` }
}

type Follow = { sent: Array<{ n: number; at: string; ch: string[] }>; stopped?: boolean; stopReason?: string }
const followOf = (b: { optionsJson: any }): Follow => ({ sent: [], ...(b.optionsJson?.followUp || {}) })
const waDigits = (phone: string | null) => { const d = String(phone || '').replace(/\D/g, ''); return d.length >= 10 ? (d.length <= 11 ? `55${d}` : d) : '' }

// Orçamentos que pedem mensagem hoje (para o envio automático e para a fila de WhatsApp).
export async function dueBudgetMessages(c: Clinic, s: BudgetFollowSettings, now = new Date()) {
  const rows = await prisma.budget.findMany({
    where: { clinicId: c.id, tenantId: c.tenantId, status: 'PENDING', createdAt: { gte: new Date(now.getTime() - s.windowDays * DAY) } },
    include: { patient: { select: { id: true, fullName: true, email: true, phone: true, isActive: true } }, appointments: { select: { id: true, status: true } } },
    orderBy: { createdAt: 'asc' }, take: 400,
  })
  const today = brtDay(now)
  const out: Array<{ budgetId: string; patientId: string; name: string; email: string | null; phone: string | null; step: number; subject: string; text: string; total: number }> = []
  for (const b of rows) {
    const f = followOf(b)
    if (f.stopped || !b.patient?.isActive) continue
    if (b.appointments.some((a) => !['CANCELLED', 'NO_SHOW'].includes(a.status))) { await stopFollow(b, 'AGENDOU'); continue }
    if (f.sent.length >= s.maxMessages) continue
    if (b.validUntil.getTime() + 30 * DAY < now.getTime()) continue
    const last = f.sent[f.sent.length - 1]
    const lastDay = last ? brtDay(new Date(last.at)) : ''
    if (lastDay === today) continue
    if (!last && now.getTime() - b.createdAt.getTime() < 20 * 3600000) continue // 1ª mensagem: a partir do dia seguinte
    const step = f.sent.length + 1
    const msg = buildMessage(step, { first: b.patient.fullName.split(' ')[0], clinic: c.name, phone: c.phone, total: b.totalAmount, installments: b.installments, installmentValue: b.installmentValue, items: budgetItems(b), validUntil: b.validUntil })
    out.push({ budgetId: b.id, patientId: b.patientId, name: b.patient.fullName, email: b.patient.email, phone: b.patient.phone, step, total: b.totalAmount, ...msg })
  }
  return out
}

async function stopFollow(b: { id: string; optionsJson: any }, reason: string) {
  const f = followOf(b)
  await prisma.budget.update({ where: { id: b.id }, data: { optionsJson: { ...(b.optionsJson || {}), followUp: { ...f, stopped: true, stopReason: reason } } } }).catch(() => undefined)
}

async function markSent(budgetId: string, step: number, channels: string[], at: Date) {
  const b = await prisma.budget.findUnique({ where: { id: budgetId }, select: { id: true, optionsJson: true } })
  if (!b) return
  const f = followOf(b)
  await prisma.budget.update({ where: { id: b.id }, data: { optionsJson: { ...(b.optionsJson as object || {}), followUp: { ...f, sent: [...f.sent, { n: step, at: at.toISOString(), ch: channels }] } } } })
}

// Rotina diária (a partir das 9h de Brasília): e-mail e SMS saem sozinhos; WhatsApp fica na fila do dia (/orcamentos-salvos).
export async function processBudgetFollowUps(c: Clinic, now = new Date(), opts: { force?: boolean } = {}) {
  const s = await loadBudgetFollow(c.id)
  if (!s.enabled) return { sent: 0 }
  const today = brtDay(now)
  const hour = new Date(now.getTime() - 3 * 3600000).getUTCHours()
  if (!opts.force && (s.lastRun === today || hour < 9)) return { sent: 0 }
  const optOut = new Set((await prisma.emailOptOut.findMany({ where: { clinicId: c.id }, select: { email: true } })).map((o) => o.email.toLowerCase()))
  const smsKey = String(process.env.COMTELE_API_KEY || '').trim()
  let sent = 0
  const copy: string[] = []
  for (const m of (await dueBudgetMessages(c, s, now)).slice(0, 120)) {
    const channels: string[] = []
    const email = String(m.email || '').trim().toLowerCase()
    if (s.email && EMAIL_RE.test(email) && !optOut.has(email)) { if (await sendMail(email, m.subject, m.text).catch(() => false)) channels.push('EMAIL') }
    if (s.sms && smsKey && waDigits(m.phone)) {
      const short = `${c.name}: ${m.text.split('\n\n').slice(1, 2).join(' ').slice(0, 130)} Responda SAIR p/ parar.`
      const r = await dispatchRevah('SMS', waDigits(m.phone), short, { apiKey: smsKey }).catch(() => null)
      if (r && !r.simulated) channels.push('SMS')
    }
    // Sempre avança a régua (mesmo sem e-mail/SMS) para a mensagem de WhatsApp ficar na fila do dia sem repetir.
    if (channels.length) {
      await markSent(m.budgetId, m.step, channels, now); sent++
      copy.push([`PARA: ${m.name} (${[email, waDigits(m.phone)].filter(Boolean).join(' / ') || 'sem contato'}) • aviso nº ${m.step} • canais: ${channels.join(', ')}`, `ASSUNTO: ${m.subject}`, '', m.text, '', '------------------------------'].join('\n'))
    }
  }
  // Cópia para o dono/gestores: quem recebeu e o texto enviado.
  if (copy.length) {
    const to = await managerEmails(c.id, c.tenantId, await loadFollowSettings(c.id)).catch(() => [] as string[])
    for (const addr of to.slice(0, 5)) await sendMail(addr, `Cópia da régua de orçamentos: ${copy.length} aviso(s) enviado(s)`, [`Avisos enviados hoje aos pacientes com orçamento em aberto (${c.name}):`, '', ...copy].join('\n')).catch(() => false)
  }
  await saveBudgetFollow(c.id, c.tenantId, { ...s, lastRun: today })
  return { sent }
}

// Fila de WhatsApp do dia: quem já recebeu a mensagem de hoje por outro canal ou quem tem só telefone.
export async function whatsappQueue(c: Clinic, now = new Date()) {
  const s = await loadBudgetFollow(c.id)
  const rows = await dueBudgetMessages(c, { ...s, enabled: true }, now)
  return rows.filter((m) => waDigits(m.phone)).map((m) => ({ budgetId: m.budgetId, name: m.name, step: m.step, total: m.total, link: `https://wa.me/${waDigits(m.phone)}?text=${encodeURIComponent(m.text.replace(/\n\nSe não quiser.*$/s, '\n\nSe não quiser mais receber, responda SAIR.'))}` }))
}

export async function markWhatsappSent(clinicId: string, budgetId: string, now = new Date()) {
  const b = await prisma.budget.findFirst({ where: { id: budgetId, clinicId }, select: { id: true, optionsJson: true } })
  if (!b) return false
  const f = followOf(b)
  await markSent(b.id, f.sent.length + 1, ['WHATSAPP'], now)
  return true
}

export async function stopBudgetFollow(clinicId: string, budgetId: string, stop: boolean) {
  const b = await prisma.budget.findFirst({ where: { id: budgetId, clinicId }, select: { id: true, optionsJson: true } })
  if (!b) return false
  const f = followOf(b)
  await prisma.budget.update({ where: { id: b.id }, data: { optionsJson: { ...(b.optionsJson as object || {}), followUp: { ...f, stopped: stop, stopReason: stop ? 'MANUAL' : undefined } } } })
  return true
}
