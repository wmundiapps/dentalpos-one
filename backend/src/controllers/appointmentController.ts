import { getHold, holdMessage } from '../services/financialHoldService'
import { activeAlerts, blockingMessage } from '../services/receptionAlertService'
import { notifyHoldScheduled } from '../services/holdScheduleNotice'
import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import {
  fitsWorkSchedule,
  getWorkBlocks,
  isAgendaBlocked,
  isRecurringBreakBlocked,
  isRecurringBreakBlockedByClock,
  listAgendaBlocks,
  listRecurringBreaks,
} from '../services/agendaAvailabilityService'

function parseDate(value: unknown) {
  if (!value) return undefined
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? undefined : date
}

const allowedReminderChannels = new Set(['WHATSAPP', 'SMS', 'EMAIL', 'TELEGRAM', 'MANUAL', 'TODOS'])

// "TODOS" = todos os canais escolhidos pela clínica para os avisos (Canais de Envio > Avisos de consulta). Padrão: WhatsApp e e-mail.
export async function reminderChannelList(clinicId: string, selected: string): Promise<string[]> {
  if (selected !== 'TODOS') return [selected]
  const row = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: 'REMINDER_CHANNELS' } } }).catch(() => null)
  const meta = (row?.metadata || {}) as { channels?: unknown }
  const list = Array.isArray(meta.channels) ? meta.channels.map(String).filter(c => ['WHATSAPP', 'SMS', 'EMAIL', 'TELEGRAM'].includes(c)) : []
  return list.length ? [...new Set(list)] : ['WHATSAPP', 'EMAIL']
}
function normalizeReminderChannel(value: unknown) {
  const channel = String(value || 'WHATSAPP').toUpperCase()
  return allowedReminderChannels.has(channel) ? channel : 'WHATSAPP'
}

function parseLocalDateTime(dateISO: string, time: string) {
  const value = new Date(`${dateISO}T${time}:00-03:00`)
  return Number.isNaN(value.getTime()) ? undefined : value
}

function dayBounds(dateISO: string) {
  return {
    start: new Date(`${dateISO}T00:00:00-03:00`),
    end: new Date(`${dateISO}T23:59:59.999-03:00`)
  }
}

function timeMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function timeLabel(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

type ReminderSelection = { onBooking: boolean; oneDayBefore: boolean; onDay: boolean }

function normalizeReminderSelection(value: unknown): ReminderSelection {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return {
    onBooking: source.onBooking !== false,
    oneDayBefore: source.oneDayBefore !== false,
    onDay: source.onDay !== false
  }
}

function reminderDates(scheduledAt: Date, selection: ReminderSelection = { onBooking: true, oneDayBefore: true, onDay: true }) {
  const booking = new Date()
  const oneDayBefore = new Date(scheduledAt)
  oneDayBefore.setDate(oneDayBefore.getDate() - 1)
  oneDayBefore.setHours(9, 0, 0, 0)
  const onDay = new Date(scheduledAt)
  onDay.setHours(Math.max(7, scheduledAt.getHours() - 2), scheduledAt.getMinutes(), 0, 0)
  return [
    selection.onBooking ? { type: 'ON_BOOKING', scheduledFor: booking } : null,
    selection.oneDayBefore ? { type: 'ONE_DAY_BEFORE', scheduledFor: oneDayBefore } : null,
    selection.onDay ? { type: 'ON_DAY', scheduledFor: onDay } : null
  ].filter((item): item is { type: string; scheduledFor: Date } => Boolean(item) && (item!.type === 'ON_BOOKING' || item!.scheduledFor.getTime() > booking.getTime()))
}

function selectionFromReminderTypes(types: string[]): ReminderSelection {
  const set = new Set(types)
  return {
    onBooking: set.has('ON_BOOKING'),
    oneDayBefore: set.has('ONE_DAY_BEFORE'),
    onDay: set.has('ON_DAY')
  }
}

const includeDetails = {
  patient: true,
  doctor: { include: { user: true } },
  history: { orderBy: { createdAt: 'desc' as const }, include: { actor: { select: { id: true, firstName: true, lastName: true, email: true } } } },
  reminders: { orderBy: { scheduledFor: 'asc' as const } }
}

// Quantos atendimentos podem se sobrepor para o mesmo profissional (padrão 2: encaixe quando o dentista precisar).
const MAX_PER_SLOT = Math.max(1, Math.floor(Number(process.env.APPOINTMENT_MAX_PER_SLOT) || 2))
function overCapacity(items: Array<{ scheduledAt: Date; durationMinutes: number }>, start: number, end: number) {
  const overlapping = items.filter(item => {
    const itemStart = item.scheduledAt.getTime()
    return itemStart < end && itemStart + item.durationMinutes * 60000 > start
  })
  // Só os inícios dentro da janela mudam a contagem de sobreposição.
  const points = [start, ...overlapping.map(item => item.scheduledAt.getTime()).filter(t => t > start && t < end)]
  return points.some(t => overlapping.filter(item => item.scheduledAt.getTime() <= t && item.scheduledAt.getTime() + item.durationMinutes * 60000 > t).length + 1 > MAX_PER_SLOT)
}

export async function index(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const dateFrom = parseDate(req.query.dateFrom)
    const dateTo = parseDate(req.query.dateTo)
    const doctorId = req.query.doctorId ? String(req.query.doctorId) : undefined
    const status = req.query.status ? String(req.query.status) : undefined

    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        ...(doctorId ? { doctorId } : {}),
        ...(status ? { status } : {}),
        ...(dateFrom || dateTo ? { scheduledAt: { ...(dateFrom ? { gte: dateFrom } : {}), ...(dateTo ? { lte: dateTo } : {}) } } : {})
      },
      include: includeDetails,
      orderBy: { scheduledAt: 'asc' }
    })

    return res.status(200).json(appointments)
  } catch (error) {
    console.error('Erro ao listar agendamentos:', error)
    return res.status(500).json({ error: 'Erro ao listar agendamentos.' })
  }
}

