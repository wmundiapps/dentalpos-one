import { randomBytes, randomUUID } from 'crypto'
import { prisma } from '../lib/prisma'
import { call, ensureCustomer } from './platformBillingService'
import { assertTextoLimpo } from '../lib/contentFilter'

// Marketplace de cursos (item 12 do playbook de reaproveitar, wmundiapps/ifaco), adaptado ao DentalPos:
// o profissional (instrutor) cria o curso com aulas em YouTube não listado; a equipe (WMundi) aprova
// antes de publicar; venda via Asaas (mesmo padrão de createCreditPurchase/handlePlatformWebhook, só
// troca o prefixo da referência externa); repasse de 80% ao instrutor via PIX 7 dias depois da compra
// (arrependimento, CDC art. 49); avaliação só de quem assistiu; certificado com código público.
// Atrás de COURSES_ENABLED=1 — ver coursesEnabled().

export class CourseError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const DAY_MS = 86_400_000
const JANELA_ARREPENDIMENTO_DIAS = 7

export function coursesEnabled(): boolean {
  return process.env.COURSES_ENABLED === '1'
}

function requireEnabled() {
  if (!coursesEnabled()) throw new CourseError('O marketplace de cursos ainda não está disponível.', 404)
}

function feePercent(): number {
  const n = Number(process.env.COURSE_FEE_PERCENT ?? 20)
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : 20
}

const round2 = (n: number) => Math.round(n * 100) / 100

// Aceita qualquer formato comum de link do YouTube (normal, encurtado, embed, Shorts, com parâmetros extras).
export function youtubeId(url: string): string | null {
  const u = String(url || '').trim()
  const padroes = [
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ]
  for (const p of padroes) {
    const m = u.match(p)
    if (m) return m[1]
  }
  // Só o ID, já pronto (11 caracteres, sem barras nem pontos).
  if (/^[a-zA-Z0-9_-]{11}$/.test(u)) return u
  return null
}

// ---------- instrutor: criar e editar curso ----------

export interface CursoInput {
  title?: unknown
  description?: unknown
  priceAmount?: unknown
  lessons?: Array<{ title?: unknown; url?: unknown }>
}

export async function createCourse(instructor: { userId: string; clinicId: string; tenantId: string }, input: CursoInput) {
  requireEnabled()
  const title = String(input.title || '').trim()
  const description = String(input.description || '').trim()
  const priceAmount = Number(input.priceAmount)
  if (!title || title.length < 5) throw new CourseError('Informe um título com pelo menos 5 caracteres.')
  if (!description || description.length < 20) throw new CourseError('Descreva o curso com pelo menos 20 caracteres.')
  if (!Number.isFinite(priceAmount) || priceAmount < 1) throw new CourseError('Informe um preço válido (mínimo R$ 1,00).')
  assertTextoLimpo(title)
  assertTextoLimpo(description)

  const lessonsInput = Array.isArray(input.lessons) ? input.lessons : []
  if (!lessonsInput.length) throw new CourseError('Adicione pelo menos uma aula em vídeo.')
  const lessons = lessonsInput.map((l, i) => {
    const t = String(l.title || '').trim()
    const id = youtubeId(String(l.url || ''))
    if (!t) throw new CourseError(`Informe o título da aula ${i + 1}.`)
    if (!id) throw new CourseError(`O link da aula "${t}" não é um link válido do YouTube.`)
    return { title: t, youtubeId: id, order: i }
  })

  const course = await prisma.course.create({
    data: {
      instructorUserId: instructor.userId,
      instructorClinicId: instructor.clinicId,
      tenantId: instructor.tenantId,
      title,
      description,
      priceAmount: round2(priceAmount),
      status: 'PENDING_REVIEW',
    },
  })
  await prisma.courseLesson.createMany({ data: lessons.map((l) => ({ ...l, courseId: course.id })) })
  return course
}

export async function myCourses(instructorUserId: string) {
  return prisma.course.findMany({ where: { instructorUserId }, orderBy: { createdAt: 'desc' } })
}

// ---------- equipe: revisar antes de publicar ----------

export async function pendingReview() {
  requireEnabled()
  return prisma.course.findMany({ where: { status: 'PENDING_REVIEW' }, orderBy: { createdAt: 'asc' } })
}

