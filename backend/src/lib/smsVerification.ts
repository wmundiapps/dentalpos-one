import { createHash, randomInt } from 'crypto'
import { prisma } from './prisma'
import { dispatchRevah } from '../services/revahProviderService'

// Código de verificação por SMS via Comtele (item 10 do playbook de reaproveitar, wmundiapps/ifaco).
// Genérico: qualquer fluxo que precise confirmar um número de telefone chama enviarCodigoSms() e
// depois confirmarCodigoSms(). O código nunca fica em texto puro no banco, só o hash.
// Lembrete do playbook: SMS é só para código de verificação, nunca para convite/campanha — denúncia
// derruba a conta que entrega os códigos de segurança dos outros sistemas também.

export class SmsVerificationError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const VALIDADE_MIN = 5
const MAX_TENTATIVAS = 5
const REENVIO_MIN_MS = 30_000 // não deixa pedir outro código em menos de 30s (evita custo com robô)

function digitsOnly(v: string) {
  return String(v || '').replace(/\D/g, '')
}

function hashCodigo(telefone: string, codigo: string) {
  return createHash('sha256').update(`${telefone}:${codigo}:${process.env.JWT_SECRET || ''}`).digest('hex')
}

// Rota V4 "Premium" da Comtele, descoberta em GET /routes (mesmo padrão do ClubeFaz). Com erro, usa a 17 (padrão).
async function rotaPremium(apiKey: string): Promise<number> {
  try {
    const r = await fetch('https://api.comtele.com.br/routes', { headers: { 'x-api-key': apiKey } })
    if (!r.ok) return 17
    const d = (await r.json()) as any
    const lista = Array.isArray(d?.Object) ? d.Object : Array.isArray(d) ? d : []
    const premium = lista.find((x: any) => /premium/i.test(String(x?.Name || x?.name || '')))
    return Number(premium?.Id ?? premium?.id ?? 17) || 17
  } catch {
    return 17
  }
}

export async function enviarCodigoSms(telefoneBruto: string): Promise<{ expiraEmSegundos: number }> {
  const apiKey = process.env.COMTELE_API_KEY
  if (!apiKey) throw new SmsVerificationError('Verificação por SMS não está configurada.', 503)
  const telefone = digitsOnly(telefoneBruto)
  if (telefone.length < 10 || telefone.length > 13) throw new SmsVerificationError('Informe um telefone válido com DDD.')

  const recente = await prisma.smsVerificacao.findFirst({ where: { telefone }, orderBy: { createdAt: 'desc' } })
  if (recente && Date.now() - recente.createdAt.getTime() < REENVIO_MIN_MS) {
    throw new SmsVerificationError('Aguarde alguns segundos antes de pedir outro código.', 429)
  }

  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const expiraEm = new Date(Date.now() + VALIDADE_MIN * 60_000)
  await prisma.smsVerificacao.create({ data: { telefone, codigoHash: hashCodigo(telefone, codigo), expiraEm } })

  const route = await rotaPremium(apiKey)
  await dispatchRevah('SMS', telefone, `Seu código de verificação DentalPos: ${codigo}. Vale por ${VALIDADE_MIN} minutos.`, {
    apiKey, route, tag: 'DentalPos-Verificacao',
  })

  return { expiraEmSegundos: VALIDADE_MIN * 60 }
}

export async function confirmarCodigoSms(telefoneBruto: string, codigoBruto: string): Promise<void> {
  const telefone = digitsOnly(telefoneBruto)
  const codigo = String(codigoBruto || '').trim()
  if (!codigo) throw new SmsVerificationError('Informe o código recebido por SMS.')

  const registro = await prisma.smsVerificacao.findFirst({ where: { telefone, usadoEm: null }, orderBy: { createdAt: 'desc' } })
  if (!registro) throw new SmsVerificationError('Peça um novo código.', 404)
  if (registro.expiraEm.getTime() < Date.now()) throw new SmsVerificationError('Código expirado. Peça um novo.', 410)
  if (registro.tentativas >= MAX_TENTATIVAS) throw new SmsVerificationError('Muitas tentativas. Peça um novo código.', 429)

  if (hashCodigo(telefone, codigo) !== registro.codigoHash) {
    await prisma.smsVerificacao.update({ where: { id: registro.id }, data: { tentativas: { increment: 1 } } })
    throw new SmsVerificationError('Código incorreto.')
  }
  await prisma.smsVerificacao.update({ where: { id: registro.id }, data: { usadoEm: new Date() } })
}
