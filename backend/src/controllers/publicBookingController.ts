import { formatPersonName } from '../lib/personName'
import { getHold } from '../services/financialHoldService'
import { activeAlerts } from '../services/receptionAlertService'
import { nextRecordNumber } from './patientController'
import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import type { AuthRequest } from '../middleware/auth'
import {
  fitsWorkBlocks,
  fitsWorkSchedule,
  getWorkBlocks,
  isAgendaBlocked,
  isRecurringBreakBlocked,
  isRecurringBreakBlockedByClock,
  listAgendaBlocks,
  listRecurringBreaks,
} from '../services/agendaAvailabilityService'
import { getDemoAccess } from '../services/demoAccessService'
import { processDueAppointmentReminders } from '../services/appointmentReminderService'

const allowedChannels = new Set(['WHATSAPP', 'SMS', 'TELEGRAM', 'MANUAL'])
const ONLINE_BOOKING_FLAG = 'ONLINE_BOOKING_SLOTS'

type OnlineSlots = Record<string, Record<string, string[]>>

function sanitizeTime(value: unknown) {
  const time = String(value || '')
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : undefined
}

async function loadOnlineBookingSettings(clinicId: string) {
  const row = await prisma.tenantFeatureFlag.findUnique({
    where: { clinicId_key: { clinicId, key: ONLINE_BOOKING_FLAG } }
  })
  const metadata = (row?.metadata || {}) as any
  const slots = metadata?.slots && typeof metadata.slots === 'object' ? metadata.slots as OnlineSlots : {}
  return { enabled: row?.enabled === true, slots }
}

function onlineTimesFor(settings: { enabled: boolean; slots: OnlineSlots }, doctorId: string, dayOfWeek: number) {
  if (!settings.enabled) return []
  const values = settings.slots?.[doctorId]?.[String(dayOfWeek)]
  if (!Array.isArray(values)) return []
  return values.map(sanitizeTime).filter((value): value is string => Boolean(value)).sort()
}

// Dias da semana em que o profissional atende, conforme a jornada cadastrada (Schedule).
// No agendamento público o dia só vale se estiver na jornada: sem jornada no dia, não há horário.
async function workingDays(clinicId: string, tenantId: string, doctorId: string) {
  const rows = await prisma.schedule.findMany({
    where: { clinicId, tenantId, doctorId },
    select: { dayOfWeek: true },
  })
  return Array.from(new Set(rows.map(row => row.dayOfWeek))).sort()
}

function normalizeChannel(value: unknown) {
  const channel = String(value || 'WHATSAPP').toUpperCase()
  return allowedChannels.has(channel) ? channel : 'WHATSAPP'
}

function parseLocalDateTime(dateISO: string, time: string) {
  const value = new Date(`${dateISO}T${time}:00-03:00`)
  return Number.isNaN(value.getTime()) ? undefined : value
}

function dayBounds(dateISO: string) {
  const start = new Date(`${dateISO}T00:00:00-03:00`)
  const end = new Date(`${dateISO}T23:59:59.999-03:00`)
  return { start, end }
}

function minutes(value: string) {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

function timeLabel(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

function reminderDates(scheduledAt: Date) {
  const booking = new Date()
  const oneDayBefore = new Date(scheduledAt)
  oneDayBefore.setDate(oneDayBefore.getDate() - 1)
  oneDayBefore.setHours(9, 0, 0, 0)

  const onDay = new Date(scheduledAt)
  onDay.setHours(Math.max(7, scheduledAt.getHours() - 2), scheduledAt.getMinutes(), 0, 0)

  return [
    { type: 'CONFIRMATION', scheduledFor: booking },
    { type: 'ONE_DAY_BEFORE', scheduledFor: oneDayBefore },
    { type: 'ON_DAY', scheduledFor: onDay },
  ].filter(item => item.type === 'CONFIRMATION' || item.scheduledFor.getTime() > booking.getTime())
}

async function demoBookingClosed(clinicId: string, res: Response) {
  const demo = await getDemoAccess(clinicId)
  if (!demo.isDemo || demo.phase === 'ACTIVE') return false

  res.status(410).json({
    code: 'DEMO_BOOKING_CLOSED',
    error:
      'O período gratuito desta clínica foi encerrado. O agendamento online está temporariamente indisponível.',
    demo,
  })
  return true
}

export async function settings(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })
    const current = await loadOnlineBookingSettings(req.user.clinicId)
    return res.json(current)
  } catch (error) {
    console.error('Erro ao carregar configuração do agendamento online:', error)
    return res.status(500).json({ error: 'Erro ao carregar horários online.' })
  }
}

