import crypto from 'crypto'
import { prisma } from '../lib/prisma'
import { decryptSecret } from './secretVault'

// Disparador de e-mail para pacientes. Regras de segurança embutidas:
// - todo e-mail leva link de descadastro (e cabeçalho List-Unsubscribe); quem sai nunca mais recebe, em nenhuma campanha da clínica;
// - envio em lotes por rodada do cron (ritmo controlado) para proteger a reputação do remetente;
// - um destinatário por e-mail (família que divide o mesmo e-mail recebe uma vez) e chave de idempotência por destinatário (sem envio duplicado).

type Ctx = { clinicId: string; tenantId: string; actorId: string }
const bad = (message: string, status = 400) => Object.assign(new Error(message), { status })
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const norm = (e: string) => e.trim().toLowerCase()
export const FROM_ADDRESS = () => String(process.env.MARKETING_FROM_EMAIL || 'contato@dentalpos.com.br').trim()
const publicApi = () => String(process.env.PUBLIC_API_URL || 'https://api.dentalpos.com.br').replace(/\/$/, '')

export type Audience = { scope: 'ALL' | 'RECENT' | 'INACTIVE' | 'BIRTHDAY_MONTH'; months?: number }

// ---- descadastro ----
const secret = () => `${process.env.JWT_SECRET || ''}:email-optout`
const sign = (clinicId: string, email: string) => crypto.createHmac('sha256', secret()).update(`${clinicId}|${norm(email)}`).digest('base64url')
export function unsubscribeUrl(clinicId: string, email: string) {
  return `${publicApi()}/api/public/email/unsubscribe?c=${encodeURIComponent(clinicId)}&e=${Buffer.from(norm(email)).toString('base64url')}&s=${sign(clinicId, email)}`
}
export function verifyUnsubscribe(c: string, e: string, s: string): string | null {
  let email = ''
  try { email = Buffer.from(String(e), 'base64url').toString('utf8') } catch { return null }
  if (!EMAIL_RE.test(email)) return null
  const want = sign(String(c), email), got = String(s || '')
  if (want.length !== got.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got))) return null
  return norm(email)
}
export async function optOut(clinicId: string, email: string, source = 'LINK') {
  await prisma.emailOptOut.upsert({ where: { clinicId_email: { clinicId, email: norm(email) } }, create: { clinicId, email: norm(email), source }, update: {} })
}

