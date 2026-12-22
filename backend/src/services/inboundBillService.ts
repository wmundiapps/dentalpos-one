import { randomBytes, randomUUID } from 'crypto'
import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '../lib/prisma'
import { writeAudit } from './auditService'
import { validEntity } from './entityService'

// Contas a pagar por e-mail (22/12/2026): a clínica encaminha boletos/faturas a um endereço dedicado; o sistema lê o anexo (ou o texto),
// separa fornecedor, valor, vencimento e linha digitável e deixa "a confirmar". Só vira lançamento depois que uma pessoa aprova.
export const INBOUND_KEY = 'INBOUND_BILLS'
const MODEL = process.env.BILLS_AI_MODEL || process.env.SALES_BOT_MODEL || 'claude-sonnet-5-5'

export type InboundSettings = { enabled: boolean; address: string; token: string }
export async function loadInbound(clinicId: string): Promise<InboundSettings> {
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: INBOUND_KEY } } }).catch(() => null)
  const m = (row?.metadata || {}) as Partial<InboundSettings>
  return { enabled: row ? row.enabled && m.enabled !== false : false, address: String(m.address || ''), token: String(m.token || '') }
}
export async function saveInbound(clinicId: string, tenantId: string, s: InboundSettings) {
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: INBOUND_KEY } },
    update: { enabled: s.enabled, metadata: s as never },
    create: { clinicId, tenantId, key: INBOUND_KEY, enabled: s.enabled, rolloutStage: 'GA', metadata: s as never },
  })
}
export const newToken = () => randomBytes(18).toString('hex')

export type Extracted = { isBill: boolean; payee: string; description: string; amount: number | null; dueDate: string | null; digitableLine: string | null; documentNumber: string | null; category: string }
const EMPTY: Extracted = { isBill: false, payee: '', description: '', amount: null, dueDate: null, digitableLine: null, documentNumber: null, category: 'Despesas Gerais' }
const CATEGORIES = ['Despesas Fixas', 'Despesas Tributárias', 'Despesas Operacionais', 'Despesas Marketing', 'Despesa com Pessoal', 'Serviços Contábeis', 'Despesas com Manutenção', 'Despesas com Compras', 'Despesas Gerais', 'Despesas Seguros']

const LINE_RE = /\b(\d{5}[.\s]?\d{5}[.\s]+\d{5}[.\s]?\d{6}[.\s]+\d{5}[.\s]?\d{6}[.\s]+\d[.\s]+\d{14}|\d{11}[-\s]?\d[\s.]*\d{11}[-\s]?\d[\s.]*\d{11}[-\s]?\d[\s.]*\d{11}[-\s]?\d)\b/
export const findLine = (text: string) => { const m = LINE_RE.exec(text); const d = m ? m[1].replace(/\D/g, '') : ''; return d.length === 47 || d.length === 48 ? d : null }

// Lê o e-mail com o modelo (anexo PDF/imagem + texto). Sem chave de IA, só acha a linha digitável no texto.
export async function extractBill(text: string, files: Array<{ name: string; type: string; base64: string }>): Promise<Extracted> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  const line = findLine(text)
  if (!apiKey) return { ...EMPTY, isBill: !!line, digitableLine: line }
  try {
    const client = new Anthropic({ apiKey })
    const content: any[] = []
    for (const f of files.slice(0, 2)) {
      if (f.type === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.base64 } })
      else if (/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) content.push({ type: 'image', source: { type: 'base64', media_type: f.type === 'image/jpg' ? 'image/jpeg' : f.type, data: f.base64 } })
    }
    content.push({ type: 'text', text: `Este e-mail foi encaminhado à caixa de contas a pagar de uma clínica odontológica. Diga se ele traz uma conta, boleto ou fatura a pagar e extraia os dados. Responda SOMENTE com um JSON: {"isBill":boolean,"payee":"quem recebe (fornecedor)","description":"descrição curta do que é","amount":número em reais ou null,"dueDate":"AAAA-MM-DD" ou null,"digitableLine":"só dígitos da linha digitável" ou null,"documentNumber":"número da nota/fatura" ou null,"category":uma de ${JSON.stringify(CATEGORIES)}}. Não invente: use null quando não achar. Texto do e-mail:\n\n${text.slice(0, 6000)}` })
    const r = await client.messages.create({ model: MODEL, max_tokens: 600, messages: [{ role: 'user', content }] })
    const out = r.content.filter((b) => b.type === 'text').map((b) => (b.type === 'text' ? b.text : '')).join('')
    const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1))
    const dl = String(json.digitableLine || '').replace(/\D/g, '')
    const amount = Number(json.amount)
    return {
      isBill: !!json.isBill, payee: String(json.payee || '').slice(0, 160), description: String(json.description || '').slice(0, 200),
      amount: Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null,
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(json.dueDate || '')) ? String(json.dueDate) : null,
      digitableLine: dl.length === 47 || dl.length === 48 ? dl : line, documentNumber: json.documentNumber ? String(json.documentNumber).slice(0, 60) : null,
      category: CATEGORIES.includes(json.category) ? json.category : 'Despesas Gerais',
    }
  } catch (e) {
    console.error('Leitura de conta por e-mail:', e instanceof Error ? e.message : e)
    return { ...EMPTY, isBill: !!line, digitableLine: line }
  }
}