export async function saveSettings(req: AuthRequest, res: Response) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autenticado.' })

    const doctors = await prisma.doctor.findMany({
      where: {
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        isActive: true
      },
      select: { id: true }
    })
    const validDoctorIds = new Set(doctors.map(item => item.id))
    const rawSlots = req.body?.slots && typeof req.body.slots === 'object' ? req.body.slots : {}
    const slots: OnlineSlots = {}

    for (const [doctorId, rawDays] of Object.entries(rawSlots as Record<string, unknown>)) {
      if (!validDoctorIds.has(doctorId) || !rawDays || typeof rawDays !== 'object') continue
      const days: Record<string, string[]> = {}

      for (const [day, rawTimes] of Object.entries(rawDays as Record<string, unknown>)) {
        const dayNumber = Number(day)
        if (!Number.isInteger(dayNumber) || dayNumber < 0 || dayNumber > 6 || !Array.isArray(rawTimes)) continue
        const times = Array.from(
          new Set(rawTimes.map(sanitizeTime).filter((value): value is string => Boolean(value)))
        ).sort()
        days[String(dayNumber)] = times
      }

      slots[doctorId] = days
    }

    const row = await prisma.tenantFeatureFlag.upsert({
      where: {
        clinicId_key: {
          clinicId: req.user.clinicId,
          key: ONLINE_BOOKING_FLAG
        }
      },
      update: {
        enabled: req.body?.enabled !== false,
        rolloutStage: 'PILOT',
        metadata: { version: 1, slots }
      },
      create: {
        clinicId: req.user.clinicId,
        tenantId: req.user.tenantId,
        key: ONLINE_BOOKING_FLAG,
        enabled: req.body?.enabled !== false,
        rolloutStage: 'PILOT',
        metadata: { version: 1, slots }
      }
    })

    return res.json({
      enabled: row.enabled,
      slots
    })
  } catch (error) {
    console.error('Erro ao salvar configuração do agendamento online:', error)
    return res.status(500).json({ error: 'Erro ao salvar horários online.' })
  }
}

export async function config(req: Request, res: Response) {
  try {
    const clinicId = String(req.params.clinicId || '')
    const clinic = await prisma.clinic.findFirst({
      where: { id: clinicId, isActive: true },
      select: { id: true, tenantId: true, name: true, displayName: true },
    })
    if (!clinic) return res.status(404).json({ error: 'Clínica não encontrada.' })
    if (await demoBookingClosed(clinicId, res)) return

    const doctors = await prisma.doctor.findMany({
      where: { clinicId: clinic.id, tenantId: clinic.tenantId, isActive: true },
      select: {
        id: true,
        cro: true,
        specialty: true,
        user: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'asc' },
    })

    // Só aparecem profissionais com horários online liberados e jornada cadastrada.
    const onlineSettings = await loadOnlineBookingSettings(clinic.id)
    const listed: Array<{ id: string; name: string; specialty: string; workDays: number[] }> = []
    for (const doctor of doctors) {
      const days = await workingDays(clinic.id, clinic.tenantId, doctor.id)
      const onlineDays = days.filter(day => onlineTimesFor(onlineSettings, doctor.id, day).length > 0)
      if (!onlineDays.length) continue
      listed.push({
        id: doctor.id,
        // cro 'AGENDA' = agenda própria (ex.: Clínica Escola), sem profissional: aparece só pelo nome da agenda.
        name: doctor.cro === 'AGENDA' ? `${doctor.user.firstName} ${doctor.user.lastName}`.trim() : `Dr(a). ${doctor.user.firstName} ${doctor.user.lastName}`.trim(),
        specialty: doctor.specialty,
        workDays: onlineDays,
      })
    }

    // WhatsApp da clínica (número do remetente padrão): usado no botão "Confirmar pelo WhatsApp" da página pública.
    const sender = await prisma.revahSender.findFirst({
      where: { clinicId: clinic.id, tenantId: clinic.tenantId, channel: 'WHATSAPP', isDefault: true, isActive: true },
      select: { address: true },
    }).catch(() => null)
    const whatsapp = String(sender?.address || '').replace(/\D/g, '')

    return res.json({
      clinic: { id: clinic.id, name: clinic.displayName || clinic.name, whatsapp: whatsapp.length >= 10 ? whatsapp : '' },
      doctors: listed,
    })
  } catch (error) {
    console.error('Erro ao carregar agendamento público:', error)
    return res.status(500).json({ error: 'Erro ao carregar agendamento online.' })
  }
}