export async function availability(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })

    const doctorId = String(req.query.doctorId || '')
    const dateISO = String(req.query.date || '')
    const durationMinutes = Math.max(10, Math.min(480, Number(req.query.durationMinutes || 30)))
    const excludeAppointmentId = req.query.excludeAppointmentId ? String(req.query.excludeAppointmentId) : undefined

    if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      return res.status(400).json({ error: 'Profissional e data são obrigatórios.' })
    }

    const doctor = await prisma.doctor.findFirst({
      where: {
        id: doctorId,
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        isActive: true
      }
    })
    if (!doctor) return res.status(404).json({ error: 'Profissional não encontrado.' })

    const date = new Date(`${dateISO}T12:00:00-03:00`)
    const dayOfWeek = date.getDay()
    const blocks = await getWorkBlocks(
      req.user.clinicId,
      req.user.tenantId,
      doctorId,
      dayOfWeek
    )
    const agendaBlocks = await listAgendaBlocks(req.user.clinicId)
    const recurringBreaks = await listRecurringBreaks(req.user.clinicId)

    const { start, end } = dayBounds(dateISO)
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        doctorId,
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
        status: { not: 'CANCELLED' },
        scheduledAt: { gte: start, lte: end }
      },
      select: { scheduledAt: true, durationMinutes: true }
    })

    const now = Date.now()
    const slots: string[] = []

    for (const block of blocks) {
      const blockStart = timeMinutes(block.startTime)
      const blockEnd = timeMinutes(block.endTime)
      const step = Math.max(10, block.step || 30)

      for (let cursor = blockStart; cursor + durationMinutes <= blockEnd; cursor += step) {
        const time = timeLabel(cursor)
        const candidate = parseLocalDateTime(dateISO, time)
        if (!candidate || candidate.getTime() <= now) continue

        const candidateStart = candidate.getTime()
        const candidateEnd = candidateStart + durationMinutes * 60000
        const conflict = overCapacity(appointments, candidateStart, candidateEnd)
        const blocked = isAgendaBlocked(
          agendaBlocks,
          doctorId,
          candidate,
          new Date(candidateEnd)
        )
        const recurringBlocked = isRecurringBreakBlockedByClock(
          recurringBreaks,
          doctorId,
          dayOfWeek,
          cursor,
          cursor + durationMinutes
        )

        if (!conflict && !blocked && !recurringBlocked) slots.push(time)
      }
    }

    return res.json({ doctorId, dateISO, durationMinutes, slots })
  } catch (error) {
    console.error('Erro ao consultar disponibilidade interna:', error)
    return res.status(500).json({ error: 'Erro ao consultar horários disponíveis.' })
  }
}

export async function show(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const id = String(req.params.id)
    const appointment = await prisma.appointment.findFirst({
      where: { id, clinicId: req.user.clinicId, tenantId: req.user.tenantId },
      include: includeDetails
    })
    if (!appointment) return res.status(404).json({ error: 'Agendamento não encontrado.' })
    return res.status(200).json(appointment)
  } catch (error) {
    console.error('Erro ao buscar agendamento:', error)
    return res.status(500).json({ error: 'Erro ao buscar agendamento.' })
  }
}

