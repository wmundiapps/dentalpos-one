export type SendResult = { ok: true; providerMessageId: string | null } | { ok: false; error: string }

// SMS por Comtele, Zenvia (API v2) ou Twilio — o primeiro que estiver configurado, nessa ordem.
// Uso: código de segurança e aviso de consulta (nunca convite/propaganda: denúncia derruba a conta que entrega os códigos).
// Comtele: COMTELE_API_KEY (portal.comtele.com.br → Configurações → Chaves de API); COMTELE_ROUTE ou COMTELE_ROUTE_NAME opcionais
// Zenvia: ZENVIA_API_TOKEN e ZENVIA_SMS_FROM (remetente/keyword cadastrado na Zenvia)
// Twilio: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN e TWILIO_MESSAGING_SERVICE_SID (ou TWILIO_FROM, número +1...)

function comteleConfigured() {
  return Boolean(process.env.COMTELE_API_KEY)
}

function zenviaConfigured() {
  return Boolean(process.env.ZENVIA_API_TOKEN && process.env.ZENVIA_SMS_FROM)
}

function twilioConfigured() {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_MESSAGING_SERVICE_SID || process.env.TWILIO_FROM))
}

export function smsConfigured(): boolean {
  return comteleConfigured() || zenviaConfigured() || twilioConfigured()
}

export function smsProvider(): 'comtele' | 'zenvia' | 'twilio' {
  return comteleConfigured() ? 'comtele' : zenviaConfigured() ? 'zenvia' : 'twilio'
}

// Comtele Gateway V4: POST /messages/sms/send, cabeçalho x-api-key, resposta { hasError, message, errors, object }
// A rota (canal) é obrigatória: COMTELE_ROUTE fixa o id; sem ela, o servidor consulta GET /routes e usa o canal
// cujo nome contém COMTELE_ROUTE_NAME (padrão "Premium", o mais rápido para código de segurança).
const COMTELE_BASE = (process.env.COMTELE_API_BASE || 'https://api.comtele.com.br').replace(/\/$/, '')
let comteleRouteCache: { id: number; at: number } | null = null

type ComteleRoute = { id?: number; displayName?: string; productName?: string }

async function comteleRoute(force = false): Promise<number | null> {
  const fixed = Number(process.env.COMTELE_ROUTE)
  if (Number.isFinite(fixed) && fixed > 0) return fixed
  if (!force && comteleRouteCache && Date.now() - comteleRouteCache.at < 60 * 60_000) return comteleRouteCache.id
  const response = await fetch(`${COMTELE_BASE}/routes`, {
    headers: { 'x-api-key': String(process.env.COMTELE_API_KEY), 'content-type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
  })
  const body = (await response.json().catch(() => ({}))) as { object?: ComteleRoute[] }
  const routes = Array.isArray(body.object) ? body.object.filter(r => typeof r.id === 'number') : []
  if (!routes.length) return null
  const wanted = (process.env.COMTELE_ROUTE_NAME || 'Premium').toLowerCase()
  const pick = routes.find(r => `${r.displayName ?? ''} ${r.productName ?? ''}`.toLowerCase().includes(wanted)) ?? routes[0]
  comteleRouteCache = { id: pick.id as number, at: Date.now() }
  return comteleRouteCache.id
}

async function sendComtele(phoneE164: string, text: string): Promise<SendResult> {
  const url = process.env.COMTELE_API_URL || `${COMTELE_BASE}/messages/sms/send`
  const digits = phoneE164.replace(/\D/g, '')
  try {
    const route = await comteleRoute()
    if (!route) return { ok: false, error: 'Comtele: nenhuma rota de envio disponível na conta.' }
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'x-api-key': String(process.env.COMTELE_API_KEY), 'content-type': 'application/json' },
      body: JSON.stringify({
        receivers: [Number(digits.startsWith('55') ? digits : `55${digits}`)],
        contactGroups: [],
        message: text,
        route,
        tag: 'dentalpos',
      }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = (await response.json().catch(() => ({}))) as {
      hasError?: boolean
      message?: string
      errors?: string[]
      object?: unknown
    }
    if (!response.ok || body.hasError === true) {
      comteleRouteCache = null
      const detail = [body.message, ...(body.errors ?? [])].filter(Boolean).join('; ') || 'sem detalhe'
      return { ok: false, error: `Comtele ${response.status} (rota ${route}): ${detail}`.slice(0, 300) }
    }
    const obj = body.object as Record<string, unknown> | null | undefined
    const id = obj && typeof obj === 'object' ? (obj.requestUniqueId ?? obj.id ?? obj.messageId) : null
    return { ok: true, providerMessageId: id != null ? String(id) : null }
  } catch (err) {
    return { ok: false, error: `Comtele indisponível: ${(err as Error).message}`.slice(0, 300) }
  }
}

async function sendTwilio(phoneE164: string, text: string): Promise<SendResult> {
  const sid = String(process.env.TWILIO_ACCOUNT_SID)
  const form = new URLSearchParams({ To: phoneE164, Body: text })
  if (process.env.TWILIO_MESSAGING_SERVICE_SID) form.set('MessagingServiceSid', process.env.TWILIO_MESSAGING_SERVICE_SID)
  else form.set('From', String(process.env.TWILIO_FROM))
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10_000),
    })
    const body = (await response.json().catch(() => ({}))) as { sid?: string; message?: string }
    if (!response.ok) return { ok: false, error: `Twilio ${response.status}: ${body.message ?? 'sem detalhe'}`.slice(0, 300) }
    return { ok: true, providerMessageId: body.sid ?? null }
  } catch (err) {
    return { ok: false, error: `Twilio indisponível: ${(err as Error).message}`.slice(0, 300) }
  }
}

// Telefone já normalizado em E.164 (+55DDDNÚMERO); a Zenvia quer só dígitos
export async function sendSms(phoneE164: string, text: string): Promise<SendResult> {
  if (!smsConfigured()) {
    return { ok: false, error: 'SMS não configurado: falta a chave da Comtele (ou Zenvia/Twilio).' }
  }
  if (comteleConfigured()) return sendComtele(phoneE164, text)
  if (!zenviaConfigured()) return sendTwilio(phoneE164, text)
  try {
    const response = await fetch('https://api.zenvia.com/v2/channels/sms/messages', {
      method: 'POST',
      headers: {
        'X-API-TOKEN': String(process.env.ZENVIA_API_TOKEN),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.ZENVIA_SMS_FROM,
        to: phoneE164.replace(/\D/g, ''),
        contents: [{ type: 'text', text }],
      }),
      signal: AbortSignal.timeout(10_000),
    })
    const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
    if (!response.ok) return { ok: false, error: `Zenvia ${response.status}: ${body.message ?? 'sem detalhe'}`.slice(0, 300) }
    return { ok: true, providerMessageId: body.id ?? null }
  } catch (err) {
    return { ok: false, error: `Zenvia indisponível: ${(err as Error).message}`.slice(0, 300) }
  }
}

// Aceita (11) 91234-5678, 11912345678, +55 11 91234-5678. Só celular brasileiro.
export function normalizeBrazilMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('55') && digits.length === 13) digits = digits.slice(2)
  if (!/^[1-9][1-9]9\d{8}$/.test(digits)) return null
  return `+55${digits}`
}

export function maskPhone(e164: string): string {
  return `${e164.slice(0, 5)}*****${e164.slice(-4)}`
}
