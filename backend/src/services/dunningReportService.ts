import { prisma } from '../lib/prisma'
import { brtDay, DUNNING_DAYS, loadDunningSettings } from './dunningService'
import { IMPORTED_ORIGINS } from './importedHold'
import { sendClinicEmail } from './platformMail'

// Relatório ao financeiro: em que fase da régua cada paciente está, o que deve, há quantos dias e o histórico dos avisos.
// Serve para a equipe decidir, caso a caso, se encaminha para análise de protesto. NADA é enviado a cartório pelo sistema.
const DAY = 86400000
const PROTEST_FROM_DAYS = 31
const brl = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const daysBetween = (fromISO: string, toISO: string) => Math.round((new Date(`${toISO}T12:00:00Z`).getTime() - new Date(`${fromISO}T12:00:00Z`).getTime()) / DAY)
const CH: Record<string, string> = { WHATSAPP: 'WhatsApp', SMS: 'SMS', EMAIL: 'e-mail' }
const ST: Record<string, string> = { SENT: 'enviado', PENDING: 'aguardando envio', FAILED: 'falhou', CANCELLED: 'cancelado' }

function phase(days: number) {
  if (days > 60) return `Acima de 60 dias (fora da régua automática)`
  if (days >= 31) return `Aviso jurídico (31 a 60 dias)`
  const last = [...DUNNING_DAYS].filter((d) => d <= days).pop()
  return last ? `Aviso do dia ${last} (atraso de ${days} dias)` : `Vencido há ${days} dia(s)`
}

export type ReportRow = { patientId: string; name: string; phone: string; email: string; days: number; phase: string; total: number; count: number; oldestISO: string; regua: string; imported: boolean; notices: string[]; protestCandidate: boolean }

export async function buildDunningReport(clinicId: string, tenantId: string, now = new Date()) {
  const today = brtDay(now)
  const entries = await prisma.financialEntry.findMany({
    where: { clinicId, tenantId, type: 'INCOME', status: { notIn: ['PAID', 'CANCELLED'] }, patientId: { not: null }, dueDate: { lt: now } },
    select: { id: true, patientId: true, amount: true, dueDate: true, origin: true },
    take: 5000,
  })
  const byPatient = new Map<string, typeof entries>()
  for (const e of entries) byPatient.set(e.patientId as string, [...(byPatient.get(e.patientId as string) || []), e])
  const ids = [...byPatient.keys()]
  if (!ids.length) return { rows: [] as ReportRow[], totalAmount: 0 }
  const [patients, gates, notices] = await Promise.all([
    prisma.patient.findMany({ where: { id: { in: ids }, clinicId }, select: { id: true, fullName: true, phone: true, email: true } }),
    prisma.patientDunning.findMany({ where: { clinicId, patientId: { in: ids } } }),
    prisma.dunningNotice.findMany({ where: { clinicId, patientId: { in: ids } }, orderBy: { createdAt: 'desc' }, select: { patientId: true, stage: true, channel: true, status: true, sentAt: true, createdAt: true }, take: 4000 }),
  ])
  const pmap = new Map(patients.map((p) => [p.id, p]))
  const gmap = new Map(gates.map((g) => [g.patientId, g]))
  const nmap = new Map<string, typeof notices>()
  for (const n of notices) if (n.patientId) nmap.set(n.patientId, [...(nmap.get(n.patientId) || []), n])
  const rows: ReportRow[] = []
  for (const [pid, list] of byPatient) {
    const p = pmap.get(pid)
    if (!p) continue
    const oldestISO = list.map((e) => e.dueDate.toISOString().slice(0, 10)).sort()[0]
    const days = daysBetween(oldestISO, today)
    const g = gmap.get(pid)
    const regua = !g || g.status === 'OFF' ? 'desativada' : g.status === 'PAUSED' ? `pausada${g.pausedUntil ? ` até ${dmy(g.pausedUntil.toISOString().slice(0, 10))}` : ''}` : 'ativa'
    const mine = (nmap.get(pid) || []).slice(0, 6).map((n) => `${dmy((n.sentAt || n.createdAt).toISOString().slice(0, 10))} · ${n.stage === 'LEGAL' ? 'aviso jurídico' : `dia ${n.stage.slice(1)}`} · ${CH[n.channel] || n.channel} · ${ST[n.status] || n.status}`)
    rows.push({ patientId: pid, name: p.fullName, phone: p.phone || '', email: p.email || '', days, phase: phase(days), total: list.reduce((s, e) => s + Number(e.amount), 0), count: list.length, oldestISO, regua, imported: list.some((e) => IMPORTED_ORIGINS.includes(e.origin)), notices: mine, protestCandidate: days >= PROTEST_FROM_DAYS })
  }
  rows.sort((a, b) => b.days - a.days)
  return { rows, totalAmount: rows.reduce((s, r) => s + r.total, 0) }
}