export async function store(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const { evolutionId, patientId, doctorId, procedure, nextProcedure, scheduledAt, room, notes, source, budgetId, reminderChannel } = req.body
    if (!patientId || !doctorId || !procedure || !scheduledAt) {
      return res.status(400).json({ error: 'Paciente, profissional, procedimento e data/hora são obrigatórios.' })
    }
    const when = parseDate(scheduledAt)
    if (!when) return res.status(400).json({ error: 'Data/hora inválida.' })
    const parsedDuration = Number(req.body.durationMinutes ?? 30)
    if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 480) {
      return res.status(400).json({ error: 'Duração do agendamento inválida.' })
    }
    const durationMinutes = Math.round(parsedDuration)
    const normalizedReminderChannel = normalizeReminderChannel(reminderChannel)
    const channelList = await reminderChannelList(req.user.clinicId, normalizedReminderChannel)
    const reminderSelection = normalizeReminderSelection(req.body.reminders)

    const [patient, doctor] = await Promise.all([
      prisma.patient.findFirst({ where: { id: String(patientId), clinicId: req.user.clinicId, tenantId: req.user.tenantId, isActive: true } }),
      prisma.doctor.findFirst({ where: { id: String(doctorId), clinicId: req.user.clinicId, tenantId: req.user.tenantId, isActive: true } })
    ])
    if (!patient) return res.status(404).json({ error: 'Paciente não pertence à clínica atual.' })
    if (!doctor) return res.status(404).json({ error: 'Profissional não pertence à clínica atual.' })

    if (when.getTime() < Date.now()) {
      return res.status(400).json({ error: 'Não é permitido criar agendamento em data ou horário retroativo.' })
    }

    // Alerta da recepção (devedor, sumiu, confusão): bloqueia novo horário até a gestão encerrar o alerta na ficha.
    const recAlerts = await activeAlerts(req.user.clinicId, patient.id)
    const recMsg = blockingMessage(recAlerts)
    if (recMsg) return res.status(409).json({ code: 'RECEPTION_ALERT', error: recMsg })

    // Pendência financeira: 1 horário é permitido com aviso; o seguinte pede regularizar ou "Agendar mesmo assim"
    // (qualquer usuário da agenda; fica na auditoria e o gestor é avisado por e-mail).
    const hold = await getHold(req.user.clinicId, req.user.tenantId, patient.id).catch(() => null)
    let overridden = false
    if (hold?.blocked) {
      const scheduleAnyway = req.body?.scheduleAnyway === true || (req.body?.overrideFinancialHold === true && req.user.role === 'ADMIN')
      if (!scheduleAnyway) return res.status(409).json({ code: 'FINANCIAL_HOLD', error: holdMessage(hold), hold, canScheduleAnyway: true })
      overridden = true
      await writeAudit({ clinicId: req.user.clinicId, tenantId: req.user.tenantId, actorId: req.user.id, module: 'agenda', action: 'FINANCIAL_HOLD_OVERRIDE', entityType: 'Patient', entityId: patient.id, summary: `Agendamento feito com pendência financeira em aberto ("Agendar mesmo assim")${String(req.body?.overrideReason || '').trim() ? `: ${String(req.body.overrideReason).trim().slice(0, 200)}` : '.'}` }).catch((e: unknown) => console.error(e))
    }

    const assistantId = req.body.assistantId ? String(req.body.assistantId) : null
    if (assistantId && !(await isValidAssistant(req.user.clinicId, req.user.tenantId, assistantId))) {
      return res.status(404).json({ error: 'Auxiliar não pertence à clínica atual.' })
    }

    const withinJourney = await fitsWorkSchedule(
      req.user.clinicId,
      req.user.tenantId,
      doctor.id,
      when,
      durationMinutes
    )
    if (!withinJourney) {
      return res.status(409).json({
        error: 'Horário fora da jornada configurada do profissional ou fora da grade de intervalos.'
      })
    }

    const agendaBlocks = await listAgendaBlocks(req.user.clinicId)
    if (isAgendaBlocked(
      agendaBlocks,
      doctor.id,
      when,
      new Date(when.getTime() + durationMinutes * 60000)
    )) {
      return res.status(409).json({ error: 'A agenda está bloqueada neste período.' })
    }

    const recurringBreaks = await listRecurringBreaks(req.user.clinicId)
    if (isRecurringBreakBlocked(recurringBreaks, doctor.id, when, durationMinutes)) {
      return res.status(409).json({
        error: 'Este horário coincide com um intervalo fixo da jornada do profissional.'
      })
    }

    const incomingStart = when.getTime()
    const incomingEnd = incomingStart + durationMinutes * 60000
    const possibleConflicts = await prisma.appointment.findMany({
      where: {
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        doctorId: doctor.id,
        status: { not: 'CANCELLED' },
        scheduledAt: {
          gte: new Date(incomingStart - 480 * 60000),
          lt: new Date(incomingEnd)
        }
      },
      select: { id: true, scheduledAt: true, durationMinutes: true }
    })
    if (overCapacity(possibleConflicts, incomingStart, incomingEnd)) {
      return res.status(409).json({ error: `Este profissional já tem ${MAX_PER_SLOT} agendamento(s) neste horário.` })
    }

    const appointment = await prisma.$transaction(async tx => {
      const created = await tx.appointment.create({
        data: {
          clinicId: req.user!.clinicId,
          tenantId: req.user!.tenantId,
          patientId: patient.id,
          doctorId: doctor.id,
          userId: req.user!.id,
          procedure: String(procedure),
          nextProcedure: nextProcedure ? String(nextProcedure) : null,
          room: room ? String(room) : null,
          notes: notes ? String(notes) : null,
          source: source ? String(source) : 'INTERNAL',
          scheduledAt: when,
          durationMinutes,
          status: 'SCHEDULED',
          confirmation: 'PENDING',
          confirmChannel: normalizedReminderChannel === 'TODOS' ? 'WHATSAPP' : normalizedReminderChannel,
          assistantId,
          budgetId: budgetId ? String(budgetId) : null
        }
      })
      await tx.appointmentHistory.create({
        data: {
          clinicId: req.user!.clinicId,
          tenantId: req.user!.tenantId,
          appointmentId: created.id,
          actorId: req.user!.id,
          action: 'CREATED',
          newScheduledAt: when,
          newStatus: created.status
        }
      })
      const reminders = reminderDates(when, reminderSelection).flatMap(item => channelList.map(channel => ({
        clinicId: req.user!.clinicId,
        tenantId: req.user!.tenantId,
        appointmentId: created.id,
        type: item.type,
        channel,
        scheduledFor: item.scheduledFor
      })))
      if (reminders.length) await tx.appointmentReminder.createMany({ data: reminders })
      return created
    })

    await writeAudit({
      clinicId: req.user.clinicId,
      tenantId: req.user.tenantId,
      actorId: req.user.id,
      module: 'agenda',
      action: 'create',
      entityType: 'Appointment',
      entityId: appointment.id,
      summary: `Agendamento criado para ${patient.fullName}`,
      afterData: appointment,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    })

    // Gestor avisado por e-mail: paciente com pendência foi agendado (regularizou ou não). Sem esperar, sem derrubar o agendamento.
    const stillPending = !!hold?.hasPending
    const regularizedNow = !stillPending && req.body?.holdWasShown === true
    if (stillPending || regularizedNow) {
      void notifyHoldScheduled({ clinicId: req.user.clinicId, tenantId: req.user.tenantId, actorId: req.user.id, patientId: patient.id, doctorId: doctor.id, procedure: String(procedure), scheduledAt: when, regularized: regularizedNow, hold: hold || null, overridden })
    }

    if (evolutionId) await prisma.clinicalEvolution.updateMany({ where: { id: String(evolutionId), clinicId: req.user!.clinicId, patientId: patient.id }, data: { nextAppointmentCreated: true, appointmentId: appointment.id } }).catch(() => undefined)
    const full = await prisma.appointment.findUnique({ where: { id: appointment.id }, include: includeDetails })
    return res.status(201).json(full)
  } catch (error) {
    console.error('Erro ao criar agendamento:', error)
    return res.status(500).json({ error: 'Erro ao criar agendamento.' })
  }
}