// ---- ajustes (cópia para o gestor e links das redes) ----
export type Links = { instagram?: string; facebook?: string; google?: string; tiktok?: string; whatsapp?: string; site?: string }
const LINK_KEYS = ['instagram', 'facebook', 'google', 'tiktok', 'whatsapp', 'site'] as const
const cleanUrl = (v: unknown) => { const t = String(v ?? '').trim(); if (!t) return ''; const u = /^https?:\/\//i.test(t) ? t : `https://${t}`; try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.toString().slice(0, 300) : '' } catch { return '' } }
export async function getSettings(c: { clinicId: string }) {
  const r = await prisma.emailMarketingSettings.findUnique({ where: { clinicId: c.clinicId } })
  return { copyTo: r?.copyTo || [], links: (r?.links || {}) as Links }
}
export async function saveSettings(c: Ctx, b: any) {
  const copyTo = [...new Set<string>((Array.isArray(b?.copyTo) ? b.copyTo : []).map((e: unknown) => norm(String(e))).filter((e: string) => EMAIL_RE.test(e)))].slice(0, 5)
  const links: Links = {}
  for (const k of LINK_KEYS) { const u = cleanUrl(b?.links?.[k]); if (u) links[k] = u }
  await prisma.emailMarketingSettings.upsert({ where: { clinicId: c.clinicId }, create: { clinicId: c.clinicId, tenantId: c.tenantId, copyTo, links }, update: { copyTo, links } })
  return { copyTo, links }
}

// ---- público ----
export async function buildAudience(c: Ctx, a: Audience) {
  const patients = await prisma.patient.findMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId, isActive: true, email: { not: null } }, select: { id: true, fullName: true, email: true, birthDate: true } })
  const opted = new Set((await prisma.emailOptOut.findMany({ where: { clinicId: c.clinicId }, select: { email: true } })).map((o) => norm(o.email)))
  const months = Math.min(60, Math.max(1, Math.round(Number(a.months) || 12)))
  let lastVisit = new Map<string, Date>()
  if (a.scope === 'RECENT' || a.scope === 'INACTIVE') {
    const rows = await prisma.appointment.groupBy({ by: ['patientId'], where: { clinicId: c.clinicId, status: { notIn: ['CANCELLED'] } }, _max: { scheduledAt: true } })
    lastVisit = new Map(rows.filter((r) => r._max.scheduledAt).map((r) => [r.patientId, r._max.scheduledAt as Date]))
  }
  const since = new Date(); since.setMonth(since.getMonth() - months)
  const month = new Date(Date.now() - 3 * 3600000).getUTCMonth()
  const seen = new Set<string>()
  const out: Array<{ patientId: string; email: string; name: string }> = []
  let invalid = 0, optedOut = 0
  for (const p of patients) {
    const email = norm(p.email || '')
    if (!EMAIL_RE.test(email)) { invalid++; continue }
    if (opted.has(email)) { optedOut++; continue }
    const lv = lastVisit.get(p.id)
    if (a.scope === 'RECENT' && !(lv && lv >= since)) continue
    if (a.scope === 'INACTIVE' && lv && lv >= since) continue
    if (a.scope === 'BIRTHDAY_MONTH' && !(p.birthDate && new Date(p.birthDate).getUTCMonth() === month)) continue
    if (seen.has(email)) continue
    seen.add(email)
    out.push({ patientId: p.id, email, name: p.fullName })
  }
  return { recipients: out, invalid, optedOut }
}
export async function previewAudience(c: Ctx, a: Audience) {
  const r = await buildAudience(c, a)
  return { count: r.recipients.length, invalid: r.invalid, optedOut: r.optedOut, sample: r.recipients.slice(0, 5).map((x) => ({ name: x.name, email: x.email.replace(/^(.).*(@.*)$/, '$1***$2') })) }
}

// ---- conteúdo ----
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string))
const firstName = (n: string) => (n.trim().split(/\s+/)[0] || '').replace(/^./, (ch) => ch.toUpperCase())
const fill = (t: string, v: { nome: string; clinica: string }) => t.replace(/\{nome\}/gi, v.nome).replace(/\{clinica\}/gi, v.clinica)

export function renderEmail(body: string, v: { nome: string; clinica: string }, unsubUrl: string, links: Links = {}) {
  const paragraphs = esc(fill(body, v)).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.6">${p.replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1565C0">$1</a>')}</p>`).join('')
  const social = ([['instagram', 'Instagram'], ['facebook', 'Facebook'], ['google', 'Avalie-nos no Google'], ['tiktok', 'TikTok'], ['site', 'Site']] as const).filter(([k]) => links[k]).map(([k, l]) => `<a href="${esc(links[k] as string)}" style="color:#1565C0;text-decoration:none;font-weight:700">${l}</a>`)
  const wa = links.whatsapp ? `<a href="${esc(links.whatsapp)}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;font-weight:700;border-radius:8px;padding:10px 18px;margin:4px 0 14px">Agendar pelo WhatsApp</a>` : ''
  const socialBlock = (wa || social.length) ? `<div style="border-top:1px solid #e5e9ee;margin-top:18px;padding-top:16px;text-align:center">${wa ? `<div>${wa}</div>` : ''}${social.length ? `<div style="font-size:13px">Acompanhe a ${esc(v.clinica)}: ${social.join(' &nbsp;•&nbsp; ')}</div>` : ''}</div>` : ''
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#222"><div style="max-width:600px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:12px;padding:28px"><div style="font-weight:800;font-size:18px;color:#1565C0;margin-bottom:18px">${esc(v.clinica)}</div>${paragraphs}${socialBlock}</div><p style="font-size:12px;color:#777;text-align:center;margin:16px 0 0">Você recebe este e-mail porque é paciente de ${esc(v.clinica)}.<br>Não quer mais receber? <a href="${unsubUrl}" style="color:#777">Cancelar o recebimento</a>.</p></div></body></html>`
  const textLinks = [links.whatsapp ? `WhatsApp: ${links.whatsapp}` : '', links.instagram ? `Instagram: ${links.instagram}` : '', links.facebook ? `Facebook: ${links.facebook}` : '', links.google ? `Google: ${links.google}` : ''].filter(Boolean).join('\n')
  const text = `${fill(body, v)}${textLinks ? `\n\n${textLinks}` : ''}\n\n--\nVocê recebe este e-mail porque é paciente de ${v.clinica}. Para não receber mais: ${unsubUrl}`
  return { html, text }
}

