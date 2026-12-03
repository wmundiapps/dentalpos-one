import { Request, Response } from 'express'
import { createHash, randomBytes } from 'crypto'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'

// Painel da TV da recepção: link fixo, sem login. O código fica só em hash; gerar outro link revoga todos os anteriores.
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
const BRT = -180 // minutos

export async function createLink(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, id: actorId } = req.user!
    const kind = req.body?.kind === 'CHECKIN' ? 'CHECKIN' : 'TV'
    const token = randomBytes(32).toString('hex') // só letras e números: não quebra ao colar no WhatsApp (que come o _ e o -)
    await prisma.$transaction([
      prisma.tvPanelLink.deleteMany({ where: { clinicId, kind } }),
      prisma.tvPanelLink.create({ data: { clinicId, tenantId, tokenHash: hash(token), kind, createdById: actorId } }),
    ])
    await writeAudit({ clinicId, tenantId, actorId, module: 'agenda', action: 'TV_PANEL_LINK', entityType: 'Clinic', entityId: clinicId, summary: `Link do ${kind === 'CHECKIN' ? 'tablet de chegada' : 'painel da TV'} gerado (links anteriores revogados)` } as never).catch(() => {})
    return res.status(201).json({ token })
  } catch (e) {
    console.error('Erro ao gerar link da TV:', e)
    return res.status(500).json({ error: 'Não foi possível gerar o link da TV.' })
  }
}

export async function revokeLinks(req: AuthRequest, res: Response) {
  try {
    const kind = req.query.kind === 'CHECKIN' ? 'CHECKIN' : 'TV'
    await prisma.tvPanelLink.deleteMany({ where: { clinicId: req.user!.clinicId, kind } })
    return res.json({ ok: true })
  } catch (e) {
    console.error('Erro ao revogar links da TV:', e)
    return res.status(500).json({ error: 'Não foi possível revogar o link da TV.' })
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
const shortName = (full: string) => { const p = full.trim().split(/\s+/).filter(Boolean); return p.length < 2 ? cap(p[0] || 'Paciente') : `${cap(p[0])} ${p[p.length - 1].charAt(0).toUpperCase()}.` }
const hhmm = (d: Date) => { const b = new Date(d.getTime() + BRT * 60000); return `${String(b.getUTCHours()).padStart(2, '0')}:${String(b.getUTCMinutes()).padStart(2, '0')}` }

// Público: devolve só o necessário para a TV (nome abreviado, local, situação e horário). Nunca procedimento, telefone ou CPF.
export async function publicPanel(req: Request, res: Response) {
  try {
    const token = String(req.query.t || '')
    if (token.length < 20 || token.length > 100) return res.status(401).json({ error: 'Link inválido.' })
    const link = await prisma.tvPanelLink.findUnique({ where: { tokenHash: hash(token) } })
    if (!link || link.kind !== 'TV') return res.status(401).json({ error: 'Link da TV revogado ou inválido. Gere um novo no sistema.' })
    const local = new Date(Date.now() + BRT * 60000)
    const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - BRT * 60000)
    const end = new Date(start.getTime() + 86_400_000)
    const [rows, clinic] = await Promise.all([
      prisma.appointment.findMany({
        where: { clinicId: link.clinicId, scheduledAt: { gte: start, lt: end }, status: { in: ['SCHEDULED', 'CONFIRMED', 'WAITING', 'ROOM_PREPARATION', 'IN_PROGRESS'] } },
        select: { id: true, status: true, scheduledAt: true, room: true, patient: { select: { fullName: true } }, doctor: { select: { user: { select: { firstName: true, lastName: true } } } } },
        orderBy: { scheduledAt: 'asc' },
        take: 300,
      }),
      prisma.clinic.findUnique({ where: { id: link.clinicId }, select: { name: true } }),
    ])
    prisma.tvPanelLink.update({ where: { id: link.id }, data: { lastSeenAt: new Date() } }).catch(() => {})
    res.setHeader('Cache-Control', 'no-store')
    return res.json({
      clinicName: clinic?.name || 'CompletoDonto',
      items: rows.map((a) => ({
        id: a.id,
        status: a.status,
        time: hhmm(a.scheduledAt),
        name: shortName(a.patient?.fullName || 'Paciente'),
        doctor: `${a.doctor?.user?.firstName || ''} ${a.doctor?.user?.lastName || ''}`.trim(),
        room: a.room?.trim() || '',
      })),
    })
  } catch (e) {
    console.error('Erro no painel da TV:', e)
    return res.status(500).json({ error: 'Erro ao carregar o painel.' })
  }
}
