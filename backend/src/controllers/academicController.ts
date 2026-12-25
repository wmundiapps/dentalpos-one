import { Response } from 'express'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import * as svc from '../services/academicService'
import * as sales from '../services/courseSalesService'

const ctx = (req: AuthRequest) => ({ clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, actorId: req.user!.id })
function fail(res: Response, error: unknown, fallback: string) {
  const st = (error as { status?: number }).status
  if (st) return res.status(st).json({ error: (error as Error).message })
  console.error(fallback, error)
  return res.status(500).json({ error: fallback })
}

export const courses = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listCourses(ctx(req))) } catch (e) { return fail(res, e, 'Erro ao listar cursos.') } }
export const saveCourse = async (req: AuthRequest, res: Response) => {
  try {
    const row = await svc.saveCourse(ctx(req), req.params.id ? String(req.params.id) : null, req.body)
    await writeAudit({ ...ctx(req), module: 'academic', action: req.params.id ? 'COURSE_UPDATE' : 'COURSE_CREATE', entityType: 'AcademicCourse', entityId: row.id, summary: `Curso ${row.name}` } as never)
    return res.status(req.params.id ? 200 : 201).json(row)
  } catch (e) { return fail(res, e, 'Erro ao salvar o curso.') }
}
export const enrollments = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listEnrollments(ctx(req))) } catch (e) { return fail(res, e, 'Erro ao listar matrículas.') } }
export const createEnrollment = async (req: AuthRequest, res: Response) => {
  try {
    const row = await svc.createEnrollment(ctx(req), req.body)
    await writeAudit({ ...ctx(req), module: 'academic', action: 'ENROLLMENT_CREATE', entityType: 'AcademicEnrollment', entityId: row.id, summary: `Matrícula de ${row.studentName} em ${row.courseName} (R$ ${row.totalAmount.toFixed(2)})` } as never)
    return res.status(201).json(row)
  } catch (e) { return fail(res, e, 'Erro ao criar a matrícula.') }
}
export const cancelEnrollment = async (req: AuthRequest, res: Response) => {
  try {
    const r = await svc.cancelEnrollment(ctx(req), String(req.params.id), String(req.body?.reason || ''))
    await writeAudit({ ...ctx(req), module: 'academic', action: 'ENROLLMENT_CANCEL', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: `Matrícula cancelada: ${String(req.body?.reason || '')}` } as never)
    return res.json(r)
  } catch (e) { return fail(res, e, 'Erro ao cancelar a matrícula.') }
}
export const boletos = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.issueEnrollmentBoletos(ctx(req), String(req.params.id))
    await writeAudit({ ...ctx(req), module: 'academic', action: 'ENROLLMENT_BOLETOS', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: `Boletos emitidos (${out.boletos.filter((b) => !b.error).length}/${out.boletos.length}) para ${out.studentName}.` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao emitir boletos.') }
}
export const updateStudent = async (req: AuthRequest, res: Response) => {
  try {
    const r = await svc.updateStudent(ctx(req), String(req.params.id), req.body)
    await writeAudit({ ...ctx(req), module: 'academic', action: 'STUDENT_UPDATE', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: 'Dados do aluno atualizados' } as never)
    return res.json(r)
  } catch (e) { return fail(res, e, 'Erro ao salvar os dados do aluno.') }
}
export const listDocs = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.listDocs(ctx(req), String(req.params.id))) } catch (e) { return fail(res, e, 'Erro ao listar anexos.') } }
export const getDoc = async (req: AuthRequest, res: Response) => { try { return res.json(await svc.getDoc(ctx(req), String(req.params.id), String(req.params.docId))) } catch (e) { return fail(res, e, 'Erro ao abrir o anexo.') } }
export const addDoc = async (req: AuthRequest, res: Response) => {
  try {
    const row = await svc.addDoc(ctx(req), String(req.params.id), req.body)
    await writeAudit({ ...ctx(req), module: 'academic', action: 'ENROLLMENT_DOC_ADD', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: `Anexo: ${row.name}` } as never)
    return res.status(201).json(row)
  } catch (e) { return fail(res, e, 'Erro ao anexar o arquivo.') }
}
export const settleInstallment = async (req: AuthRequest, res: Response) => {
  try {
    const out = await svc.settleInstallment(ctx(req), String(req.params.id), String(req.params.instId), req.body)
    await writeAudit({ ...ctx(req), module: 'academic', action: 'INSTALLMENT_MANUAL_SETTLE', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: `Baixa manual de ${out.label} de ${out.studentName} (R$ ${out.amount.toFixed(2)}).` } as never)
    return res.json(out)
  } catch (e) { return fail(res, e, 'Erro ao dar baixa na parcela.') }
}
export const deleteDoc = async (req: AuthRequest, res: Response) => {
  try {
    const r = await svc.deleteDoc(ctx(req), String(req.params.id), String(req.params.docId))
    await writeAudit({ ...ctx(req), module: 'academic', action: 'ENROLLMENT_DOC_DELETE', entityType: 'AcademicEnrollment', entityId: String(req.params.id), summary: 'Anexo removido' } as never)
    return res.json(r)
  } catch (e) { return fail(res, e, 'Erro ao remover o anexo.') }
}

export const courseSeller = async (req: AuthRequest, res: Response) => { try { return res.json(await sales.sellerStatus(ctx(req).clinicId)) } catch (e) { return fail(res, e, 'Erro ao carregar o cadastro de autor.') } }
export const saveCourseSeller = async (req: AuthRequest, res: Response) => {
  try {
    const out = await sales.saveSeller(ctx(req), req.body || {})
    await writeAudit({ ...ctx(req), module: 'academic', action: 'COURSE_SELLER', entityType: 'Clinic', entityId: ctx(req).clinicId, summary: 'Carteira Asaas do autor de cursos cadastrada/alterada' } as any)
    return res.json(out)
  } catch (e) {
    if (e instanceof sales.CourseError) return res.status(e.status).json({ error: e.message })
    return fail(res, e, 'Erro ao salvar o cadastro de autor.')
  }
}
