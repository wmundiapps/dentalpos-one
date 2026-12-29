import { prisma } from '../lib/prisma'
import { decryptSecret } from './secretVault'
import { getRevahFlag, revahConfigured } from './revahBridge'
import { loadSettings } from './autoBookingService'

// Atendimento automático no WhatsApp (28/12/2026, pedido do Robson; fase 2): o bot do Revah da clínica recebe daqui as instruções
// e conduz o paciente para agendar a primeira consulta, remarcar, tratar financeiro (sempre com humano) e dar sugestões.
const base = () => (String(process.env.PUBLIC_APP_URL || '').trim() || 'https://app.completodonto.com.br').replace(/\/$/, '')

export async function buildBot(clinicId: string) {
  const clinic = await prisma.clinic.findFirst({ where: { id: clinicId }, select: { name: true, displayName: true } })
  const name = clinic?.displayName || clinic?.name || 'a clínica'
  const auto = await loadSettings(clinicId)
  const id = encodeURIComponent(clinicId)
  const first = `${base()}/consulta?clinicId=${id}`
  const portal = `${base()}/paciente?clinicId=${id}`
  const businessInfo = [
    `Clínica: ${name}.`,
    auto.enabled ? `Primeira consulta (avaliação): o paciente agenda sozinho em ${first} (horários: ${auto.times.join(', ')}, todos os dias). É SOMENTE consulta; se houver procedimento a fazer, a clínica combina depois.` : 'Agendamento online automático desligado: peça nome e melhor dia/horário e transfira para a recepção.',
    auto.enabled ? `Remarcar: o paciente entra em ${portal} (usuário = primeiro nome, senha = CPF). Pode remarcar UMA vez, para até ${auto.returnIntervalDays} dias depois da data original, só nos horários mostrados na tela.` : '',
  ].filter(Boolean).join('\n')
  const instructions = [
    'Você é a recepção virtual da clínica no WhatsApp. Seja cordial, curta e objetiva; uma pergunta por vez.',
    '1) AGENDAR PRIMEIRA CONSULTA: envie o link de agendamento e explique que é só a consulta de avaliação; procedimentos são combinados com a clínica.',
    '2) REMARCAR: envie o link do portal do paciente e explique a regra (1 remarcação, dentro do intervalo de retorno, horários disponíveis). Se a pessoa disser que é urgente ou o prazo passou, transfira para um atendente humano.',
    '3) FINANCEIRO (boleto, pagamento, valores, segunda via): NUNCA informe valores nem dados de cobrança; transfira para um atendente humano.',
    '4) SUGESTÕES E RECLAMAÇÕES: agradeça, registre o que a pessoa escreveu e diga que a equipe vai responder; transfira para humano.',
    '5) Nunca invente preço, horário, diagnóstico ou orientação clínica. Em dor forte, sangramento ou urgência, peça para ligar para a clínica agora. Nunca peça CPF, senha ou cartão pelo chat.',
  ].join('\n')
  return { agentName: 'Recepção virtual', businessInfo, instructions, schedulingEnabled: true, aiEnabled: true }
}

// Envia as instruções ao Revah da clínica (precisa estar provisionado).
export async function syncBot(clinicId: string) {
  if (!revahConfigured()) return { ok: false as const, error: 'Integração REVAH não configurada.' }
  const { row, meta } = await getRevahFlag(clinicId)
  const enc = (meta as { encryptedApiKey?: string }).encryptedApiKey
  if (!row?.enabled || !enc) return { ok: false as const, error: 'O Marketing (Revah) não está ativo para esta clínica.' }
  const apiKey = decryptSecret<string>(enc)
  if (!apiKey) return { ok: false as const, error: 'Chave do Revah indisponível.' }
  const res = await fetch(`${String(process.env.REVAH_API_URL).replace(/\/$/, '')}/integrations/dentalpos/bot`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Api-Key': apiKey }, body: JSON.stringify(await buildBot(clinicId)),
  })
  if (!res.ok) return { ok: false as const, error: `Revah respondeu ${res.status}.` }
  return { ok: true as const }
}
