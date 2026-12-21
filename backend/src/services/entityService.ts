// Separação das contas por empresa/pessoa. Vale só para as clínicas listadas em ENTITY_SPLIT_CLINIC_IDS
// (padrão: Clínica Ravel do Robson). Nas demais clínicas continua só Instituto Ravel / Tecnoimplante.
export const ENTITIES = [
  { code: 'ROBSON', label: 'Robson Ravel de Oliveira' },
  { code: 'CASSIA', label: 'Cássia Ravel de Oliveira' },
  { code: 'ALUGUEIS', label: 'Aluguéis' },
  { code: 'INSTITUTO_RAVEL', label: 'Instituto Ravel de Ensino Superior LTDA' },
  { code: 'TECNOIMPLANTE', label: 'Tecnoimplante componentes' },
  { code: 'WMUNDI', label: 'WMundi' },
  { code: 'UNINGA', label: 'Uningá' },
  { code: 'CLINICA_UNINGA', label: 'Clínica Uningá' },
  { code: 'ODONTOCOB', label: 'Odontocob' },
] as const

export const INTERNAL_ORIGIN = 'REPASSE_INTERNO'
const DEFAULT_CLINICS = 'cmu2rt54z0001nta95jn2544c'

export function entitySplitEnabled(clinicId: string) {
  return String(process.env.ENTITY_SPLIT_CLINIC_IDS || DEFAULT_CLINICS).split(',').map((s) => s.trim()).includes(clinicId)
}

export function entityList(clinicId: string) {
  return entitySplitEnabled(clinicId) ? [...ENTITIES] : ENTITIES.filter((e) => e.code === 'INSTITUTO_RAVEL' || e.code === 'TECNOIMPLANTE')
}

export function validEntity(clinicId: string, value: unknown) {
  const v = String(value || '')
  return entityList(clinicId).some((e) => e.code === v) ? v : 'INSTITUTO_RAVEL'
}

export const entityLabel = (code: string) => ENTITIES.find((e) => e.code === code)?.label || code