export async function update(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const id = String(req.params.id)
    const existing = await prisma.appointment.findFirst({
      where: { id, clinicId: req.user.clinicId, tenantId: req.user.tenantId },
      include: { reminders: { orderBy: { scheduledFor: 'asc' } } }
    })
    if (!existing) return res.status(404).json({ error: 'Agendamento não encontrado.' })

    const newScheduledAt = req.body.scheduledAt ? parseDate(req.body.scheduledAt) : existing.scheduledAt
    if (!newScheduledAt) return res.status(400).json({ error: 'Data/hora inválida.' })
    // "Desmarcado" é um cancelamento marcado em confirmation: o horário é liberado e o paciente entra na lista de quem precisa reagendar.
    const wantUnscheduled = String(req.body.status || '') === 'UNSCHEDULED'
    const wasUnscheduled = existing.status === 'CANCELLED' && existing.confirmation === 'UNSCHEDULED'
    const newStatus = wantUnscheduled ? 'CANCELLED' : req.body.status ? String(req.body.status) : existing.status
    const normalizedReminderChannel = normalizeReminderChannel(req.body.reminderChannel || existing.confirmChannel || 'WHATSAPP')
    const channelList = await reminderChannelList(req.user.clinicId, normalizedReminderChannel)
    const reminderSelectionProvided = req.body.reminders && typeof req.body.reminders === 'object'
    const lifecycleTypes = ['ON_BOOKING', 'ONE_DAY_BEFORE', 'ON_DAY']
    const pendingReminderTypes = existing.reminders.filter(item => item.status === 'PENDING').map(item => item.type).filter(type => lifecycleTypes.includes(type))
    const sentReminderTypes = existing.reminders.filter(item => item.status === 'SENT').map(item => item.type).filter(type => lifecycleTypes.includes(type))
    const knownReminderTypes = existing.reminders.map(item => item.type).filter(type => lifecycleTypes.includes(type))
    const reminderSelection = reminderSelectionProvided
      ? normalizeReminderSelection(req.body.reminders)
      : selectionFromReminderTypes(pendingReminderTypes)
    const parsedDuration = req.body.durationMinutes !== undefined ? Number(req.body.durationMinutes) : existing.durationMinutes
    if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 480) {
      return res.status(400).json({ error: 'Duração do agendamento inválida.' })
    }
    const newDurationMinutes = Math.round(parsedDuration)
    // Troca de profissional (o paciente passa a ser atendido por outro dentista).
    let newDoctorId = existing.doctorId
    if (req.body.doctorId !== undefined && String(req.body.doctorId || '') && String(req.body.doctorId) !== existing.doctorId) {
      const doc = await prisma.doctor.findFirst({ where: { id: String(req.body.doctorId), clinicId: req.user.clinicId, tenantId: req.user.tenantId, isActive: true }, select: { id: true } })
      if (!doc) return res.status(404).json({ error: 'Profissional não encontrado na clínica atual.' })
      newDoctorId = doc.id
    }
    const changedDoctor = newDoctorId !== existing.doctorId
    const changedSchedule = newScheduledAt.getTime() !== existing.scheduledAt.getTime()
    const changedDuration = newDurationMinutes !== existing.durationMinutes
    const changedStatus = newStatus !== existing.status || (newStatus === 'CANCELLED' && wantUnscheduled !== wasUnscheduled)
    let newAssistantId = existing.assistantId
    if (req.body.assistantId !== undefined) {
      newAssistantId = req.body.assistantId ? String(req.body.assistantId) : null
      if (newAssistantId && newAssistantId !== existing.assistantId && !(await isValidAssistant(req.user.clinicId, req.user.tenantId, newAssistantId))) {
        return res.status(404).json({ error: 'Auxiliar não pertence à clínica atual.' })
      }
    }
    if ((changedSchedule || changedDuration || changedStatus || changedDoctor) && !String(req.body.reason || '').trim()) {
      return res.status(400).json({ error: 'Informe o motivo da remarcação, cancelamento, falta ou alteração.' })
    }

    if (changedSchedule && newScheduledAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'Não é permitido remarcar para data ou horário retroativo.' })
    }

    if ((changedSchedule || changedDuration || changedDoctor) && newStatus !== 'CANCELLED') {
      const withinJourney = await fitsWorkSchedule(
        req.user.clinicId,
        req.user.tenantId,
        newDoctorId,
        newScheduledAt,
        newDurationMinutes
      )
      if (!withinJourney) {
        return res.status(409).json({
          error: 'Horário fora da jornada configurada do profissional ou fora da grade de intervalos.'
        })
      }

      const agendaBlocks = await listAgendaBlocks(req.user.clinicId)
      if (isAgendaBlocked(
        agendaBlocks,
        newDoctorId,
        newScheduledAt,
        new Date(newScheduledAt.getTime() + newDurationMinutes * 60000)
      )) {
        return res.status(409).json({ error: 'A agenda está bloqueada neste período.' })
      }

      const recurringBreaks = await listRecurringBreaks(req.user.clinicId)
      if (isRecurringBreakBlocked(
        recurringBreaks,
        newDoctorId,
        newScheduledAt,
        newDurationMinutes
      )) {
        return res.status(409).json({
          error: 'Este horário coincide com um intervalo fixo da jornada do profissional.'
        })
      }

      const incomingStart = newScheduledAt.getTime()
      const incomingEnd = incomingStart + newDurationMinutes * 60000
      const possibleConflicts = await prisma.appointment.findMany({
        where: {
          id: { not: id },
          clinicId: req.user.clinicId,
          tenantId: req.user.tenantId,
          doctorId: newDoctorId,
          status: { not: 'CANCELLED' },
          scheduledAt: {
            gte: new Date(incomingStart - 480 * 60000),
            lt: new Date(incomingEnd)
          }
        },
        select: { id: true, scheduledAt: true, durationMinutes: true }
      })
      if (overCapacity(possibleConflicts, incomingStart, incomingEnd)) {
        return res.status(409).json({ error: `Este profissional já tem ${MAX_PER_SLOT} agendamento(s) neste horário.` })
      }
    }

    const appointment = await prisma.$transaction(async tx => {
      const updated = await tx.appointment.update({
        where: { id },
        data: {
          doctorId: newDoctorId,
          scheduledAt: newScheduledAt,
          durationMinutes: newDurationMinutes,
          status: newStatus,
          confirmation: newStatus === 'CONFIRMED' ? 'CONFIRMED' : newStatus === 'CANCELLED' ? (wantUnscheduled ? 'UNSCHEDULED' : 'CANCELLED') : ['CANCELLED', 'UNSCHEDULED'].includes(existing.confirmation || '') ? 'PENDING' : existing.confirmation,
          confirmChannel: normalizedReminderChannel === 'TODOS' ? 'WHATSAPP' : normalizedReminderChannel,
          procedure: req.body.procedure !== undefined ? String(req.body.procedure) : existing.procedure,
          nextProcedure: req.body.nextProcedure !== undefined ? String(req.body.nextProcedure || '') || null : existing.nextProcedure,
          room: req.body.room !== undefined ? String(req.body.room || '') || null : existing.room,
          assistantId: newAssistantId,
          notes: req.body.notes !== undefined ? String(req.body.notes || '') || null : existing.notes
        }
      })
      if (changedSchedule || changedStatus || req.body.reason) {
        const action = newStatus === 'CANCELLED' ? (wantUnscheduled ? 'UNSCHEDULED' : 'CANCELLED') : newStatus === 'NO_SHOW' ? 'NO_SHOW' : changedSchedule ? 'RESCHEDULED' : 'UPDATED'
        await tx.appointmentHistory.create({
          data: {
            clinicId: req.user!.clinicId,
            tenantId: req.user!.tenantId,
            appointmentId: id,
            actorId: req.user!.id,
            action,
            requestedBy: req.body.requestedBy ? String(req.body.requestedBy) : null,
            reason: req.body.reason ? String(req.body.reason) : null,
            previousScheduledAt: existing.scheduledAt,
            newScheduledAt,
            previousStatus: existing.status,
            newStatus
          }
        })
      }
      if ((changedSchedule || reminderSelectionProvided) && newStatus !== 'CANCELLED') {
        await tx.appointmentReminder.updateMany({
          where: { appointmentId: id, status: 'PENDING' },
          data: { status: 'CANCELLED' }
        })
        const reminders = reminderDates(newScheduledAt, reminderSelection)
          .filter(item => {
            if (changedSchedule) {
              if (pendingReminderTypes.includes(item.type)) return true
              return reminderSelectionProvided && !knownReminderTypes.includes(item.type) && !sentReminderTypes.includes(item.type)
            }
            return !sentReminderTypes.includes(item.type)
          })
          .flatMap(item => channelList.map(channel => ({
            clinicId: req.user!.clinicId,
            tenantId: req.user!.tenantId,
            appointmentId: id,
            type: item.type,
            channel,
            scheduledFor: item.scheduledFor
          })))
        if (reminders.length) await tx.appointmentReminder.createMany({ data: reminders })
      } else if (req.body.reminderChannel && newStatus !== 'CANCELLED') {
        // Troca de canal: cada lembrete pendente passa a ser enviado em todos os canais escolhidos.
        const pending = await tx.appointmentReminder.findMany({ where: { appointmentId: id, status: 'PENDING' } })
        if (pending.length) {
          await tx.appointmentReminder.deleteMany({ where: { appointmentId: id, status: 'PENDING' } })
          await tx.appointmentReminder.createMany({ data: pending.flatMap(p => channelList.map(channel => ({ clinicId: p.clinicId, tenantId: p.tenantId, appointmentId: id, type: p.type, channel, scheduledFor: p.scheduledFor }))) })
        }
      }
      if (changedStatus && newStatus === 'CONFIRMED') {
        await tx.appointmentReminder.createMany({
          data: channelList.map(channel => ({
            clinicId: req.user!.clinicId,
            tenantId: req.user!.tenantId,
            appointmentId: id,
            type: 'CONFIRMATION',
            channel,
            scheduledFor: new Date()
          }))
        })
      }
      if (changedStatus && ['CANCELLED', 'NO_SHOW'].includes(newStatus)) {
        await tx.appointmentReminder.updateMany({
          where: { appointmentId: id, status: 'PENDING' },
          data: { status: 'CANCELLED' }
        })
      }
      return updated
    })

    await writeAudit({
      clinicId: req.user.clinicId,
      tenantId: req.user.tenantId,
      actorId: req.user.id,
      module: 'agenda',
      action: changedSchedule ? 'reschedule' : changedStatus ? 'status-change' : 'edit',
      entityType: 'Appointment',
      entityId: id,
      summary: String(req.body.reason || 'Agendamento alterado'),
      beforeData: existing,
      afterData: appointment,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    })

    const full = await prisma.appointment.findUnique({ where: { id }, include: includeDetails })
    return res.status(200).json(full)
  } catch (error) {
    console.error('Erro ao atualizar agendamento:', error)
    return res.status(500).json({ error: 'Erro ao atualizar agendamento.' })
  }
}