async function mailer(c: { clinicId: string; tenantId: string }) {
  let apiKey = process.env.RESEND_API_KEY || ''
  if (!apiKey) {
    const sender = await prisma.revahSender.findFirst({ where: { clinicId: c.clinicId, tenantId: c.tenantId, channel: 'EMAIL', isActive: true, isDefault: true } })
    try { const creds = sender ? decryptSecret<Record<string, unknown>>(sender.encryptedCredentials) : null; if (creds && creds.simulated !== true) apiKey = String(creds.apiKey || '') } catch { /* sem chave */ }
  }
  if (!apiKey) throw bad('O envio de e-mail (Resend) não está configurado.', 409)
  const clinic = await prisma.clinic.findUnique({ where: { id: c.clinicId }, select: { name: true, displayName: true, email: true } })
  const st = await getSettings({ clinicId: c.clinicId })
  return { apiKey, clinicName: clinic?.name || clinic?.displayName || 'Clínica', replyTo: clinic?.email || undefined, links: st.links }
}

async function sendOne(m: { apiKey: string; clinicName: string; replyTo?: string; links?: Links }, p: { clinicId: string; to: string; name: string; subject: string; body: string; idem: string }) {
  const url = unsubscribeUrl(p.clinicId, p.to)
  const { html, text } = renderEmail(p.body, { nome: firstName(p.name) || 'Paciente', clinica: m.clinicName }, url, m.links || {})
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${m.apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': p.idem },
    body: JSON.stringify({ from: `${m.clinicName} <${FROM_ADDRESS()}>`, to: [p.to], subject: fill(p.subject, { nome: firstName(p.name) || 'Paciente', clinica: m.clinicName }), html, text, ...(m.replyTo ? { reply_to: m.replyTo } : {}), headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
  })
  const d: any = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(String(d?.message || d?.error || `Resend HTTP ${r.status}`).slice(0, 200))
  return String(d?.id || '')
}

// ---- campanhas ----
const clean = (b: any) => {
  const name = String(b?.name || '').trim().slice(0, 120), subject = String(b?.subject || '').trim().slice(0, 200), body = String(b?.body || '').trim().slice(0, 20000)
  if (name.length < 3) throw bad('Dê um nome para a campanha.')
  if (subject.length < 3) throw bad('Informe o assunto do e-mail.')
  if (body.length < 10) throw bad('Escreva a mensagem do e-mail.')
  const scope = ['ALL', 'RECENT', 'INACTIVE', 'BIRTHDAY_MONTH'].includes(b?.audience?.scope) ? b.audience.scope : 'ALL'
  const audience: Audience = { scope, months: Math.min(60, Math.max(1, Math.round(Number(b?.audience?.months) || 12))) }
  const batchSize = Math.min(500, Math.max(10, Math.round(Number(b?.batchSize) || 50)))
  return { name, subject, body, audience, batchSize }
}
const own = async (c: Ctx, id: string) => { const r = await prisma.emailCampaign.findFirst({ where: { id, clinicId: c.clinicId, tenantId: c.tenantId } }); if (!r) throw bad('Campanha não encontrada.', 404); return r }

export const listCampaigns = (c: Ctx) => prisma.emailCampaign.findMany({ where: { clinicId: c.clinicId, tenantId: c.tenantId }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, name: true, subject: true, status: true, scheduledFor: true, total: true, sent: true, failed: true, skipped: true, batchSize: true, audience: true, startedAt: true, finishedAt: true, createdAt: true } })
export async function createCampaign(c: Ctx, b: any) { const d = clean(b); return prisma.emailCampaign.create({ data: { clinicId: c.clinicId, tenantId: c.tenantId, ...d, createdById: c.actorId } }) }
export async function updateCampaign(c: Ctx, id: string, b: any) { const r = await own(c, id); if (r.status !== 'DRAFT') throw bad('Só é possível editar campanhas em rascunho.', 409); return prisma.emailCampaign.update({ where: { id }, data: clean(b) }) }
export async function getCampaign(c: Ctx, id: string) {
  const r = await own(c, id)
  const failures = await prisma.emailCampaignRecipient.findMany({ where: { campaignId: id, status: 'FAILED' }, take: 20, select: { name: true, email: true, error: true } })
  const pending = await prisma.emailCampaignRecipient.count({ where: { campaignId: id, status: 'PENDING' } })
  return { ...r, pending, failures: failures.map((f) => ({ name: f.name, error: f.error })) }
}
export async function deleteCampaign(c: Ctx, id: string) { const r = await own(c, id); if (r.status !== 'DRAFT') throw bad('Só é possível excluir rascunhos.', 409); await prisma.emailCampaign.delete({ where: { id } }); return { ok: true } }

