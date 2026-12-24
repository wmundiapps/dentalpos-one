import { Response, NextFunction } from 'express'
import { AuthRequest } from './auth'
import { getUserPermissionCodes } from '../services/permissionService'
import {
  evaluateDemoPermission,
  getDemoAccess,
} from '../services/demoAccessService'
import { subscriptionBlock } from '../services/subscriptionService'

export function requirePermission(code: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })

      const demo = await getDemoAccess(req.user.clinicId)
      const demoDecision = evaluateDemoPermission(demo, code)

      if (!demoDecision.allowed) {
        return res.status(403).json({
          code: demoDecision.code,
          error: demoDecision.error,
          demo,
        })
      }

      const codeParts = String(code || '').toLowerCase().split('.')
      const block = await subscriptionBlock(req.user.clinicId, codeParts[1] || 'view', codeParts[0] || '')
      if (block) return res.status(403).json(block)

      if (req.user.role === 'ADMIN') return next()

      const permissions = await getUserPermissionCodes(req.user.id)
      if (!permissions.includes(code)) {
        return res.status(403).json({ error: 'Acesso não autorizado para esta funcionalidade.' })
      }

      return next()
    } catch (error) {
      return next(error)
    }
  }
}

const WMUNDI_STAFF_EMAILS = (process.env.WMUNDI_STAFF_EMAILS || 'contato@dentalpos.com.br')
  .split(',')
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean)

export function requireWmundiStaff(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })

  const email = (req.user.email || '').toLowerCase()
  if (!WMUNDI_STAFF_EMAILS.includes(email)) {
    return res.status(404).json({ error: 'Não encontrado.' })
  }

  return next()
}
