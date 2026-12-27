import { prisma } from '../lib/prisma'

// CompletoDonto Split: a clínica usa o CompletoDonto só nas funções que escolher, ao lado do sistema que já tem.
// Fica numa flag da clínica (sem tabela nova). Não apaga nem altera dados: só esconde do menu o que não foi ligado.
export const SPLIT_KEY = 'SPLIT_MODE'

export const SPLIT_CATALOG: Array<{ module: string; label: string; hint: string }> = [
  { module: 'agenda', label: 'Agenda e confirmações', hint: 'Agenda, painel de atendimentos, agendamento online e avisos ao paciente.' },
  { module: 'patients', label: 'Pacientes e ficha', hint: 'Cadastro, ficha e jornada do paciente.' },
  { module: 'clinical', label: 'Prontuário e orçamentos', hint: 'Prontuário, odontograma, documentos, tabela de preços e orçamentos.' },
  { module: 'finance', label: 'Financeiro e cobranças', hint: 'Contas a pagar e receber, boletos, Pix, caixa e inadimplência.' },
  { module: 'laboratory', label: 'Laboratório', hint: 'Ordens e acompanhamento de próteses.' },
  { module: 'marketing', label: 'Marketing e recall', hint: 'Recall, e-mails, campanhas e canais de envio.' },
  { module: 'sales', label: 'Estoque', hint: 'Materiais, mínimos e reposição.' },
  { module: 'hr', label: 'RH e ponto', hint: 'Equipe, ponto e documentos de funcionários.' },
  { module: 'accounting', label: 'Contábil e fiscal', hint: 'Notas, recibos, impostos e livro-caixa.' },
]

export type SplitState = { enabled: boolean; modules: string[] }

export async function getSplit(clinicId: string): Promise<SplitState> {
  const f = await prisma.tenantFeatureFlag.findUnique({ where: { clinicId_key: { clinicId, key: SPLIT_KEY } }, select: { enabled: true, metadata: true } }).catch(() => null)
  const meta = (f?.metadata || {}) as { modules?: unknown }
  const valid = new Set(SPLIT_CATALOG.map((c) => c.module))
  const modules = Array.isArray(meta.modules) ? meta.modules.map(String).filter((m) => valid.has(m)) : []
  return { enabled: Boolean(f?.enabled) && modules.length > 0, modules }
}

export async function saveSplit(clinicId: string, tenantId: string, input: { enabled?: unknown; modules?: unknown }): Promise<SplitState> {
  const valid = new Set(SPLIT_CATALOG.map((c) => c.module))
  const modules = Array.isArray(input.modules) ? Array.from(new Set(input.modules.map(String).filter((m) => valid.has(m)))) : []
  const enabled = Boolean(input.enabled) && modules.length > 0
  await prisma.tenantFeatureFlag.upsert({
    where: { clinicId_key: { clinicId, key: SPLIT_KEY } },
    update: { enabled, metadata: { modules } as never },
    create: { clinicId, tenantId, key: SPLIT_KEY, enabled, rolloutStage: 'GA', metadata: { modules } as never },
  })
  return { enabled, modules }
}