export async function remove(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const id = String(req.params.id)
    const reason = String(req.body?.reason || '').trim()
    if (!reason) return res.status(400).json({ error: 'Informe o motivo do cancelamento.' })
    const unscheduled = req.body?.unscheduled === true
    const existing = await prisma.appointment.findFirst({
      where: { id, clinicId: req.user.clinicId, tenantId: req.user.tenantId },
      include: { reminders: { orderBy: { scheduledFor: 'asc' } } }
    })
    if (!existing) return res.status(404).json({ error: 'Agendamento não encontrado.' })

    const appointment = await prisma.$transaction(async tx => {
      const updated = await tx.appointment.update({ where: { id }, data: { status: 'CANCELLED', ...(unscheduled ? { confirmation: 'UNSCHEDULED' } : {}) } })
      await tx.appointmentHistory.create({
        data: {
          clinicId: req.user!.clinicId,
          tenantId: req.user!.tenantId,
          appointmentId: id,
          actorId: req.user!.id,
          action: unscheduled ? 'UNSCHEDULED' : 'CANCELLED',
          requestedBy: req.body?.requestedBy ? String(req.body.requestedBy) : 'CLINIC',
          reason,
          previousScheduledAt: existing.scheduledAt,
          newScheduledAt: existing.scheduledAt,
          previousStatus: existing.status,
          newStatus: 'CANCELLED'
        }
      })
      await tx.appointmentReminder.updateMany({ where: { appointmentId: id, status: 'PENDING' }, data: { status: 'CANCELLED' } })
      return updated
    })

    await writeAudit({
      clinicId: req.user.clinicId,
      tenantId: req.user.tenantId,
      actorId: req.user.id,
      module: 'agenda',
      action: 'cancel',
      entityType: 'Appointment',
      entityId: id,
      summary: reason,
      beforeData: existing,
      afterData: appointment,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    })

    return res.status(200).json({ message: 'Agendamento cancelado e preservado no histórico.', appointment })
  } catch (error) {
    console.error('Erro ao cancelar agendamento:', error)
    return res.status(500).json({ error: 'Erro ao cancelar agendamento.' })
  }
}