export async function sendTest(c: Ctx, id: string, to: string) {
  const r = await own(c, id)
  const email = norm(String(to || ''))
  if (!EMAIL_RE.test(email)) throw bad('Informe um e-mail válido para o teste.')
  const m = await mailer(c)
  await sendOne(m, { clinicId: c.clinicId, to: email, name: 'Paciente Exemplo', subject: `[TESTE] ${r.subject}`, body: r.body, idem: `test-${id}-${email}-${Date.now()}` })
  return { ok: true }
}

// Monta a fila (público + cópias para o gestor) e põe a campanha em envio. Serve para o botão "Iniciar" e para o agendamento.
async function activate(c: Ctx, id: string, firstBatch: number) {
  const r = await own(c, id)
  if (!['DRAFT', 'SCHEDULED'].includes(r.status)) throw bad('Esta campanha já foi iniciada.', 409)
  await mailer(c) // falha cedo se o envio não estiver configurado
  const { recipients } = await buildAudience(c, r.audience as unknown as Audience)
  if (!recipients.length) throw bad('Nenhum paciente com e-mail válido neste público.', 422)
  const have = new Set(recipients.map((x) => x.email))
  const copies = (await getSettings(c)).copyTo.filter((e) => !have.has(e))
  await prisma.emailCampaignRecipient.createMany({ data: [
    ...recipients.map((x) => ({ campaignId: id, clinicId: c.clinicId, patientId: x.patientId, email: x.email, name: x.name })),
    ...copies.map((e) => ({ campaignId: id, clinicId: c.clinicId, patientId: null, email: e, name: 'Gestor (cópia)' })),
  ], skipDuplicates: true })
  await prisma.emailCampaign.update({ where: { id }, data: { status: 'SENDING', total: recipients.length + copies.length, startedAt: new Date() } })
  if (firstBatch > 0) await processCampaign(id, Math.min(firstBatch, r.batchSize)).catch((e) => console.error('Primeiro lote do disparador:', e))
}
export async function startCampaign(c: Ctx, id: string) { await activate(c, id, 20); return getCampaign(c, id) }

export async function scheduleCampaign(c: Ctx, id: string, at: string) {
  const r = await own(c, id)
  if (!['DRAFT', 'SCHEDULED'].includes(r.status)) throw bad('Só dá para agendar rascunhos.', 409)
  const when = new Date(String(at || ''))
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60000) throw bad('Escolha uma data e hora futuras.')
  await prisma.emailCampaign.update({ where: { id }, data: { status: 'SCHEDULED', scheduledFor: when } })
  return getCampaign(c, id)
}
export async function unscheduleCampaign(c: Ctx, id: string) {
  const r = await own(c, id)
  if (r.status !== 'SCHEDULED') throw bad('A campanha não está agendada.', 409)
  await prisma.emailCampaign.update({ where: { id }, data: { status: 'DRAFT', scheduledFor: null } })
  return getCampaign(c, id)
}

export async function setStatus(c: Ctx, id: string, to: 'PAUSED' | 'SENDING' | 'CANCELLED') {
  const r = await own(c, id)
  if (to === 'PAUSED' && r.status !== 'SENDING') throw bad('A campanha não está em envio.', 409)
  if (to === 'SENDING' && r.status !== 'PAUSED') throw bad('A campanha não está pausada.', 409)
  if (to === 'CANCELLED' && !['SENDING', 'PAUSED', 'SCHEDULED'].includes(r.status)) throw bad('A campanha não pode ser cancelada agora.', 409)
  await prisma.emailCampaign.update({ where: { id }, data: { status: to, ...(to === 'CANCELLED' ? { finishedAt: new Date() } : {}) } })
  return getCampaign(c, id)
}

