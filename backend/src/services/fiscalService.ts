import { randomUUID } from "crypto"
import { prisma } from "../lib/prisma"
import { decryptSecret } from "./secretVault"
import { dispatchRevah, type RevahChannel } from "./revahProviderService"

// Automacao fiscal real. Origem: lancamentos de receita PAGOS no financeiro.
// Receita Saude nao tem API publica: o protocolo e registrado manualmente.
// NFS-e: emitida fora ou pela conta Asaas da clinica; o numero e registrado aqui.

type Ctx = { clinicId: string; tenantId: string; actorId?: string }
const PENDENTES = ["AGUARDANDO_EMISSAO", "PROGRAMADO", "AGUARDANDO_RECEITA_SAUDE", "FALHA"]
const EMITIDOS = ["EMITIDO", "ENVIADO", "CONCLUIDO"]
const digits = (v?: string | null) => String(v || "").replace(/\D/g, "")

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function cleanEmail(v: any) {
  const e = String(v || "").trim().toLowerCase()
  if (!e) return null
  if (!EMAIL_RE.test(e)) throw new Error(`E-mail invalido: ${e}`)
  return e
}

// Lista de e-mails separados por vírgula, ponto e vírgula ou espaço (guardada com vírgula).
function cleanEmailList(v: any) {
  const list = String(v || "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean)
  const bad = list.find((e) => !EMAIL_RE.test(e))
  if (bad) throw new Error(`E-mail invalido: ${bad}`)
  return list.length ? [...new Set(list)].join(",") : null
}

export async function getRule(c: Ctx) {
  const found = await prisma.fiscalRule.findUnique({ where: { clinicId: c.clinicId } })
  if (found) return found
  return prisma.fiscalRule.create({ data: { id: randomUUID(), clinicId: c.clinicId, tenantId: c.tenantId } })
}

export async function saveRule(c: Ctx, body: any) {
  await getRule(c)
  const canais = String(body?.sendChannels || "EMAIL").split(",").map((s) => s.trim().toUpperCase()).filter((s) => ["EMAIL", "WHATSAPP", "SMS", "TELEGRAM"].includes(s))
  return prisma.fiscalRule.update({
    where: { clinicId: c.clinicId },
    data: {
      autoProcess: Boolean(body?.autoProcess),
      issueDelayMinutes: Math.max(0, Math.min(10080, Number(body?.issueDelayMinutes ?? 60))),
      defaultKindPJ: ["NFSE", "RECIBO"].includes(String(body?.defaultKindPJ)) ? String(body.defaultKindPJ) : "NFSE",
      defaultKindPF: ["RECEITA_SAUDE", "RECIBO"].includes(String(body?.defaultKindPF)) ? String(body.defaultKindPF) : "RECEITA_SAUDE",
      sendChannels: (canais.length ? canais : ["EMAIL"]).join(","),
      requireAccountantApproval: Boolean(body?.requireAccountantApproval),
      serviceCode: body?.serviceCode ? String(body.serviceCode) : null,
      accountantEmail: cleanEmail(body?.accountantEmail),
      adminEmail: cleanEmail(body?.adminEmail),
      noticeEmails: cleanEmailList(body?.noticeEmails),
      autoReceipt: Boolean(body?.autoReceipt),
      issRate: body?.issRate !== undefined && body?.issRate !== null && body?.issRate !== "" ? Number(body.issRate) : null,
      updatedAt: new Date(),
    },
  })
}

async function upsertAlert(c: Ctx, docId: string, code: string, title: string, description: string, priority: string, active: boolean) {
  const found = await prisma.fiscalAlert.findFirst({ where: { fiscalDocumentId: docId, code } })
  if (active && !found) {
    await prisma.fiscalAlert.create({ data: { id: randomUUID(), clinicId: c.clinicId, tenantId: c.tenantId, fiscalDocumentId: docId, code, title, description, priority } })
  } else if (active && found?.resolved) {
    await prisma.fiscalAlert.update({ where: { id: found.id }, data: { resolved: false, resolvedAt: null, resolvedBy: null } })
  } else if (!active && found && !found.resolved) {
    await prisma.fiscalAlert.update({ where: { id: found.id }, data: { resolved: true, resolvedAt: new Date(), resolvedBy: c.actorId || "SISTEMA" } })
  }
}

export async function refreshAlerts(c: Ctx, docId: string) {
  const d = await prisma.fiscalDocument.findFirst({ where: { id: docId, clinicId: c.clinicId } })
  if (!d) return
  const pendente = PENDENTES.includes(d.status)
  const doc = digits(d.payerDocument)
  await upsertAlert(c, d.id, "SEM_DOCUMENTO", "CPF/CNPJ do pagador ausente", `${d.payerName}: o documento fiscal nao pode ser concluido sem CPF ou CNPJ do pagador.`, "CRITICA", pendente && doc.length !== 11 && doc.length !== 14)
  await upsertAlert(c, d.id, "RECEITA_SAUDE", "Receita Saude pendente", `${d.payerName}: pagamento confirmado sem protocolo da Receita Saude registrado.`, "ALTA", d.status === "AGUARDANDO_RECEITA_SAUDE")
  await upsertAlert(c, d.id, "FALHA", "Falha na emissao", `${d.payerName}: ${d.failureReason || "revisar os dados e tentar novamente."}`, "CRITICA", d.status === "FALHA")
  await upsertAlert(c, d.id, "SEM_CONTATO", "Pagador sem e-mail ou telefone", `${d.payerName}: o documento nao podera ser enviado automaticamente.`, "MEDIA", EMITIDOS.includes(d.status) && !d.payerEmail && !d.payerPhone)
}

// Novo processamento: cria um documento fiscal para cada receita paga que ainda nao tem.
// Escolha feita no orçamento/contrato: NOTA (nota fiscal, pessoa jurídica), RECIBO (Receita Saúde, pessoa física) ou OUTRO (paciente dispensa).
export type ProofChoice = { proof: "NOTA" | "RECIBO" | "OUTRO"; payee: "PJ" | "PF" }
export function parseProofChoice(raw: any): ProofChoice | null {
  const proof = String(raw?.proof || "").toUpperCase()
  if (proof === "NOTA") return { proof, payee: "PJ" }
  if (proof === "RECIBO") return { proof, payee: "PF" }
  if (proof === "OUTRO") return { proof, payee: "PF" }
  return null
}
async function proofChoiceFor(c: Ctx, e: { origin?: string | null; originId?: string | null }) {
  if (e.origin !== "BUDGET" || !e.originId) return null
  const b = await prisma.budget.findFirst({ where: { id: e.originId, clinicId: c.clinicId }, select: { optionsJson: true } })
  return parseProofChoice((b?.optionsJson as any)?.fiscal)
}

export async function syncFromFinance(c: Ctx) {
  const rule = await getRule(c)
  const desde = new Date(Date.now() - 180 * 86400000)
  const pagos = await prisma.financialEntry.findMany({
    where: { clinicId: c.clinicId, tenantId: c.tenantId, type: "INCOME", status: "PAID", origin: { not: "REPASSE_INTERNO" }, paidAt: { gte: desde } },
    orderBy: { paidAt: "desc" },
    take: 500,
  })
  const ja = await prisma.fiscalDocument.findMany({ where: { clinicId: c.clinicId, financialEntryId: { in: pagos.map((p) => p.id) } }, select: { financialEntryId: true } })
  const existentes = new Set(ja.map((j) => j.financialEntryId))
  const clinic = await prisma.clinic.findUnique({ where: { id: c.clinicId }, select: { name: true, cnpj: true } })
  let criados = 0
  for (const e of pagos) {
    if (existentes.has(e.id)) continue
    const pac = e.patientId ? await prisma.patient.findFirst({ where: { id: e.patientId, clinicId: c.clinicId }, select: { fullName: true, cpf: true, email: true, phone: true } }) : null
    const choice = await proofChoiceFor(c, e)
    // Sem escolha no orçamento vale a regra da clínica; com escolha, vale o que foi combinado com o paciente.
    const kind = choice ? (choice.proof === "NOTA" ? "NFSE" : choice.proof === "RECIBO" ? "RECEITA_SAUDE" : "OUTRO") : rule.defaultKindPJ
    const issuerType = choice ? choice.payee : "PJ"
    const agora = new Date()
    const status = kind === "OUTRO" ? "NAO_SOLICITADO" : kind === "RECEITA_SAUDE" ? "AGUARDANDO_RECEITA_SAUDE" : rule.autoProcess ? "PROGRAMADO" : "AGUARDANDO_EMISSAO"
    const doc = await prisma.fiscalDocument.create({
      data: {
        id: randomUUID(),
        clinicId: c.clinicId,
        tenantId: c.tenantId,
        financialEntryId: e.id,
        patientId: e.patientId || null,
        issuerType,
        issuerName: issuerType === "PJ" ? clinic?.name || null : "Pessoa física (dentista)",
        issuerDocument: issuerType === "PJ" ? clinic?.cnpj || null : null,
        payerName: pac?.fullName || e.personName || "Pagador",
        payerDocument: pac?.cpf || null,
        payerEmail: pac?.email || null,
        payerPhone: pac?.phone || null,
        description: e.description,
        amount: Number(e.netAmount ?? e.amount),
        competence: (e.competenceDate || e.paidAt || agora).toISOString().slice(0, 7),
        paymentDate: e.paidAt || agora,
        paymentMethod: e.paymentMethod || null,
        kind,
        status,
        scheduledAt: status === "PROGRAMADO" ? new Date(agora.getTime() + rule.issueDelayMinutes * 60000) : null,
      },
    })
    await refreshAlerts(c, doc.id)
    criados++
  }
  return { encontrados: pagos.length, criados }
}

export async function summary(c: Ctx) {
  const [confirmados, pendentes, emitidos, falhasEnvio, valorPendente] = await Promise.all([
    prisma.fiscalDocument.count({ where: { clinicId: c.clinicId, status: { not: "CANCELADO" } } }),
    prisma.fiscalDocument.count({ where: { clinicId: c.clinicId, status: { in: PENDENTES } } }),
    prisma.fiscalDocument.count({ where: { clinicId: c.clinicId, status: { in: EMITIDOS } } }),
    prisma.fiscalSendRecord.count({ where: { clinicId: c.clinicId, status: "FALHOU" } }),
    prisma.fiscalDocument.aggregate({ where: { clinicId: c.clinicId, status: { in: PENDENTES } }, _sum: { amount: true } }),
  ])
  return { confirmedPayments: confirmados, pendingDocuments: pendentes, issuedDocuments: emitidos, deliveryFailures: falhasEnvio, pendingTaxValue: Number(valorPendente._sum.amount || 0) }
}

export async function updateDocument(c: Ctx, id: string, body: any) {
  const d = await prisma.fiscalDocument.findFirst({ where: { id, clinicId: c.clinicId } })
  if (!d) throw new Error("Documento nao encontrado.")
  const kind = ["NFSE", "RECEITA_SAUDE", "RECIBO"].includes(String(body?.kind)) ? String(body.kind) : d.kind
  const issuerType = ["PJ", "PF"].includes(String(body?.issuerType)) ? String(body.issuerType) : d.issuerType
  let status = d.status
  if (PENDENTES.includes(d.status)) status = kind === "RECEITA_SAUDE" ? "AGUARDANDO_RECEITA_SAUDE" : "AGUARDANDO_EMISSAO"
  await prisma.fiscalDocument.update({
    where: { id },
    data: {
      kind, issuerType, status,
      payerName: body?.payerName ? String(body.payerName) : d.payerName,
      payerDocument: body?.payerDocument !== undefined ? digits(body.payerDocument) || null : d.payerDocument,
      payerEmail: body?.payerEmail !== undefined ? String(body.payerEmail).trim() || null : d.payerEmail,
      payerPhone: body?.payerPhone !== undefined ? digits(body.payerPhone) || null : d.payerPhone,
      notes: body?.notes !== undefined ? String(body.notes) : d.notes,
      failureReason: status === "FALHA" ? d.failureReason : null,
      updatedAt: new Date(),
    },
  })
  await refreshAlerts(c, id)
  return prisma.fiscalDocument.findFirst({ where: { id } })
}

// Registra a emissao (NFS-e emitida, protocolo da Receita Saude ou recibo) e envia ao pagador.
export async function registerIssue(c: Ctx, id: string, body: any) {
  const d = await prisma.fiscalDocument.findFirst({ where: { id, clinicId: c.clinicId } })
  if (!d) throw new Error("Documento nao encontrado.")
  const numero = String(body?.documentNumber || "").trim()
  const protocolo = String(body?.protocolNumber || "").trim()
  if (!numero && !protocolo) throw new Error("Informe o numero do documento ou o protocolo.")
  const doc = digits(d.payerDocument)
  if (d.kind !== "RECIBO" && doc.length !== 11 && doc.length !== 14) throw new Error("Informe o CPF ou CNPJ do pagador antes de registrar a emissao.")
  await prisma.fiscalDocument.update({
    where: { id },
    data: { status: "EMITIDO", issuedAt: new Date(), documentNumber: numero || null, protocolNumber: protocolo || null, documentUrl: body?.documentUrl ? String(body.documentUrl) : d.documentUrl, failureReason: null, updatedAt: new Date() },
  })
  await refreshAlerts(c, id)
  const envio = body?.send === false ? null : await sendDocument(c, id)
  return { ok: true, envio }
}

async function senderFor(c: Ctx, channel: string) {
  return prisma.revahSender.findFirst({ where: { clinicId: c.clinicId, tenantId: c.tenantId, channel, isActive: true, isDefault: true } })
}

export async function sendDocument(c: Ctx, id: string) {
  const d = await prisma.fiscalDocument.findFirst({ where: { id, clinicId: c.clinicId } })
  if (!d) throw new Error("Documento nao encontrado.")
  if (!EMITIDOS.includes(d.status)) throw new Error("O documento precisa estar emitido antes do envio.")
  const rule = await getRule(c)
  const nomes: Record<string, string> = { NFSE: "Nota fiscal de servico", RECEITA_SAUDE: "Recibo Receita Saude", RECIBO: "Recibo" }
  const texto = [
    `Ola, ${d.payerName}.`,
    `Segue o seu documento fiscal: ${nomes[d.kind] || "Documento"}${d.documentNumber ? ` n. ${d.documentNumber}` : ""}${d.protocolNumber ? ` (protocolo ${d.protocolNumber})` : ""}.`,
    `Valor: R$ ${Number(d.amount).toFixed(2).replace(".", ",")}.`,
    d.documentUrl ? `Acesse: ${d.documentUrl}` : "",
    d.issuerName ? `Emitido por ${d.issuerName}.` : "",
  ].filter(Boolean).join("\n")
  const resultados: any[] = []
  for (const canal of rule.sendChannels.split(",")) {
    const destino = canal === "EMAIL" ? d.payerEmail : canal === "TELEGRAM" ? null : d.payerPhone
    const base = { id: randomUUID(), clinicId: c.clinicId, tenantId: c.tenantId, fiscalDocumentId: d.id, channel: canal, recipientName: d.payerName }
    if (!destino) {
      resultados.push(await prisma.fiscalSendRecord.create({ data: { ...base, destination: "-", status: "NAO_ENVIADO", failureReason: "Pagador sem contato cadastrado para este canal." } }))
      continue
    }
    try {
      const sender = await senderFor(c, canal)
      let creds: any = sender ? decryptSecret<any>(sender.encryptedCredentials) || {} : null
      let remetente = sender?.address
      // E-mail de documento fiscal nao pode depender de canal configurado: usa a conta da plataforma.
      if (!creds && canal === "EMAIL" && process.env.RESEND_API_KEY) { creds = { apiKey: process.env.RESEND_API_KEY }; remetente = `${d.issuerName || "CompletoDonto"} <contato@dentalpos.com.br>` }
      if (!creds) throw new Error(`Canal ${canal} nao configurado em Canais de Envio.`)
      const r = await dispatchRevah(canal as RevahChannel, destino, texto, { ...creds, subject: `${nomes[d.kind] || "Documento fiscal"} - ${d.issuerName || "CompletoDonto"}` }, remetente)
      resultados.push(await prisma.fiscalSendRecord.create({ data: { ...base, destination: destino, status: r.simulated ? "NAO_ENVIADO" : "ENVIADO", sentAt: new Date(), providerMessageId: r.providerMessageId || null, failureReason: r.simulated ? "Envio simulado: canal sem credenciais." : null } }))
    } catch (erro) {
      resultados.push(await prisma.fiscalSendRecord.create({ data: { ...base, destination: destino, status: "FALHOU", failureReason: erro instanceof Error ? erro.message : "Falha no envio." } }))
    }
  }
  if (resultados.some((r) => r.status === "ENVIADO")) await prisma.fiscalDocument.update({ where: { id: d.id }, data: { status: "ENVIADO", updatedAt: new Date() } })
  await sendCopies(c, d, rule, nomes[d.kind] || "Documento fiscal")
  await refreshAlerts(c, d.id)
  return resultados
}

// Copia por e-mail ao contador e ao administrativo, uma unica vez por documento e destinatario.
async function sendCopies(c: Ctx, d: any, rule: any, nome: string) {
  const alvos = [
    { email: rule.accountantEmail as string | null, papel: "Contador" },
    { email: rule.adminEmail as string | null, papel: "Administrativo" },
  ].filter((a) => a.email) as { email: string; papel: string }[]
  const unicos = alvos.filter((a, i) => alvos.findIndex((b) => b.email === a.email) === i)
  for (const a of unicos) {
    const ja = await prisma.fiscalSendRecord.findFirst({ where: { fiscalDocumentId: d.id, channel: "EMAIL", destination: a.email, status: "ENVIADO" } })
    if (ja) continue
    const base = { id: randomUUID(), clinicId: c.clinicId, tenantId: c.tenantId, fiscalDocumentId: d.id, channel: "EMAIL", recipientName: a.papel }
    const texto = [
      `Copia para ${a.papel.toLowerCase()}: ${nome}${d.documentNumber ? ` n. ${d.documentNumber}` : ""}${d.protocolNumber ? ` (protocolo ${d.protocolNumber})` : ""}.`,
      `Pagador: ${d.payerName}${d.payerDocument ? ` (CPF/CNPJ ${d.payerDocument})` : ""}.`,
      `Valor: R$ ${Number(d.amount).toFixed(2).replace(".", ",")}.`,
      d.issuedAt ? `Emissao: ${new Date(d.issuedAt).toLocaleDateString("pt-BR")}.` : "",
      d.documentUrl ? `Documento: ${d.documentUrl}` : "",
      d.issuerName ? `Emitente: ${d.issuerName}.` : "",
    ].filter(Boolean).join("\n")
    try {
      const sender = await senderFor(c, "EMAIL")
      let creds: any = sender ? decryptSecret<any>(sender.encryptedCredentials) || {} : null
      let remetente = sender?.address
      if (!creds && process.env.RESEND_API_KEY) { creds = { apiKey: process.env.RESEND_API_KEY }; remetente = `${d.issuerName || "CompletoDonto"} <contato@dentalpos.com.br>` }
      if (!creds) throw new Error("Canal EMAIL nao configurado em Canais de Envio.")
      const r = await dispatchRevah("EMAIL" as RevahChannel, a.email, texto, { ...creds, subject: `[Copia] ${nome} - ${d.payerName}` }, remetente)
      await prisma.fiscalSendRecord.create({ data: { ...base, destination: a.email, status: r.simulated ? "NAO_ENVIADO" : "ENVIADO", sentAt: new Date(), providerMessageId: r.providerMessageId || null, failureReason: r.simulated ? "Envio simulado: canal sem credenciais." : null } })
    } catch (erro) {
      await prisma.fiscalSendRecord.create({ data: { ...base, destination: a.email, status: "FALHOU", failureReason: erro instanceof Error ? erro.message : "Falha no envio." } })
    }
  }
}

export async function concludeDocument(c: Ctx, id: string) {
  const d = await prisma.fiscalDocument.findFirst({ where: { id, clinicId: c.clinicId } })
  if (!d) throw new Error("Documento nao encontrado.")
  if (!EMITIDOS.includes(d.status)) throw new Error("So e possivel concluir um documento emitido.")
  await prisma.fiscalDocument.update({ where: { id }, data: { status: "CONCLUIDO", updatedAt: new Date() } })
  await refreshAlerts(c, id)
  return { ok: true }
}

// Processar pendencias: importa pagamentos novos, libera programados vencidos,
// reenvia emitidos que nao foram entregues e recalcula todos os alertas.
export async function processPending(c: Ctx) {
  const sync = await syncFromFinance(c)
  const agora = new Date()
  const liberados = await prisma.fiscalDocument.updateMany({ where: { clinicId: c.clinicId, status: "PROGRAMADO", scheduledAt: { lte: agora } }, data: { status: "AGUARDANDO_EMISSAO", updatedAt: agora } })
  const emitidos = await prisma.fiscalDocument.findMany({ where: { clinicId: c.clinicId, status: "EMITIDO" }, select: { id: true }, take: 100 })
  let enviados = 0
  for (const e of emitidos) { const r = await sendDocument(c, e.id); if (r.some((x: any) => x.status === "ENVIADO")) enviados++ }
  const todos = await prisma.fiscalDocument.findMany({ where: { clinicId: c.clinicId, status: { not: "CANCELADO" } }, select: { id: true }, take: 500 })
  for (const t of todos) await refreshAlerts(c, t.id)
  const aguardando = await prisma.fiscalDocument.count({ where: { clinicId: c.clinicId, status: { in: PENDENTES } } })
  return { importados: sync.criados, liberados: liberados.count, enviados, aguardandoEmissao: aguardando }
}

// ===== Automação diária e aviso de fim de mês =====
const brtNow = (d = new Date()) => new Date(d.getTime() - 3 * 3600000)
const brtISO = (d = new Date()) => brtNow(d).toISOString().slice(0, 10)
const monthLabel = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`
const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// Pendências por competência (mês), separadas por tipo de documento. Base do painel "pendentes do mês" e do aviso por e-mail.
export async function monthPending(c: Ctx, months = 3) {
  const docs = await prisma.fiscalDocument.findMany({
    where: { clinicId: c.clinicId, status: { in: PENDENTES } },
    select: { competence: true, kind: true, amount: true, paymentDate: true },
    take: 5000,
  })
  const by = new Map<string, { competence: string; total: number; amount: number; byKind: Record<string, { count: number; amount: number }> }>()
  for (const d of docs) {
    const key = d.competence || "sem-competencia"
    const row = by.get(key) || { competence: key, total: 0, amount: 0, byKind: {} }
    row.total += 1
    row.amount += Number(d.amount)
    const k = (row.byKind[d.kind] = row.byKind[d.kind] || { count: 0, amount: 0 })
    k.count += 1
    k.amount += Number(d.amount)
    by.set(key, row)
  }
  const list = [...by.values()].sort((a, b) => b.competence.localeCompare(a.competence))
  const current = brtISO().slice(0, 7)
  return { currentMonth: current, months: list.slice(0, Math.max(1, months + 6)), totalPending: docs.length, totalAmount: docs.reduce((s, d) => s + Number(d.amount), 0) }
}

async function sendPlainEmail(c: Ctx, to: string, subject: string, text: string, fromName: string) {
  const sender = await senderFor(c, "EMAIL")
  let creds: any = sender ? decryptSecret<any>(sender.encryptedCredentials) || {} : null
  let remetente = sender?.address
  if (!creds && process.env.RESEND_API_KEY) { creds = { apiKey: process.env.RESEND_API_KEY }; remetente = `${fromName} <contato@dentalpos.com.br>` }
  if (!creds) throw new Error("Canal EMAIL nao configurado em Canais de Envio.")
  const r = await dispatchRevah("EMAIL" as RevahChannel, to, text, { ...creds, subject }, remetente)
  if (r.simulated) throw new Error("Envio simulado: canal de e-mail sem credenciais reais.")
}

// Recibo automático: documentos do tipo RECIBO recebem numeração sequencial da clínica e vão por e-mail ao paciente.
async function autoIssueReceipts(c: Ctx) {
  const abertos = await prisma.fiscalDocument.findMany({ where: { clinicId: c.clinicId, kind: "RECIBO", status: "AGUARDANDO_EMISSAO" }, orderBy: { paymentDate: "asc" }, take: 100 })
  let emitidos = 0
  for (const d of abertos) {
    const ano = (d.paymentDate || new Date()).getFullYear()
    const ultimos = await prisma.fiscalDocument.count({ where: { clinicId: c.clinicId, kind: "RECIBO", documentNumber: { startsWith: `R-${ano}-` } } })
    const numero = `R-${ano}-${String(ultimos + 1).padStart(5, "0")}`
    await prisma.fiscalDocument.update({ where: { id: d.id }, data: { status: "EMITIDO", issuedAt: new Date(), documentNumber: numero, failureReason: null, updatedAt: new Date() } })
    await sendDocument(c, d.id).catch(() => [])
    emitidos++
  }
  return emitidos
}

// Roda uma vez por dia (a partir das 7h de Brasília) para cada clínica: importa os pagamentos recebidos, libera os programados e, se ligado, emite os recibos.
export async function processFiscalDaily(now = new Date()) {
  const hoje = brtISO(now)
  if (brtNow(now).getUTCHours() < 7) return
  const rules = await prisma.fiscalRule.findMany({ select: { clinicId: true, tenantId: true, autoReceipt: true, lastAutoOn: true } })
  for (const r of rules) {
    if (r.lastAutoOn === hoje) continue
    const c: Ctx = { clinicId: r.clinicId, tenantId: r.tenantId, actorId: "SISTEMA" }
    try {
      await processPending(c)
      if (r.autoReceipt) await autoIssueReceipts(c)
      await prisma.fiscalRule.update({ where: { clinicId: r.clinicId }, data: { lastAutoOn: hoje } })
    } catch (e) { console.error("Rotina fiscal diaria:", e) }
  }
}

// Nos dois últimos dias do mês (a partir das 9h de Brasília), avisa por e-mail o que ainda falta emitir. Um aviso por dia, por clínica.
export async function processMonthEndNotice(now = new Date()) {
  const b = brtNow(now)
  if (b.getUTCHours() < 9) return
  const hoje = brtISO(now)
  const diasNoMes = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)).getUTCDate()
  if (b.getUTCDate() < diasNoMes - 1) return
  const mes = hoje.slice(0, 7)
  const rules = await prisma.fiscalRule.findMany()
  for (const r of rules) {
    if (r.lastNoticeOn === hoje) continue
    const c: Ctx = { clinicId: r.clinicId, tenantId: r.tenantId, actorId: "SISTEMA" }
    try {
      // Destinatários: lista própria + administrativo + contador; sem nenhum, os administradores da clínica.
      let to = [...String(r.noticeEmails || "").split(","), r.adminEmail || "", r.accountantEmail || ""].map((e) => e.trim().toLowerCase()).filter(Boolean)
      if (!to.length) {
        const admins = await prisma.user.findMany({ where: { clinicId: r.clinicId, role: "ADMIN", isActive: true }, select: { email: true }, take: 5 }).catch(() => [])
        to = admins.map((a) => a.email.toLowerCase())
      }
      to = [...new Set(to)]
      if (!to.length) continue
      await processPending(c)
      const p = await monthPending(c)
      if (!p.totalPending) { await prisma.fiscalRule.update({ where: { clinicId: r.clinicId }, data: { lastNoticeOn: hoje } }); continue }
      const clinic = await prisma.clinic.findUnique({ where: { id: r.clinicId }, select: { name: true } })
      const nome = clinic?.name || "CompletoDonto"
      const nomes: Record<string, string> = { NFSE: "notas fiscais (NFS-e)", RECEITA_SAUDE: "Receita Saúde", RECIBO: "recibos" }
      const linhas = p.months.map((m) => `• ${m.competence === "sem-competencia" ? "Sem competência" : monthLabel(m.competence)}: ${m.total} documento(s), ${brl(m.amount)} — ${Object.entries(m.byKind).map(([k, v]) => `${v.count} ${nomes[k] || k}`).join(", ")}`)
      const texto = [
        `Atenção: o mês de ${monthLabel(mes)} está terminando e ainda há notas e recibos de pacientes sem emitir em ${nome}.`,
        "",
        `Total pendente: ${p.totalPending} documento(s), ${brl(p.totalAmount)}.`,
        ...linhas,
        "",
        "Abra Fiscal e Contabilidade > Automação fiscal e emita (ou registre a emissão) antes da virada do mês.",
      ].join("\n")
      let enviados = 0
      for (const dest of to) { try { await sendPlainEmail(c, dest, `Falta emitir ${p.totalPending} nota(s)/recibo(s) — ${nome}`, texto, nome); enviados++ } catch (e) { console.error("Aviso fiscal de fim de mes:", e) } }
      if (enviados > 0) await prisma.fiscalRule.update({ where: { clinicId: r.clinicId }, data: { lastNoticeOn: hoje } })
    } catch (e) { console.error("Aviso fiscal de fim de mes:", e) }
  }
}


// ---------- sugestão PF (recibo) x PJ (nota) ----------
// Estimativa simples, para orientar a conversa com o contador (não substitui o contador).
// Taxas configuráveis por variável de ambiente: FISCAL_PJ_RATE (% sobre a receita, padrão 6) e tabela mensal do IRPF abaixo.
const IRPF_TABLE: Array<[number, number, number]> = [[2428.8, 0, 0], [2826.65, 0.075, 182.16], [3751.05, 0.15, 394.16], [4664.68, 0.225, 675.49], [Infinity, 0.275, 908.73]]
const irpfMonthly = (base: number) => {
  if (base <= 0) return 0
  const [, rate, ded] = IRPF_TABLE.find(([lim]) => base <= lim)!
  return Math.max(0, base * rate - ded)
}

export async function proofSuggestion(c: Ctx, amount = 0) {
  const desde = new Date(Date.now() - 365 * 86400000)
  const [inc, exp] = await Promise.all([
    prisma.financialEntry.aggregate({ where: { clinicId: c.clinicId, tenantId: c.tenantId, type: "INCOME", status: "PAID", paidAt: { gte: desde } }, _sum: { amount: true } }),
    prisma.financialEntry.aggregate({ where: { clinicId: c.clinicId, tenantId: c.tenantId, type: "EXPENSE", status: "PAID", paidAt: { gte: desde } }, _sum: { amount: true } }),
  ])
  const income12 = Number(inc._sum.amount || 0)
  const expense12 = Number(exp._sum.amount || 0)
  const monthlyIncome = income12 / 12
  const monthlyExpense = expense12 / 12
  const pjRate = Math.max(0, Number(process.env.FISCAL_PJ_RATE || 6)) / 100
  const pjTax = monthlyIncome * pjRate
  const pfTax = irpfMonthly(monthlyIncome - monthlyExpense)
  const pfBetter = pfTax < pjTax
  const round2 = (n: number) => Math.round(n * 100) / 100
  const forAmount = amount > 0 && monthlyIncome > 0
    ? { amount, pjTax: round2(amount * pjRate), pfTax: round2(amount * (pfTax / monthlyIncome)) }
    : null
  return {
    suggested: pfBetter ? "RECIBO" : "NOTA",
    payee: pfBetter ? "PF" : "PJ",
    monthlyIncome: round2(monthlyIncome), monthlyExpense: round2(monthlyExpense),
    estimatedMonthlyTaxPJ: round2(pjTax), estimatedMonthlyTaxPF: round2(pfTax),
    pjRatePercent: round2(pjRate * 100),
    forAmount,
    reason: monthlyIncome <= 0
      ? "Ainda não há receitas pagas suficientes para comparar. Sem despesas para abater, a nota fiscal (pessoa jurídica) costuma pagar menos imposto."
      : pfBetter
        ? `As despesas da clínica (média de R$ ${round2(monthlyExpense).toLocaleString("pt-BR")} por mês) abatem a base da pessoa física: imposto estimado de R$ ${round2(pfTax).toLocaleString("pt-BR")} contra R$ ${round2(pjTax).toLocaleString("pt-BR")} na nota fiscal. Sugestão: RECIBO (pessoa física).`
        : `Com as despesas atuais, a nota fiscal (pessoa jurídica) paga menos: R$ ${round2(pjTax).toLocaleString("pt-BR")} contra R$ ${round2(pfTax).toLocaleString("pt-BR")} na pessoa física. Sugestão: NOTA FISCAL.`,
    warning: "Estimativa para orientar a escolha. Confirme com o contador antes de decidir.",
  }
}

// ---------- relatório de comprovantes ----------
export async function proofReport(c: Ctx, q: { from?: string; to?: string; kind?: string; issuerType?: string; status?: string; patientId?: string; search?: string }) {
  const where: any = { clinicId: c.clinicId, tenantId: c.tenantId, status: { not: "CANCELADO" } }
  if (q.kind) where.kind = q.kind
  if (q.issuerType) where.issuerType = q.issuerType
  if (q.status) where.status = q.status
  if (q.patientId) where.patientId = q.patientId
  if (q.search) where.OR = [{ payerName: { contains: q.search, mode: "insensitive" } }, { documentNumber: { contains: q.search } }, { payerDocument: { contains: q.search.replace(/\D/g, "") || q.search } }]
  if (q.from || q.to) where.paymentDate = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) }
  const rows = await prisma.fiscalDocument.findMany({ where, orderBy: { paymentDate: "desc" }, take: 1000 })
  const groups = new Map<string, { kind: string; issuerType: string; count: number; amount: number; pending: number; issued: number }>()
  for (const r of rows) {
    const key = `${r.kind}|${r.issuerType}`
    const g = groups.get(key) || { kind: r.kind, issuerType: r.issuerType, count: 0, amount: 0, pending: 0, issued: 0 }
    g.count++; g.amount += Number(r.amount)
    if (PENDENTES.includes(r.status)) g.pending++
    if (EMITIDOS.includes(r.status)) g.issued++
    groups.set(key, g)
  }
  return { groups: [...groups.values()], rows: rows.map((r) => ({ ...r, amount: Number(r.amount) })) }
}