// Painel de atendimentos: recepção confirma chegada; sala/atendimento/fim. Cada ação altera só este agendamento
// (portanto só a fila do consultório dele), sem revalidar horário nem exigir motivo.
const FLOW_ACTIONS: Record<string, { to: string; from: string[] }> = {
  ARRIVED: { to: 'WAITING', from: ['SCHEDULED', 'CONFIRMED', 'NO_SHOW'] },
  // Desfaz uma chegada marcada por engano (ex.: reconhecimento facial errado).
  UNDO_ARRIVAL: { to: 'SCHEDULED', from: ['WAITING'] },
  PREPARE_ROOM: { to: 'ROOM_PREPARATION', from: ['WAITING'] },
  START: { to: 'IN_PROGRESS', from: ['WAITING', 'ROOM_PREPARATION'] },
  FINISH: { to: 'COMPLETED', from: ['IN_PROGRESS'] },
  // Agenda: recepção confirma que o paciente compareceu (também corrige uma falta marcada por engano).
  ATTENDED: { to: 'COMPLETED', from: ['SCHEDULED', 'CONFIRMED', 'WAITING', 'ROOM_PREPARATION', 'IN_PROGRESS', 'NO_SHOW'] },
  // Agenda: marca a falta direto, sem passar pelo formulário (o paciente não veio).
  NO_SHOW: { to: 'NO_SHOW', from: ['SCHEDULED', 'CONFIRMED', 'WAITING', 'ROOM_PREPARATION'] }
}