export async function availability(req: Request, res: Response) {
  try {
    const clinicId = String(req.params.clinicId || '')
    const doctorId = String(req.query.doctorId || '')
    const dateISO = String(req.query.date || '')
    const durationMinutes = Math.max(10, Math.min(480, Number(req.query.durationMinutes || 30)))

    if (!clinicId || !doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      return res.status(400).json({ error: 'Clínica, profissional e data são obrigatórios.' })
    }

    const clinic = await prisma.clinic.findFirst({ where: { id: clinicId, isActive: true } })
    if (!clinic) return res.status(404).json({ error: 'Clínica não encontrada.' })
    if (await demoBookingClosed(clinicId, res)) return

    const doctor = await prisma.doctor.findFirst({
      where: { id: doctorId, clinicId, tenantId: clinic.tenantId, isActive: true },
    })
    if (!doctor) return res.status(404).json({ error: 'Profissional não encontrado.' })

    const date = new Date(`${dateISO}T12:00:00-03:00`)
    const dayOfWeek = date.getDay()
    const onlineSettings = await loadOnlineBookingSettings(clinicId)
    const configuredTimes = onlineTimesFor(onlineSettings, doctorId, dayOfWeek)
    const workBlocks = await getWorkBlocks(clinicId, clinic.tenantId, doctorId, dayOfWeek)
    const agendaBlocks = await listAgendaBlocks(clinicId)
    const recurringBreaks = await listRecurringBreaks(clinicId)

    const days = await workingDays(clinicId, clinic.tenantId, doctorId)
    if (!days.includes(dayOfWeek)) {
      return res.json({ dateISO, doctorId, durationMinutes, slots: [], notWorkingDay: true, workDays: days })
    }

    if (!configuredTimes.length) {
      return res.json({ dateISO, doctorId, durationMinutes, slots: [] })
    }

    const { start, end } = dayBounds(dateISO)
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId,
        tenantId: clinic.tenantId,
        doctorId,
        status: { not: 'CANCELLED' },
        scheduledAt: { gte: start, lte: end },
      },
      select: { scheduledAt: true, durationMinutes: true, status: true },
    })

    const now = Date.now()
    const slots: string[] = []

    for (const time of configuredTimes) {
      const candidate = parseLocalDateTime(dateISO, time)
      if (!candidate || candidate.getTime() <= now) continue
      if (!fitsWorkBlocks(workBlocks, minutes(time), durationMinutes)) continue

      const candidateStart = candidate.getTime()
      const candidateEnd = candidateStart + durationMinutes * 60000
      const conflict = appointments.some(item => {
        const itemStart = item.scheduledAt.getTime()
        const itemEnd = itemStart + item.durationMinutes * 60000
        return itemStart < candidateEnd && itemEnd > candidateStart
      })
      const blocked = isAgendaBlocked(
        agendaBlocks,
        doctorId,
        candidate,
        new Date(candidateEnd)
      )
      const startMinute = minutes(time)
      const recurringBlocked = isRecurringBreakBlockedByClock(
        recurringBreaks,
        doctorId,
        dayOfWeek,
        startMinute,
        startMinute + durationMinutes
      )
      if (!conflict && !blocked && !recurringBlocked) slots.push(time)
    }

    return res.json({ dateISO, doctorId, durationMinutes, slots })
  } catch (error) {
    console.error('Erro ao consultar disponibilidade pública:', error)
    return res.status(500).json({ error: 'Erro ao consultar horários disponíveis.' })
  }
}

