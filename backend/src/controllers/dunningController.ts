import { Response } from 'express'
import { prisma } from '../lib/prisma'
import { AuthRequest } from '../middleware/auth'
import { writeAudit } from '../services/auditService'
import { ContactError, previewContact, sendContact } from '../services/contactNowService'
import { sendDunningReport } from '../services/dunningReportService'
import { brtDay, dunningCandidates, dunningMessage, DUNNING_CHANNELS, effectiveChannels, loadDunningSettings, multiChannelReady, saveDunningSettings } from '../services/dunningService'

const ctx = (req: AuthRequest) => {
  if (!req.user) throw new Error('Não autenticado.')
  return { clinicId: req.user.clinicId, tenantId: req.user.tenantId, userId: req.user.id }
}

// Configuração, prévia do que sairia hoje e últimos avisos. Tolerante: sem a tabela criada no banco, avisa em vez de falhar.
export async function show(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = ctx(req)
    const settings = await loadDunningSettings(clinicId)
    let ready = true
    let preview: Array<{ patientName: string; stage: string; daysOverdue: number; amount: number; channels: string[]; missingContact: string[] }> = []
    const multiReady = await multiChannelReady().catch(() => false)
    const active = effectiveChannels(settings, multiReady)
    let recent: unknown[] = []
    try {
      const candidates = await dunningCandidates(clinicId, tenantId, { ...settings, enabled: true, since: settings.since || brtDay(new Date()) }, new Date(), active, multiReady)
      preview = candidates.slice(0, 200).map(c => ({ patientName: c.patientName, stage: c.stage, daysOverdue: c.daysOverdue, amount: c.amount, channels: c.channels, missingContact: c.channels.filter(ch => (ch === 'EMAIL' ? !c.email : !c.phone)) }))
      recent = await prisma.dunningNotice.findMany({ where: { clinicId }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, stage: true, channel: true, status: true, sentAt: true, errorMessage: true, createdAt: true, patientId: true } })
    } catch { ready = false }
    const [patientsActive, patientsPaused] = await Promise.all([prisma.patientDunning.count({ where: { clinicId, status: 'ACTIVE' } }), prisma.patientDunning.count({ where: { clinicId, status: 'PAUSED' } })]).catch(() => [0, 0])
    return res.json({
      ...settings, patientsActive, patientsPaused, ready, multiReady, activeChannels: active, channelOptions: DUNNING_CHANNELS, preview, recent,
      example: dunningMessage('D3', { patientName: 'Maria Souza', clinicName: 'Sua Clínica', amount: 350, dueISO: brtDay(new Date(Date.now() - 3 * 86400000)), daysOverdue: 3 }),
      exampleLegal: dunningMessage('LEGAL', { patientName: 'Maria Souza', clinicName: 'Sua Clínica', amount: 350, dueISO: brtDay(new Date(Date.now() - 31 * 86400000)), daysOverdue: 31 })
    })
  } catch (error) {
    console.error('Erro ao carregar a régua de cobrança:', error)
    return res.status(500).json({ error: 'Erro ao carregar a régua de cobrança.' })
  }
}

export async function updateSettings(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, userId } = ctx(req)
    const current = await loadDunningSettings(clinicId)
    const b = req.body || {}
    const next = { ...current }
    if (typeof b.includeOlder === 'boolean') next.includeOlder = b.includeOlder
    if (typeof b.financeEmails === 'string') {
      const list = b.financeEmails.split(/[\s,;]+/).map((e: string) => e.trim().toLowerCase()).filter(Boolean)
      const badMail = list.find((e: string) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      if (badMail) return res.status(400).json({ error: `E-mail inválido: ${badMail}` })
      next.financeEmails = [...new Set(list)].join(', ')
    }
    if (typeof b.onlyWithCharge === 'boolean') next.onlyWithCharge = b.onlyWithCharge
    if (Array.isArray(b.channels)) {
      const picked = [...new Set((b.channels as unknown[]).map(String))].filter(c => (DUNNING_CHANNELS as readonly string[]).includes(c)) as typeof next.channels
      if (!picked.length) return res.status(400).json({ error: 'Escolha pelo menos um canal de envio.' })
      next.channels = picked
    }
    if (typeof b.enabled === 'boolean') {
      next.enabled = b.enabled
      // Ao ligar, só entram cobranças que vencem a partir de hoje (não dispara aviso para dívidas antigas), salvo se o gestor pedir.
      if (b.enabled && !current.enabled) next.since = brtDay(new Date())
    }
    await saveDunningSettings(clinicId, tenantId, next)
    await writeAudit({ clinicId, tenantId, actorId: userId, module: 'finance', action: 'DUNNING_SETTINGS', summary: `Régua de cobrança: ${next.enabled ? 'ligada' : 'desligada'} (canais ${next.channels.join(', ')}${next.includeOlder ? ', inclui dívidas antigas' : ''}).` }).catch((e: unknown) => console.error(e))
    return res.json(next)
  } catch (error) {
    console.error('Erro ao salvar a régua de cobrança:', error)
    return res.status(500).json({ error: 'Erro ao salvar a régua de cobrança.' })
  }
}