export async function decide(courseId: string, staffUserId: string, approve: boolean, reason?: string) {
  requireEnabled()
  if (!approve && !String(reason || '').trim()) throw new CourseError('Informe o motivo da recusa.')
  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || course.status !== 'PENDING_REVIEW') throw new CourseError('Curso não está aguardando revisão.', 404)
  return prisma.course.update({
    where: { id: courseId },
    data: {
      status: approve ? 'APPROVED' : 'REJECTED',
      rejectionReason: approve ? null : String(reason).trim(),
      reviewedBy: staffUserId,
      reviewedAt: new Date(),
    },
  })
}

// ---------- catálogo público (para quem já está logado no DentalPos) ----------

export async function listPublished() {
  requireEnabled()
  const courses = await prisma.course.findMany({ where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' } })
  const withRating = await Promise.all(courses.map(async (c) => ({ ...c, ...(await ratingSummary(c.id)) })))
  return withRating
}

export async function ratingSummary(courseId: string) {
  const reviews = await prisma.courseReview.findMany({ where: { courseId }, select: { rating: true } })
  const count = reviews.length
  const average = count ? round2(reviews.reduce((a, r) => a + r.rating, 0) / count) : 0
  // Nota pública só a partir de 3 (abaixo disso não expõe publicamente, mas a equipe vê o real).
  return { reviewCount: count, publicRating: count && average >= 3 ? average : null }
}

export async function courseDetail(courseId: string) {
  requireEnabled()
  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || course.status !== 'APPROVED') throw new CourseError('Curso não encontrado.', 404)
  const lessons = await prisma.courseLesson.findMany({ where: { courseId }, orderBy: { order: 'asc' } })
  return { ...course, lessons, ...(await ratingSummary(courseId)) }
}

// ---------- compra ----------

const METODOS: Record<string, string> = { PIX: 'PIX', BOLETO: 'BOLETO', CARTAO: 'CREDIT_CARD' }

export async function buyCourse(student: { userId: string; clinicId: string; tenantId: string }, courseId: string, method: string) {
  requireEnabled()
  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || course.status !== 'APPROVED') throw new CourseError('Curso não encontrado.', 404)
  if (course.instructorUserId === student.userId) throw new CourseError('Você não pode comprar o próprio curso.', 409)

  const jaTem = await prisma.courseEnrollment.findFirst({ where: { courseId, studentUserId: student.userId, status: { in: ['PENDENTE', 'PAGA'] } } })
  if (jaTem) throw new CourseError('Você já tem acesso a este curso (ou uma compra em andamento).', 409)

  const billingType = METODOS[String(method || 'PIX').toUpperCase()] || 'PIX'
  const price = Number(course.priceAmount)
  const payoutAmount = round2(price * (1 - feePercent() / 100))

  const enrollment = await prisma.courseEnrollment.create({
    data: {
      courseId, studentUserId: student.userId, studentClinicId: student.clinicId, tenantId: student.tenantId,
      priceAmountPaid: price, status: 'PENDENTE', payoutAmount,
    },
  })

  const customer = await ensureCustomer(student.clinicId)
  const due = new Date(Date.now() + 2 * DAY_MS).toISOString().slice(0, 10)
  const payment = await call('/payments', {
    method: 'POST',
    body: JSON.stringify({ customer, billingType, value: price, dueDate: due, description: `DentalPos - curso "${course.title}"`, externalReference: `course:${enrollment.id}` }),
  })

  let pix: any = null
  if (billingType === 'PIX') { try { pix = await call(`/payments/${payment.id}/pixQrCode`) } catch { /* mostra o link mesmo sem o QR */ } }

  await prisma.courseEnrollment.update({ where: { id: enrollment.id }, data: { asaasPaymentId: payment.id, invoiceUrl: payment.invoiceUrl || null } })
  return { enrollmentId: enrollment.id, invoiceUrl: payment.invoiceUrl, pixQrCode: pix?.encodedImage, pixCopyPaste: pix?.payload }
}

