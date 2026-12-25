import type { Request, Response } from 'express'
import * as C from '../services/courseSalesService'
import { checkCaptcha } from './quickSignupController'

const hits = new Map<string, number[]>()
export const list = async (_req: Request, res: Response) => {
  try { return res.json(await C.publicCourses()) } catch { return res.status(500).json({ error: 'Não foi possível carregar os cursos.' }) }
}
export const checkout = async (req: Request, res: Response) => {
  try {
    const b = req.body || {}
    if (b.site) return res.json({ ok: true })
    const ip = req.ip || 'x'
    const l = (hits.get(ip) || []).filter((n) => Date.now() - n < 3600_000)
    if (l.length >= 8) return res.status(429).json({ error: 'Muitas tentativas. Tente de novo mais tarde.' })
    if (!checkCaptcha(b.captchaToken, b.captchaAnswer)) return res.status(400).json({ error: 'Resposta do anti-robô incorreta ou expirada. Tente de novo.', captcha: true })
    l.push(Date.now()); hits.set(ip, l)
    return res.json(await C.startCheckout(String(req.params.id), b))
  } catch (e) {
    if (e instanceof C.CourseError) return res.status(e.status).json({ error: e.message })
    console.error('Cursos:', e instanceof Error ? e.message : e)
    return res.status(500).json({ error: 'Não foi possível concluir agora. Tente de novo.' })
  }
}