// "Entrar em contato agora" (Financeiro > lançamento a receber): prévia da mensagem e canais, e envio imediato.
export async function contactPreview(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId } = ctx(req)
    return res.json(await previewContact(clinicId, tenantId, String(req.params.id)))
  } catch (error) {
    if (error instanceof ContactError) return res.status(error.status).json({ error: error.message })
    console.error(error)
    return res.status(500).json({ error: 'Erro ao preparar o contato.' })
  }
}

export async function contactSend(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, userId } = ctx(req)
    return res.json(await sendContact({ clinicId, tenantId, actorId: userId, entryId: String(req.params.id), channels: req.body?.channels, force: req.body?.force === true }))
  } catch (error) {
    if (error instanceof ContactError) return res.status(error.status).json({ error: error.message })
    console.error(error)
    return res.status(500).json({ error: 'Erro ao enviar o contato.' })
  }
}

// Régua por paciente: ativar, pausar ou desativar. Padrão: desativada.
export async function patientState(req: AuthRequest, res: Response) {
  try {
    const { clinicId } = ctx(req)
    const patientId = String(req.params.patientId)
    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId }, select: { id: true } })
    if (!patient) return res.status(404).json({ error: 'Paciente não encontrado.' })
    const [gate, notices, settings] = await Promise.all([
      prisma.patientDunning.findUnique({ where: { clinicId_patientId: { clinicId, patientId } } }),
      prisma.dunningNotice.findMany({ where: { clinicId, patientId }, orderBy: { createdAt: 'desc' }, take: 60, select: { id: true, stage: true, channel: true, status: true, sentAt: true, errorMessage: true, createdAt: true, financialEntryId: true } }),
      loadDunningSettings(clinicId),
    ])
    return res.json({ status: gate?.status || 'OFF', pausedUntil: gate?.pausedUntil || null, note: gate?.note || null, clinicEnabled: settings.enabled, channels: settings.channels, notices })
  } catch (error) {
    console.error('Erro ao ler a régua do paciente:', error)
    return res.status(500).json({ error: 'Erro ao carregar a régua do paciente.' })
  }
}

export async function setPatientState(req: AuthRequest, res: Response) {
  try {
    const { clinicId, userId, tenantId } = ctx(req)
    const patientId = String(req.params.patientId)
    const status = String(req.body?.status || '')
    if (!['ACTIVE', 'PAUSED', 'OFF'].includes(status)) return res.status(400).json({ error: 'Situação inválida.' })
    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId }, select: { id: true, fullName: true } })
    if (!patient) return res.status(404).json({ error: 'Paciente não encontrado.' })
    let pausedUntil: Date | null = null
    if (status === 'PAUSED' && req.body?.pausedUntil) {
      pausedUntil = new Date(`${String(req.body.pausedUntil).slice(0, 10)}T12:00:00-03:00`)
      if (Number.isNaN(pausedUntil.getTime()) || pausedUntil.getTime() < Date.now()) return res.status(400).json({ error: 'A data de retomada precisa ser futura.' })
    }
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) || null : null
    await prisma.patientDunning.upsert({
      where: { clinicId_patientId: { clinicId, patientId } },
      update: { status, pausedUntil, note, updatedById: userId },
      create: { clinicId, patientId, status, pausedUntil, note, updatedById: userId },
    })
    // Ao desativar ou pausar, avisos que ainda não saíram são cancelados.
    if (status !== 'ACTIVE') await prisma.dunningNotice.updateMany({ where: { clinicId, patientId, status: 'PENDING' }, data: { status: 'CANCELLED', errorMessage: 'Régua desativada ou pausada para este paciente.' } })
    await writeAudit({ clinicId, tenantId, actorId: userId, module: 'finance', action: 'DUNNING_PATIENT', entityType: 'Patient', entityId: patientId, summary: `Régua de cobrança de ${patient.fullName}: ${status === 'ACTIVE' ? 'ativada' : status === 'PAUSED' ? `pausada${pausedUntil ? ' até ' + pausedUntil.toLocaleDateString('pt-BR') : ''}` : 'desativada'}` } as never)
    return res.json({ ok: true, status, pausedUntil })
  } catch (error) {
    console.error('Erro ao salvar a régua do paciente:', error)
    return res.status(500).json({ error: 'Erro ao salvar a régua do paciente.' })
  }
}

// Comando manual: e-mail ao financeiro com a fase de cada paciente. Nunca é automático e nunca aciona cartório.
export async function sendReport(req: AuthRequest, res: Response) {
  try {
    const { clinicId, tenantId, userId } = ctx(req)
    const out = await sendDunningReport(clinicId, tenantId)
    await writeAudit({ clinicId, tenantId, actorId: userId, module: 'finance', action: 'DUNNING_REPORT', summary: `Relatório da régua enviado ao financeiro (${out.patients} paciente(s), ${out.protestCandidates} para análise).` } as never)
    return res.json(out)
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Não foi possível enviar o relatório.' })
  }
}
