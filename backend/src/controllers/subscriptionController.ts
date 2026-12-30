import type { Request, Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { SubscriptionError, previewTrialCode, addCardToTrial, cancelSubscription, getSubscriptionView, publicOffer, reactivateSubscription, startTrial } from '../services/subscriptionService'
import { checkCaptcha } from './quickSignupController'
import { confirmEmail } from '../services/emailConfirmService'

// Limite simples por IP para o cadastro (10 min; evita teste de cartoes roubados e criacao em massa de contas).
// Erro de preenchimento (campo faltando, data invalida...) NAO conta: so contam contas criadas e cartoes recusados.
const attempts = new Map<string, number[]>()
const WINDOW_MS = 10 * 60_000 // a trava dura 10 minutos
const MAX_ATTEMPTS = 10
function recent(ip: string) {
  const now = Date.now()
  const list = (attempts.get(ip) || []).filter(t => now - t < WINDOW_MS)
  attempts.set(ip, list)
  return list
}
const isBlocked = (ip: string) => recent(ip).length >= MAX_ATTEMPTS
const countAttempt = (ip: string) => { const l = recent(ip); l.push(Date.now()); attempts.set(ip, l) }
// Usado por reativar/cadastrar cartao: cada chamada conta.
function tooMany(ip: string) { countAttempt(ip); return recent(ip).length > MAX_ATTEMPTS }

export async function offer(_req: Request, res: Response) {
  return res.json(publicOffer())
}

// Busca de endereço pelo CEP (ViaCEP) para o cadastro; só devolve rua, bairro, cidade e UF.
export async function cep(req: Request, res: Response) {
  const d = String(req.params.cep || '').replace(/\D/g, '')
  if (d.length !== 8) return res.status(400).json({ error: 'CEP inválido.' })
  try {
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal: AbortSignal.timeout(5000) })
    const j: any = await r.json()
    if (!r.ok || j?.erro) return res.status(404).json({ error: 'CEP não encontrado.' })
    return res.json({ street: j.logradouro || '', district: j.bairro || '', city: j.localidade || '', state: j.uf || '' })
  } catch {
    return res.status(502).json({ error: 'Não foi possível consultar o CEP agora. Preencha o endereço à mão.' })
  }
}

export async function trialCode(req: Request, res: Response) {
  try {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    if (tooMany(ip)) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo em 10 minutos.' })
    return res.json(previewTrialCode(req.query.code))
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    return res.status(500).json({ error: 'Não foi possível conferir o código.' })
  }
}

export async function confirmEmailLink(req: Request, res: Response) {
  const ok = await confirmEmail(String(req.query.t || ''))
  res.status(ok ? 200 : 400).type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CompletoDonto</title><body style="font-family:Arial,sans-serif;max-width:480px;margin:60px auto;padding:0 20px"><h2>${ok ? 'E-mail confirmado!' : 'Link inválido ou vencido'}</h2><p>${ok ? 'Volte ao sistema e cadastre o cartão em Configurações &gt; Minha assinatura.' : 'Entre no sistema e tente cadastrar o cartão de novo: enviaremos um link novo.'}</p><p><a href="https://app.completodonto.com.br">Abrir o CompletoDonto</a></p></body>`)
}

export async function signup(req: Request, res: Response) {
  try {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    if (isBlocked(ip)) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo em 10 minutos.' })
    const b = req.body || {}
    // Antirrobô (playbook do ClubeFaz, item 13): esta rota cria cliente e assinatura no Asaas, então pede o mesmo
    // desafio assinado das outras telas de cadastro (GET /billing/captcha) e tem campo escondido.
    if (b.site) return res.status(201).json({ ok: true })
    if (!checkCaptcha(b.captchaToken, b.captchaAnswer)) return res.status(400).json({ error: 'Resposta do anti-robô incorreta ou expirada. Tente de novo.', captcha: true })
    const result = await startTrial(b, ip)
    countAttempt(ip)
    return res.status(201).json(result)
  } catch (error) {
    if (error instanceof SubscriptionError) {
      // Cartao recusado (402) conta; erro de preenchimento (400/409) nao.
      if (error.status === 402) countAttempt(req.ip || req.socket.remoteAddress || 'unknown')
      return res.status(error.status).json({ error: error.message })
    }
    console.error('Erro no cadastro com teste de 30 dias:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível concluir o cadastro agora. Tente de novo em instantes.' })
  }
}

export async function mine(req: AuthRequest, res: Response) {
  try {
    return res.json(await getSubscriptionView(req.user!.clinicId))
  } catch (error) {
    console.error(error)
    return res.status(500).json({ error: 'Erro ao carregar a assinatura.' })
  }
}

export async function cancel(req: AuthRequest, res: Response) {
  try {
    return res.json(await cancelSubscription(req.user!.clinicId))
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    console.error(error)
    return res.status(500).json({ error: 'Não foi possível cancelar agora.' })
  }
}

// Reativar vale mesmo com a conta somente leitura, por isso nao passa por requirePermission.
export async function reactivate(req: AuthRequest, res: Response) {
  try {
    if (req.user!.role !== 'ADMIN') return res.status(403).json({ error: 'Só o administrador da clínica pode reativar a assinatura.' })
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    if (tooMany(`re:${ip}`)) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo em 10 minutos.' })
    return res.json(await reactivateSubscription(req.user!.clinicId, req.body || {}, ip))
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    console.error('Erro ao reativar assinatura:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível reativar agora.' })
  }
}

// Cadastrar o cartao durante o teste sem cartao (vale tambem com o teste vencido, por isso nao passa por requirePermission).
export async function addCard(req: AuthRequest, res: Response) {
  try {
    if (req.user!.role !== 'ADMIN') return res.status(403).json({ error: 'Só o administrador da clínica pode cadastrar o cartão.' })
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    if (tooMany(`card:${ip}`)) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo em 10 minutos.' })
    return res.json(await addCardToTrial(req.user!.clinicId, req.body || {}, ip))
  } catch (error) {
    if (error instanceof SubscriptionError) return res.status(error.status).json({ error: error.message })
    console.error('Erro ao cadastrar cartão no teste:', error instanceof Error ? error.message : 'erro')
    return res.status(500).json({ error: 'Não foi possível cadastrar o cartão agora.' })
  }
}