export function reportText(clinicName: string, rows: ReportRow[], totalAmount: number) {
  const cand = rows.filter((r) => r.protestCandidate)
  const other = rows.filter((r) => !r.protestCandidate)
  const block = (r: ReportRow) => [
    `• ${r.name} — ${brl(r.total)} em aberto (${r.count} parcela${r.count > 1 ? 's' : ''}), mais antiga venceu em ${dmy(r.oldestISO)}`,
    `  Fase: ${r.phase} | Régua: ${r.regua}${r.imported ? ' | inclui parcelas migradas do Clinicorp (confira a baixa)' : ''}`,
    `  Contato: ${[r.phone, r.email].filter(Boolean).join(' · ') || 'sem telefone/e-mail'}`,
    `  Avisos: ${r.notices.length ? r.notices.join(' || ') : 'nenhum aviso enviado'}`,
  ].join('\n')
  const cut = (arr: ReportRow[], max: number) => arr.slice(0, max).map(block).join('\n\n') + (arr.length > max ? `\n\n… e mais ${arr.length - max} paciente(s) (veja a lista completa no sistema).` : '')
  return [
    `Acompanhamento da régua de cobrança — ${clinicName}`,
    `Gerado em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.`,
    '',
    `Pacientes com valor vencido: ${rows.length} • Total vencido: ${brl(totalAmount)}`,
    `Para análise de protesto (31 dias ou mais de atraso): ${cand.length}`,
    '',
    'IMPORTANTE: o sistema NUNCA encaminha nada a cartório. A decisão de protestar é sempre da equipe financeira, caso a caso.',
    '',
    `=== PARA ANÁLISE (31 dias ou mais de atraso) — ${cand.length} ===`,
    cand.length ? cut(cand, 120) : 'Nenhum paciente nesta faixa.',
    '',
    `=== EM ACOMPANHAMENTO (menos de 31 dias) — ${other.length} ===`,
    other.length ? cut(other, 60) : 'Nenhum paciente nesta faixa.',
  ].join('\n')
}

export async function recipientsFor(clinicId: string, tenantId: string): Promise<string[]> {
  const settings = await loadDunningSettings(clinicId)
  let to = settings.financeEmails.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean)
  if (!to.length) {
    const rule = await prisma.fiscalRule.findUnique({ where: { clinicId } })
    to = [rule?.adminEmail || '', rule?.accountantEmail || ''].map((e) => e.trim().toLowerCase()).filter(Boolean)
  }
  if (!to.length) {
    const admins = await prisma.user.findMany({ where: { clinicId, role: 'ADMIN', isActive: true }, select: { email: true }, take: 5 })
    to = admins.map((a) => a.email.toLowerCase())
  }
  return [...new Set(to)]
}

export async function sendDunningReport(clinicId: string, tenantId: string) {
  const to = await recipientsFor(clinicId, tenantId)
  if (!to.length) throw new Error('Cadastre o e-mail do financeiro na régua de cobrança antes de enviar o relatório.')
  const { rows, totalAmount } = await buildDunningReport(clinicId, tenantId)
  if (!rows.length) throw new Error('Nenhum paciente com valor vencido no momento.')
  const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { name: true } })
  const text = reportText(clinic?.name || 'CompletoDonto', rows, totalAmount)
  const sent: string[] = []
  const failed: string[] = []
  for (const dest of to) { try { await sendClinicEmail(clinicId, tenantId, dest, `Régua de cobrança: ${rows.length} paciente(s) com valor vencido`, text, clinic?.name || 'CompletoDonto'); sent.push(dest) } catch (e) { failed.push(`${dest}: ${e instanceof Error ? e.message : 'falha'}`) } }
  if (!sent.length) throw new Error(`Não foi possível enviar o e-mail. ${failed[0] || ''}`)
  return { sentTo: sent, failed, patients: rows.length, protestCandidates: rows.filter((r) => r.protestCandidate).length, totalAmount }
}