export async function store(req: Request, res: Response) {
  try {
    const clinicId = String(req.params.clinicId || '')
    const {
      fullName,
      firstName,
      lastName,
      birthDate,
      patientPhone,
      city,
      doctorId,
      procedure,
      dateISO,
      time,
      durationMinutes: rawDuration,
      reminderChannel: rawChannel,
    } = req.body || {}

    // Agendamento simplificado: só nome completo e telefone com DDD são obrigatórios.
    const patientName = String(fullName || `${String(firstName || '').trim()} ${String(lastName || '').trim()}`).replace(/\s+/g, ' ').trim()
    if (patientName.length < 2 || !patientPhone?.trim() || !doctorId || !procedure?.trim() || !dateISO || !time) {
      return res.status(400).json({
        error: 'Nome, telefone com DDD, profissional, procedimento, data e horário são obrigatórios.'
      })
    }
    if (String(patientPhone).replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Informe o telefone/WhatsApp com DDD.' })
    }

    let parsedBirthDate: Date | null = null
    if (birthDate) {
      parsedBirthDate = new Date(`${String(birthDate)}T12:00:00-03:00`)
      if (Number.isNaN(parsedBirthDate.getTime()) || parsedBirthDate.getTime() > Date.now()) {
        return res.status(400).json({ error: 'Data de nascimento inválida.' })
      }
    }
    const cityValue = String(city || '').trim()

    const clinic = await prisma.clinic.findFirst({ where: { id: clinicId, isActive: true } })
    if (!clinic) return res.status(404).json({ error: 'Clínica não encontrada.' })
    if (await demoBookingClosed(clinicId, res)) return

    const doctor = await prisma.doctor.findFirst({
      where: { id: String(doctorId), clinicId, tenantId: clinic.tenantId, isActive: true },
    })
    if (!doctor) return res.status(404).json({ error: 'Profissional não encontrado.' })

    const scheduledAt = parseLocalDateTime(String(dateISO), String(time))
    if (!scheduledAt || scheduledAt.getTime() <= Date.now()) {
      return res.status(400).json({ error: 'Escolha um horário futuro válido.' })
    }

    const date = new Date(`${String(dateISO)}T12:00:00-03:00`)
    const days = await workingDays(clinicId, clinic.tenantId, doctor.id)
    if (!days.includes(date.getDay())) {
      return res.status(409).json({ error: 'O profissional não atende neste dia. Escolha outra data.' })
    }
    const onlineSettings = await loadOnlineBookingSettings(clinicId)
    const allowedTimes = onlineTimesFor(onlineSettings, doctor.id, date.getDay())
    if (!allowedTimes.includes(String(time))) {
      return res.status(409).json({ error: 'Este horário não está liberado para agendamento online.' })
    }

    const durationMinutes = Math.max(10, Math.min(480, Number(rawDuration || 30)))
    const withinJourney = await fitsWorkSchedule(
      clinicId,
      clinic.tenantId,
      doctor.id,
      scheduledAt,
      durationMinutes
    )
    if (!withinJourney) {
      return res.status(409).json({ error: 'Este horário não está dentro da jornada do profissional.' })
    }

    const agendaBlocks = await listAgendaBlocks(clinicId)
    if (isAgendaBlocked(
      agendaBlocks,
      doctor.id,
      scheduledAt,
      new Date(scheduledAt.getTime() + durationMinutes * 60000)
    )) {
      return res.status(409).json({ error: 'Este período está indisponível na agenda.' })
    }

    const recurringBreaks = await listRecurringBreaks(clinicId)
    if (isRecurringBreakBlocked(recurringBreaks, doctor.id, scheduledAt, durationMinutes)) {
      return res.status(409).json({
        error: 'Este horário coincide com um intervalo indisponível do profissional.'
      })
    }

    const incomingStart = scheduledAt.getTime()
    const incomingEnd = incomingStart + durationMinutes * 60000

    const possibleConflicts = await prisma.appointment.findMany({
      where: {
        clinicId,
        tenantId: clinic.tenantId,
        doctorId: doctor.id,
        status: { not: 'CANCELLED' },
        scheduledAt: {
          gte: new Date(incomingStart - 480 * 60000),
          lt: new Date(incomingEnd),
        },
      },
      select: { scheduledAt: true, durationMinutes: true },
    })

    const conflict = possibleConflicts.some(item => {
      const itemStart = item.scheduledAt.getTime()
      const itemEnd = itemStart + item.durationMinutes * 60000
      return itemStart < incomingEnd && itemEnd > incomingStart
    })
    if (conflict) return res.status(409).json({ error: 'Este horário acabou de ser ocupado. Escolha outro.' })

    const incomingDigits = String(patientPhone).replace(/\D/g, '')
    const patients = await prisma.patient.findMany({
      where: { clinicId, tenantId: clinic.tenantId, isActive: true },
      select: { id: true, phone: true, fullName: true, birthDate: true, city: true },
    })
    // Familiares dividem o telefone: só reaproveita o cadastro se o nome também for o mesmo.
    const normName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
    let patient = patients.find(row => row.phone.replace(/\D/g, '') === incomingDigits && normName(row.fullName) === normName(patientName))

    // Alerta da recepção: paciente bloqueado não marca online (mensagem neutra, sem revelar o motivo).
    if (patient) {
      const blocked = (await activeAlerts(clinicId, patient.id)).some(a => a.blockBooking)
      if (blocked) return res.status(409).json({ code: 'RECEPTION_ALERT', error: 'Não foi possível concluir este agendamento online. Entre em contato com a clínica pelo telefone ou WhatsApp.' })
    }

    if (!patient) {
      for (let attempt = 0; !patient; attempt++) {
        try {
          patient = await prisma.patient.create({
            data: {
              clinicId,
              tenantId: clinic.tenantId,
              fullName: formatPersonName(patientName),
              phone: String(patientPhone).trim(),
              recordNumber: await nextRecordNumber(clinicId),
              ...(parsedBirthDate ? { birthDate: parsedBirthDate } : {}),
              ...(cityValue ? { city: cityValue } : {}),
            },
            select: { id: true, phone: true, fullName: true, birthDate: true, city: true },
          })
        } catch (error) {
          // Cadastros simultâneos podem disputar o mesmo número: tenta o próximo.
          const code = (error as { code?: string })?.code
          if (code !== 'P2002' || attempt >= 4) throw error
        }
      }
    } else if ((!patient.birthDate && parsedBirthDate) || (!patient.city && cityValue)) {
      patient = await prisma.patient.update({
        where: { id: patient.id },
        data: {
          ...(!patient.birthDate && parsedBirthDate ? { birthDate: parsedBirthDate } : {}),
          ...(!patient.city && cityValue ? { city: cityValue } : {}),
        },
        select: { id: true, phone: true, fullName: true, birthDate: true, city: true },
      })
    }

    // Pendência financeira: já tem um horário marcado e há cobrança vencida → só depois de regularizar (sem expor valores na página pública).
    const hold = await getHold(clinicId, clinic.tenantId, patient.id).catch(() => null)
    if (hold?.blocked) {
      return res.status(409).json({ code: 'FINANCIAL_HOLD', error: 'Você já tem um horário marcado e há uma pendência financeira em aberto. Para marcar outro horário, entre em contato com a clínica para regularizar (boleto, Pix ou cartão).' })
    }

    const reminderChannel = normalizeChannel(rawChannel)
    const appointment = await prisma.$transaction(async tx => {
      const created = await tx.appointment.create({
        data: {
          clinicId,
          tenantId: clinic.tenantId,
          patientId: patient!.id,
          doctorId: doctor.id,
          userId: doctor.userId,
          procedure: String(procedure).trim(),
          nextProcedure: 'Definir após atendimento',
          room: null,
          source: 'ONLINE',
          scheduledAt,
          durationMinutes,
          status: 'CONFIRMED',
          confirmation: 'CONFIRMED',
          confirmChannel: reminderChannel,
        },
      })

      await tx.appointmentHistory.create({
        data: {
          clinicId,
          tenantId: clinic.tenantId,
          appointmentId: created.id,
          action: 'ONLINE_REQUEST',
          requestedBy: 'PATIENT',
          reason: 'Agendamento confirmado automaticamente pelo agendamento online.',
          newScheduledAt: scheduledAt,
          newStatus: 'CONFIRMED',
        },
      })

      const reminders = reminderDates(scheduledAt).map(item => ({
        clinicId,
        tenantId: clinic.tenantId,
        appointmentId: created.id,
        type: item.type,
        channel: reminderChannel,
        scheduledFor: item.scheduledFor,
      }))
      if (reminders.length) await tx.appointmentReminder.createMany({ data: reminders })

      return created
    })

    // Confirmação por WhatsApp na hora (sem esperar a rodada horária); no máximo 8 s para não segurar a resposta.
    await Promise.race([
      processDueAppointmentReminders().catch(error => console.error('Confirmação imediata do agendamento online:', error)),
      new Promise(resolve => setTimeout(resolve, 8000)),
    ])

    return res.status(201).json({
      id: appointment.id,
      status: appointment.status,
      message: 'Agendamento confirmado! Você receberá a confirmação pelo canal escolhido.',
    })
  } catch (error) {
    console.error('Erro ao criar agendamento público:', error)
    return res.status(500).json({ error: 'Não foi possível registrar a solicitação.' })
  }
}
