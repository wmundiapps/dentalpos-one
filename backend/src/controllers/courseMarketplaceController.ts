import type { Response } from 'express'
import type { Request } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { prisma } from '../lib/prisma'
import {
  CourseError, addReview, buyCourse, courseDetail, createCourse, decide, getCertificatePublic,
  issueCertificate, listPublished, markWatched, myCourses, myEnrollments, pendingReview, refundEnrollment,
  setInstructorPayoutInfo,
} from '../services/courseMarketplaceService'

function handle(error: unknown, res: Response, fallback: string) {
  if (error instanceof CourseError) return res.status(error.status).json({ error: error.message })
  console.error(fallback, error instanceof Error ? error.message : error)
  return res.status(500).json({ error: fallback })
}

export async function create(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const course = await createCourse({ userId: req.user.id, clinicId: req.user.clinicId, tenantId: req.user.tenantId }, req.body || {})
    return res.status(201).json(course)
  } catch (error) { return handle(error, res, 'Não foi possível criar o curso.') }
}

export async function mine(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    return res.json(await myCourses(req.user.id))
  } catch (error) { return handle(error, res, 'Não foi possível listar seus cursos.') }
}

export async function myEnrollmentsHandler(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    return res.json(await myEnrollments(req.user.id))
  } catch (error) { return handle(error, res, 'Não foi possível listar seus cursos.') }
}

export async function listReview(_req: AuthRequest, res: Response) {
  try { return res.json(await pendingReview()) } catch (error) { return handle(error, res, 'Não foi possível listar os cursos em revisão.') }
}

export async function decision(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const course = await decide(String(req.params.id), req.user.id, req.body?.approve === true, req.body?.reason)
    return res.json(course)
  } catch (error) { return handle(error, res, 'Não foi possível registrar a decisão.') }
}

export async function catalog(_req: AuthRequest, res: Response) {
  try { return res.json(await listPublished()) } catch (error) { return handle(error, res, 'Não foi possível carregar o catálogo de cursos.') }
}

export async function detail(req: AuthRequest, res: Response) {
  try { return res.json(await courseDetail(String(req.params.id))) } catch (error) { return handle(error, res, 'Não foi possível carregar o curso.') }
}

export async function buy(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const result = await buyCourse({ userId: req.user.id, clinicId: req.user.clinicId, tenantId: req.user.tenantId }, String(req.params.id), String(req.body?.method || 'PIX'))
    return res.status(201).json(result)
  } catch (error) { return handle(error, res, 'Não foi possível iniciar a compra.') }
}

export async function refund(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    return res.json(await refundEnrollment(req.user.id, String(req.params.id)))
  } catch (error) { return handle(error, res, 'Não foi possível estornar.') }
}

export async function watched(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    await markWatched(req.user.id, String(req.params.id))
    return res.json({ ok: true })
  } catch (error) { return handle(error, res, 'Não foi possível registrar.') }
}

export async function review(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    return res.status(201).json(await addReview(req.user.id, String(req.params.id), Number(req.body?.rating), req.body?.comment))
  } catch (error) { return handle(error, res, 'Não foi possível registrar a avaliação.') }
}

export async function certificate(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const u = await prisma.user.findUnique({ where: { id: req.user.id }, select: { firstName: true, lastName: true } })
    const name = `${u?.firstName || ''} ${u?.lastName || ''}`.trim()
    return res.json(await issueCertificate(req.user.id, String(req.params.id), name))
  } catch (error) { return handle(error, res, 'Não foi possível emitir o certificado.') }
}

export async function certificatePublic(req: Request, res: Response) {
  try { return res.json(await getCertificatePublic(String(req.params.code))) } catch (error) { return handle(error, res, 'Não foi possível conferir o certificado.') }
}

export async function payoutInfo(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    return res.json(await setInstructorPayoutInfo(req.user.id, req.body?.pixKey, req.body?.pixKeyType))
  } catch (error) { return handle(error, res, 'Não foi possível salvar a chave PIX.') }
}