export async function flowAction(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const id = String(req.params.id)
    const action = FLOW_ACTIONS[String(req.body?.action || '')]
    if (!action) return res.status(400).json({ error: 'Ação inválida.' })
    const existing = await prisma.appointment.findFirst({ where: { id, clinicId: req.user.clinicId, tenantId: req.user.tenantId } })
    if (!existing) return res.status(404).json({ error: 'Agendamento não encontrado.' })
    if (existing.status === action.to) return res.status(200).json(existing)
    if (!action.from.includes(existing.status)) {
      return res.status(409).json({ error: 'Este paciente não está na etapa anterior a esta ação. Atualize o painel.' })
    }
    const now = new Date()
    const appointment = await prisma.$transaction(async tx => {
      const updated = await tx.appointment.update({
        where: { id },
        data: {
          status: action.to,
          ...(action.to === 'IN_PROGRESS' ? { startedAt: now } : {}),
          ...(action.to === 'COMPLETED' ? { endedAt: now, ...(existing.startedAt ? {} : { startedAt: now }) } : {})
        }
      })
      await tx.appointmentHistory.create({
        data: {
          clinicId: req.user!.clinicId,
          tenantId: req.user!.tenantId,
          appointmentId: id,
          actorId: req.user!.id,
          action: action.to === 'NO_SHOW' ? 'NO_SHOW' : 'UPDATED',
          reason: `Painel de atendimentos: ${action.to}`,
          previousScheduledAt: existing.scheduledAt,
          newScheduledAt: existing.scheduledAt,
          previousStatus: existing.status,
          newStatus: action.to
        }
      })
      if (action.to === 'NO_SHOW') await tx.appointmentReminder.updateMany({ where: { appointmentId: id, status: 'PENDING' }, data: { status: 'CANCELLED' } })
      return updated
    })
    return res.status(200).json(appointment)
  } catch (error) {
    console.error('Erro na ação do painel de atendimentos:', error)
    return res.status(500).json({ error: 'Erro ao atualizar o atendimento.' })
  }
}