// Aceita o formato genérico (to, from, subject, text, html, attachments[{filename, contentType, content}]) em qualquer nível.
function pick(p: any) { const d = p?.data && typeof p.data === 'object' ? { ...p, ...p.data } : p || {}; return d }
const addr = (v: any): string => { const s = Array.isArray(v) ? v[0] : v; const t = typeof s === 'object' && s ? (s.email || s.address || '') : String(s || ''); const m = /<([^>]+)>/.exec(t); return (m ? m[1] : t).trim().toLowerCase() }
const stripHtml = (h: string) => h.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')

export async function receiveInboundBill(token: string, payload: unknown) {
  if (!token) return { ok: false, status: 401, reason: 'SEM_TOKEN' }
  const flags = await prisma.tenantFeatureFlag.findMany({ where: { key: INBOUND_KEY, enabled: true }, select: { clinicId: true, tenantId: true, metadata: true } })
  const hit = flags.find((f) => String((f.metadata as any)?.token || '') === token)
  if (!hit) return { ok: false, status: 401, reason: 'TOKEN_INVALIDO' }
  const d = pick(payload)
  const text = String(d.text || d.plain || (d.html ? stripHtml(String(d.html)) : '') || '')
  const files: Array<{ name: string; type: string; base64: string }> = []
  for (const a of Array.isArray(d.attachments) ? d.attachments : []) {
    const b64 = String(a?.content || a?.contentBase64 || a?.data || '')
    if (b64 && b64.length < 9_000_000) files.push({ name: String(a.filename || a.name || 'anexo').slice(0, 120), type: String(a.contentType || a.content_type || a.type || '').toLowerCase(), base64: b64 })
  }
  const messageId = String(d.messageId || d.message_id || d.id || '').slice(0, 200) || null
  if (messageId && (await prisma.inboundBill.findFirst({ where: { clinicId: hit.clinicId, messageId }, select: { id: true } }))) return { ok: true, status: 200, reason: 'REPETIDO' }
  const ex = await extractBill(`${d.subject || ''}\n${text}`, files)
  if (ex.digitableLine) {
    const dup = await prisma.financialEntry.findFirst({ where: { clinicId: hit.clinicId, digitableLine: ex.digitableLine, status: { not: 'CANCELLED' } }, select: { id: true } })
      || await prisma.inboundBill.findFirst({ where: { clinicId: hit.clinicId, status: { not: 'DISCARDED' }, extracted: { path: ['digitableLine'], equals: ex.digitableLine } }, select: { id: true } })
    if (dup) return { ok: true, status: 200, reason: 'JA_LANCADA' }
  }
  const row = await prisma.inboundBill.create({ data: { id: randomUUID(), clinicId: hit.clinicId, tenantId: hit.tenantId, messageId, fromEmail: addr(d.from) || null, subject: String(d.subject || '').slice(0, 200) || null, attachmentName: files[0]?.name || null, extracted: ex as never, note: ex.isBill ? null : 'O sistema não identificou uma conta neste e-mail.' } })
  return { ok: true, status: 200, reason: 'RECEBIDA', id: row.id }
}

export async function approveInboundBill(clinicId: string, tenantId: string, userId: string, id: string, o: Partial<Extracted> & { issuerEntity?: string }) {
  const b = await prisma.inboundBill.findFirst({ where: { id, clinicId } })
  if (!b || b.status !== 'PENDING') throw Object.assign(new Error('Conta não encontrada ou já decidida.'), { status: 404 })
  const x = { ...(b.extracted as unknown as Extracted), ...o }
  const amount = Number(x.amount)
  if (!x.payee?.trim() || !(amount > 0) || !x.dueDate) throw Object.assign(new Error('Preencha fornecedor, valor e vencimento.'), { status: 400 })
  const entry = await prisma.financialEntry.create({ data: {
    clinicId, tenantId, type: 'EXPENSE', description: (x.description || `Conta de ${x.payee}`).slice(0, 200), category: x.category || 'Despesas Gerais', personName: x.payee.trim().slice(0, 160),
    amount, dueDate: new Date(`${x.dueDate}T12:00:00Z`), status: 'PENDING', origin: 'EMAIL', originId: b.id, digitableLine: x.digitableLine || null, documentNumber: x.documentNumber || null,
    costCenter: 'Clínica', issuerEntity: validEntity(clinicId, o.issuerEntity), netAmount: amount, notes: `Recebida por e-mail${b.fromEmail ? ` de ${b.fromEmail}` : ''}${b.subject ? ` (${b.subject})` : ''}`,
  } })
  await prisma.inboundBill.update({ where: { id: b.id }, data: { status: 'APPROVED', financialEntryId: entry.id, decidedAt: new Date(), decidedById: userId, extracted: x as never } })
  await writeAudit({ clinicId, tenantId, actorId: userId, module: 'finance', action: 'inbound_bill_approve', entityType: 'FinancialEntry', entityId: entry.id, afterData: { amount, payee: x.payee } })
  return entry
}
