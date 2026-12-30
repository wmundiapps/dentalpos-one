import type { Request, Response } from 'express'
import { SmsVerificationError, confirmarCodigoSms, enviarCodigoSms } from '../lib/smsVerification'

// Rotas genéricas do item 10 do playbook (verificação por SMS via Comtele). Qualquer fluxo (cadastro,
// recuperação de senha, confirmação de WhatsApp) pode chamar estas duas rotas.

export async function sendCode(req: Request, res: Response) {
  try {
    const result = await enviarCodigoSms(String(req.body?.phone || ''))
    return res.json(result)
  } catch (error) {
    if (error instanceof SmsVerificationError) return res.status(error.status).json({ error: error.message })
    console.error('Falha ao enviar código por SMS:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível enviar o código agora. Tente de novo em instantes.' })
  }
}

export async function confirmCode(req: Request, res: Response) {
  try {
    await confirmarCodigoSms(String(req.body?.phone || ''), String(req.body?.code || ''))
    return res.json({ confirmed: true })
  } catch (error) {
    if (error instanceof SmsVerificationError) return res.status(error.status).json({ error: error.message })
    console.error('Falha ao confirmar código por SMS:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível confirmar o código agora. Tente de novo em instantes.' })
  }
}