// Auxiliar (ASB/TSB) cadastrado na Equipe da clínica.
async function isValidAssistant(clinicId: string, tenantId: string, id: string) {
  const member = await prisma.teamMember.findFirst({ where: { id, clinicId, tenantId, isActive: true, role: { in: ['ASB', 'TSB'] } }, select: { id: true } })
  return Boolean(member)
}

// Canais usados nos avisos de consulta quando o agendamento escolhe "Todos os canais".
export async function getReminderChannels(req: AuthRequest, res: Response) {
  const list = await reminderChannelList(req.user!.clinicId, 'TODOS')
  return res.json({ channels: list })
}
export async function saveReminderChannels(req: AuthRequest, res: Response) {
  const channels: string[] = [...new Set<string>((Array.isArray(req.body?.channels) ? req.body.channels : []).map(String))].filter(c => ['WHATSAPP', 'SMS', 'EMAIL', 'TELEGRAM'].includes(c))
  if (!channels.length) return res.status(400).json({ error: 'Escolha pelo menos um canal.' })
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId: req.user!.clinicId, key: 'REMINDER_CHANNELS' } },
    update: { enabled: true, metadata: { channels } },
    create: { clinicId: req.user!.clinicId, tenantId: req.user!.tenantId, key: 'REMINDER_CHANNELS', enabled: true, rolloutStage: 'GA', metadata: { channels } }
  })
  return res.json({ channels })
}