// Chamado por platformBillingService.handlePlatformWebhook quando a referência começa com "course:".
export async function handleCourseEvent(body: any) {
  const event = String(body?.event || '')
  const payment = body?.payment || {}
  const ref = String(payment?.externalReference || '')
  if (!ref.startsWith('course:')) return { handled: false, reason: 'NAO_E_CURSO' }
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { id: ref.slice(7) } })
  if (!enrollment) return { handled: false, reason: 'MATRICULA_NAO_ENCONTRADA' }

  if (event === 'PAYMENT_RECEIVED' || event === 'PAYMENT_CONFIRMED') {
    if (enrollment.status === 'PAGA') return { handled: true, repetido: true }
    const now = new Date()
    const liberaEm = new Date(now.getTime() + JANELA_ARREPENDIMENTO_DIAS * DAY_MS)
    const res = await prisma.courseEnrollment.updateMany({
      where: { id: enrollment.id, status: 'PENDENTE' },
      data: { status: 'PAGA', paidAt: now, refundableUntil: liberaEm, payoutReleaseAt: liberaEm, updatedAt: now },
    })
    return { handled: res.count === 1 }
  }

  if (event === 'PAYMENT_DELETED' || event === 'PAYMENT_OVERDUE') {
    if (enrollment.status === 'PENDENTE') await prisma.courseEnrollment.update({ where: { id: enrollment.id }, data: { status: 'CANCELADA', updatedAt: new Date() } })
    return { handled: true }
  }

  return { handled: false, reason: `EVENTO_IGNORADO:${event}` }
}

// ---------- arrependimento (CDC art. 49): o próprio aluno pede, até 7 dias depois da compra ----------

export async function refundEnrollment(studentUserId: string, enrollmentId: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { id: enrollmentId } })
  if (!e || e.studentUserId !== studentUserId) throw new CourseError('Matrícula não encontrada.', 404)
  if (e.status !== 'PAGA') throw new CourseError('Esta matrícula não está paga.', 409)
  if (!e.refundableUntil || e.refundableUntil.getTime() < Date.now()) throw new CourseError('O prazo de 7 dias para desistência já passou.', 409)
  if (e.payoutStatus !== 'RETIDO') throw new CourseError('O repasse deste curso já foi processado; fale com o suporte.', 409)

  if (e.asaasPaymentId) {
    try { await call(`/payments/${e.asaasPaymentId}/refund`, { method: 'POST' }) }
    catch (error) { throw new CourseError(`Não foi possível estornar: ${error instanceof Error ? error.message : 'erro no Asaas'}`, 502) }
  }
  return prisma.courseEnrollment.update({ where: { id: e.id }, data: { status: 'REEMBOLSADA', refundedAt: new Date(), payoutStatus: 'SEM_REPASSE', updatedAt: new Date() } })
}

// ---------- assistir, avaliar, certificado ----------

export async function markWatched(studentUserId: string, enrollmentId: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { id: enrollmentId } })
  if (!e || e.studentUserId !== studentUserId || e.status !== 'PAGA') throw new CourseError('Matrícula não encontrada.', 404)
  if (!e.watchedAt) await prisma.courseEnrollment.update({ where: { id: e.id }, data: { watchedAt: new Date() } })
}

export async function addReview(studentUserId: string, enrollmentId: string, rating: number, comment?: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { id: enrollmentId } })
  if (!e || e.studentUserId !== studentUserId || e.status !== 'PAGA') throw new CourseError('Matrícula não encontrada.', 404)
  if (!e.watchedAt) throw new CourseError('Assista ao curso antes de avaliar.', 409)
  const n = Math.round(Number(rating))
  if (!Number.isFinite(n) || n < 1 || n > 5) throw new CourseError('A nota deve ser de 1 a 5.')
  const texto = String(comment || '').trim()
  if (texto) assertTextoLimpo(texto) // item 6: anti-desvio de contato na avaliação pública
  const existente = await prisma.courseReview.findUnique({ where: { enrollmentId } })
  if (existente) throw new CourseError('Você já avaliou este curso.', 409)
  return prisma.courseReview.create({ data: { courseId: e.courseId, enrollmentId, studentUserId, rating: n, comment: texto || null } })
}

function gerarCodigoCertificado(): string {
  return randomBytes(6).toString('hex').toUpperCase()
}

export async function issueCertificate(studentUserId: string, enrollmentId: string, studentName: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { id: enrollmentId } })
  if (!e || e.studentUserId !== studentUserId || e.status !== 'PAGA') throw new CourseError('Matrícula não encontrada.', 404)
  const existente = await prisma.courseCertificate.findUnique({ where: { enrollmentId } })
  if (existente) return existente
  const course = await prisma.course.findUnique({ where: { id: e.courseId }, select: { title: true } })
  if (!course) throw new CourseError('Curso não encontrado.', 404)
  let code = gerarCodigoCertificado()
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const existeCodigo = await prisma.courseCertificate.findUnique({ where: { code } })
    if (!existeCodigo) break
    code = gerarCodigoCertificado()
  }
  const certificado = await prisma.courseCertificate.create({
    data: { id: randomUUID(), code, courseId: e.courseId, enrollmentId, studentName: String(studentName || '').trim() || 'Aluno', courseTitle: course.title },
  })
  await prisma.courseEnrollment.update({ where: { id: e.id }, data: { certificateIssuedAt: new Date() } })
  return certificado
}

