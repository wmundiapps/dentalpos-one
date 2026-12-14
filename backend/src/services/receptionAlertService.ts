import { randomUUID } from 'crypto'
import { prisma } from '../lib/prisma'

export const ALERT_KINDS: Record<string, string> = {
  DEVENDO: 'Ficou devendo',
  SUMIU: 'Sumiu / faltou sem avisar',
  CONFUSAO: 'Causou confusão na clínica',
  OUTRO: 'Outro motivo',
}

// Alertas ativos do paciente. Se a tabela ainda não existir no banco, devolve vazio (nunca derruba a agenda).
export async function activeAlerts(clinicId: string, patientId: string) {
  try { return await prisma.patientReceptionAlert.findMany({ where: { clinicId, patientId, active: true }, orderBy: { createdAt: 'desc' } }) }
  catch (e) { console.error('Alerta da recepção:', e instanceof Error ? e.message : e); return [] }
}

export const blockingMessage = (alerts: { kind: string; note: string | null; blockBooking: boolean }[]) => {
  const b = alerts.filter(a => a.blockBooking)
  if (!b.length) return ''
  return `ALERTA DA RECEPÇÃO: não agendar este paciente (${b.map(a => ALERT_KINDS[a.kind] || a.kind).join('; ')}).${b[0].note ? ` Motivo: ${b[0].note}` : ''} Fale com a gestão; para liberar, encerre o alerta na ficha do paciente.`
}

export async function createAlert(i: { clinicId: string; tenantId: string; patientId: string; kind: string; note: string; blockBooking: boolean; userId: string; userName: string }) {
  const kind = ALERT_KINDS[i.kind] ? i.kind : 'OUTRO'
  const a = await prisma.patientReceptionAlert.create({ data: { id: randomUUID(), clinicId: i.clinicId, tenantId: i.tenantId, patientId: i.patientId, kind, note: i.note.trim().slice(0, 500) || null, blockBooking: i.blockBooking, createdById: i.userId, createdByName: i.userName } })
  return a
}