// Envia um lote da campanha. Reconfere o descadastro na hora de enviar (quem saiu depois de a campanha começar não recebe).
export async function processCampaign(id: string, limit: number) {
  const camp = await prisma.emailCampaign.findUnique({ where: { id } })
  if (!camp || camp.status !== 'SENDING') return { sent: 0 }
  const m = await mailer({ clinicId: camp.clinicId, tenantId: camp.tenantId })
  const batch = await prisma.emailCampaignRecipient.findMany({ where: { campaignId: id, status: 'PENDING' }, take: limit, orderBy: { email: 'asc' } })
  const opted = new Set((await prisma.emailOptOut.findMany({ where: { clinicId: camp.clinicId, email: { in: batch.map((b) => b.email) } }, select: { email: true } })).map((o) => o.email))
  let sent = 0, failed = 0, skipped = 0
  for (const rcp of batch) {
    if (opted.has(rcp.email)) { await prisma.emailCampaignRecipient.update({ where: { id: rcp.id }, data: { status: 'SKIPPED', error: 'Pediu para não receber' } }); skipped++; continue }
    try {
      const providerId = await sendOne(m, { clinicId: camp.clinicId, to: rcp.email, name: rcp.name, subject: camp.subject, body: camp.body, idem: `camp-${id}-${rcp.id}` })
      await prisma.emailCampaignRecipient.update({ where: { id: rcp.id }, data: { status: 'SENT', sentAt: new Date(), providerId } }); sent++
    } catch (e) {
      await prisma.emailCampaignRecipient.update({ where: { id: rcp.id }, data: { status: 'FAILED', error: e instanceof Error ? e.message.slice(0, 200) : 'Falha' } }); failed++
    }
    await new Promise((r) => setTimeout(r, 350))
  }
  const pending = await prisma.emailCampaignRecipient.count({ where: { campaignId: id, status: 'PENDING' } })
  await prisma.emailCampaign.update({ where: { id }, data: { sent: { increment: sent }, failed: { increment: failed }, skipped: { increment: skipped }, ...(pending === 0 ? { status: 'DONE', finishedAt: new Date() } : {}) } })
  return { sent, failed, skipped, pending }
}

// Rodada do cron (de hora em hora): cada campanha em envio manda o seu lote.
export async function processEmailCampaigns() {
  const due = await prisma.emailCampaign.findMany({ where: { status: 'SCHEDULED', scheduledFor: { lte: new Date() } }, select: { id: true, clinicId: true, tenantId: true, createdById: true } })
  for (const d of due) {
    try { await activate({ clinicId: d.clinicId, tenantId: d.tenantId, actorId: d.createdById || 'system' }, d.id, 0) }
    catch (e) { console.error('Campanha agendada não iniciou:', d.id, e instanceof Error ? e.message : e); await prisma.emailCampaign.update({ where: { id: d.id }, data: { status: 'CANCELLED', finishedAt: new Date() } }).catch(() => undefined) }
  }
  const running = await prisma.emailCampaign.findMany({ where: { status: 'SENDING' }, select: { id: true, batchSize: true } })
  for (const c of running) await processCampaign(c.id, c.batchSize).catch((e) => console.error('Disparador de e-mail:', e))
}

// ---- lista de descadastros ----
export const listOptOuts = (c: Ctx) => prisma.emailOptOut.findMany({ where: { clinicId: c.clinicId }, orderBy: { createdAt: 'desc' }, take: 500 })
export async function addOptOut(c: Ctx, email: string) { const e = norm(String(email || '')); if (!EMAIL_RE.test(e)) throw bad('E-mail inválido.'); await optOut(c.clinicId, e, 'MANUAL'); return { ok: true } }
export async function removeOptOut(c: Ctx, id: string) { await prisma.emailOptOut.deleteMany({ where: { id, clinicId: c.clinicId } }); return { ok: true } }