export async function getCertificatePublic(code: string) {
  const c = await prisma.courseCertificate.findUnique({ where: { code: String(code || '').toUpperCase() } })
  if (!c) throw new CourseError('Certificado não encontrado.', 404)
  return c
}

// ---------- aluno: cursos comprados (área "Meus cursos") ----------

export async function myEnrollments(studentUserId: string) {
  const enrollments = await prisma.courseEnrollment.findMany({ where: { studentUserId, status: { in: ['PAGA', 'REEMBOLSADA'] } }, orderBy: { createdAt: 'desc' } })
  return Promise.all(enrollments.map(async (e) => {
    const course = await prisma.course.findUnique({ where: { id: e.courseId }, select: { title: true } })
    const lessons = await prisma.courseLesson.findMany({ where: { courseId: e.courseId }, orderBy: { order: 'asc' } })
    const review = await prisma.courseReview.findUnique({ where: { enrollmentId: e.id } })
    return { ...e, courseTitle: course?.title || '', lessons, alreadyReviewed: !!review }
  }))
}

// ---------- repasse ao instrutor (80% por PIX, 7 dias depois da compra, CDC art. 49) ----------

export async function setInstructorPayoutInfo(userId: string, pixKey: string, pixKeyType: string) {
  const tipo = String(pixKeyType || '').toUpperCase()
  if (!['CPF', 'CNPJ', 'EMAIL', 'TELEFONE', 'EVP'].includes(tipo)) throw new CourseError('Tipo de chave PIX inválido.')
  if (!String(pixKey || '').trim()) throw new CourseError('Informe a chave PIX.')
  return prisma.courseInstructorPayoutInfo.upsert({
    where: { userId },
    create: { userId, pixKey: String(pixKey).trim(), pixKeyType: tipo },
    update: { pixKey: String(pixKey).trim(), pixKeyType: tipo, updatedAt: new Date() },
  })
}

// Rotina diária (cron): repassa o que já passou da janela de arrependimento e ainda não foi repassado.
export async function processCoursePayouts() {
  const prontos = await prisma.courseEnrollment.findMany({
    where: { status: 'PAGA', payoutStatus: 'RETIDO', payoutReleaseAt: { lte: new Date() } },
    take: 100,
  })
  let pagos = 0
  let semChavePix = 0
  for (const e of prontos) {
    // Trava otimista: só segue se ainda estiver RETIDO no instante do update (evita repassar duas vezes
    // se a rotina rodar em paralelo), igual ao padrão já usado em handleSubscriptionWebhook.
    const reservado = await prisma.courseEnrollment.updateMany({ where: { id: e.id, payoutStatus: 'RETIDO' }, data: { payoutStatus: 'LIBERADO', updatedAt: new Date() } })
    if (reservado.count !== 1) continue

    const course = await prisma.course.findUnique({ where: { id: e.courseId }, select: { instructorUserId: true } })
    const payout = course ? await prisma.courseInstructorPayoutInfo.findUnique({ where: { userId: course.instructorUserId } }) : null
    if (!course || !payout) {
      semChavePix++
      await prisma.courseEnrollment.update({ where: { id: e.id }, data: { payoutStatus: 'RETIDO', updatedAt: new Date() } }) // sem chave PIX cadastrada: tenta de novo na próxima rodada
      continue
    }
    try {
      const transfer = await call('/transfers', {
        method: 'POST',
        body: JSON.stringify({ value: Number(e.payoutAmount), pixAddressKey: payout.pixKey, pixAddressKeyType: payout.pixKeyType, description: `DentalPos - repasse de curso` }),
      })
      await prisma.courseEnrollment.update({ where: { id: e.id }, data: { payoutStatus: 'PAGO', asaasTransferId: String(transfer.id), updatedAt: new Date() } })
      pagos++
    } catch (error) {
      console.error('Falha ao repassar curso ao instrutor:', error instanceof Error ? error.message : error)
      await prisma.courseEnrollment.update({ where: { id: e.id }, data: { payoutStatus: 'RETIDO', updatedAt: new Date() } }) // tenta de novo na próxima rodada
    }
  }
  return { processados: prontos.length, pagos, semChavePix }
}
