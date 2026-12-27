import { prisma } from '../lib/prisma'
import { installmentPlan, loadPriceSettings, unitPrice, type Method, type PriceSettings } from './pricingService'

// Gerador de orçamento completo (25/12/2026, pedido do Robson): linhas com dentes e prioridade, cenários (completo, média+alta, só alta),
// perfis (particular / convênio ou escola, mesmo desconto) e todas as formas de pagamento. Tudo fica guardado em Budget.optionsJson (sem tabela nova).
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
export const PRIORITIES = ['ALTA', 'MEDIA', 'BAIXA'] as const
export type Priority = (typeof PRIORITIES)[number]
export const IMPLANT_MODES = ['COMPLETO', 'PROVISORIO', 'SOMENTE'] as const
export type ImplantMode = (typeof IMPLANT_MODES)[number]

export type PlanLineIn = { procedureId: string; teeth?: number[]; qty?: number; priority?: string; phase?: number | null; extraDiscountPct?: number; implantMode?: string | null; material?: string | null; reason?: string | null }

// Procedimento que já constava em orçamento anterior: manutenção (cobrada), garantia (não cobrada), troca de serviço ou serviço novo fora de garantia.
export const REASONS = ['MANUTENCAO', 'GARANTIA', 'TROCA', 'NOVO_FORA_GARANTIA'] as const
export const IMPLANT_TEXT: Record<ImplantMode, { title: string; notIncluded: string[]; warning: string }> = {
  COMPLETO: { title: 'Implante, provisório e dentes definitivos', notIncluded: [], warning: 'O orçamento inclui o implante, o provisório e a prótese definitiva (zircônia, metalocerâmica ou resina, conforme o material escolhido).' },
  PROVISORIO: { title: 'Implante e provisório', notIncluded: ['Prótese definitiva'], warning: 'ATENÇÃO: A PRÓTESE DEFINITIVA NÃO ESTÁ INCLUSA NESTE ORÇAMENTO. ELA SERÁ COBRADA NO MOMENTO COMBINADO, QUANDO FOR REALIZADA, COM OS VALORES VIGENTES NA DATA.' },
  SOMENTE: { title: 'Somente o implante', notIncluded: ['Provisório', 'Prótese definitiva'], warning: 'ATENÇÃO: O PROVISÓRIO E A PRÓTESE DEFINITIVA NÃO FORAM COBRADOS NESTE ORÇAMENTO. SERÃO COBRADOS QUANDO O PACIENTE FOR REALIZÁ-LOS, COM OS VALORES VIGENTES NA DATA.' },
}
export const CHANGE_WARNING = 'SE O PACIENTE ESCOLHER O TRATAMENTO PELO CURSO/ESCOLA E DEPOIS DECIDIR TROCAR, POR QUALQUER MOTIVO, PARA CONVÊNIO OU PARTICULAR, TODOS OS VALORES SERÃO REAJUSTADOS PARA A NOVA MODALIDADE.'
export const SCHEDULE_WARNING = 'O TEMPO DO TRATAMENTO SEGUIRÁ O CRONOGRAMA DE ACORDO COM A CONDIÇÃO DE PAGAMENTO ESCOLHIDA.'

type Line = { procedureId: string; name: string; specialty: string; unit: string; base: number; min: number | null; qty: number; teeth: number[]; priority: Priority; phase: number; extra: number; implantMode: ImplantMode | null; material: string | null; reason: string | null }

const PROFILES: Array<{ key: string; label: string; clinicType: 'CONVENCIONAL' | 'ESCOLA' }> = [
  { key: 'PARTICULAR', label: 'Particular', clinicType: 'CONVENCIONAL' },
  { key: 'CONVENIO_ESCOLA', label: 'Convênio / Escola', clinicType: 'ESCOLA' },
]
const METHOD_ROWS: Array<{ key: string; label: string; method: Method; max: (s: PriceSettings) => number; free: (s: PriceSettings) => number }> = [
  { key: 'DINHEIRO', label: 'Dinheiro', method: 'DINHEIRO', max: () => 1, free: () => 1 },
  { key: 'PIX', label: 'PIX', method: 'PIX', max: () => 1, free: () => 1 },
  { key: 'DEBITO', label: 'Cartão de débito (à vista)', method: 'CARTAO', max: () => 1, free: () => 1 },
  { key: 'CREDITO', label: 'Cartão de crédito', method: 'CARTAO', max: (s) => s.cardMax, free: (s) => s.cardFreeMax },
  { key: 'BOLETO', label: 'Boleto', method: 'BOLETO', max: (s) => s.boletoMax, free: (s) => s.boletoFreeMax },
]

function matrix(lines: Line[], s: PriceSettings, access: { admin: boolean }) {
  return PROFILES.map((pf) => ({
    profile: pf.key, label: pf.label,
    methods: METHOD_ROWS.map((m) => {
      let total = 0; let belowMin = false
      for (const l of lines) {
        const unit = unitPrice(l.base, pf.clinicType, m.method, s, l.extra)
        if (l.min !== null && unit < l.min) belowMin = true
        total += r2(unit * l.qty)
      }
      total = r2(total)
      const max = m.max(s), free = m.free(s)
      const options = Array.from({ length: max }, (_, i) => installmentPlan(total, m.method, i + 1, s))
      const freeOpt = options[Math.min(free, max) - 1]
      const maxOpt = options[max - 1]
      return { method: m.key, label: m.label, total, blocked: belowMin && !access.admin, belowMin,
        cashOption: options[0], freeMax: Math.min(free, max), freeOption: freeOpt, maxInstallments: max, maxOption: maxOpt, options }
    }),
  }))
}

const sumLine = (l: Line) => l.base * l.qty

export async function buildPlan(clinicId: string, access: { admin: boolean; canEdit: boolean; canDiscount: boolean }, input: { items: PlanLineIn[] }) {
  const s = await loadPriceSettings(clinicId)
  const ids = (input.items || []).map((i) => String(i.procedureId))
  const procs = await prisma.priceProcedure.findMany({ where: { clinicId, id: { in: ids } } })
  const byId = new Map(procs.map((p) => [p.id, p]))
  const lines: Line[] = []
  for (const it of input.items || []) {
    const p = byId.get(String(it.procedureId)); if (!p) continue
    const teeth = (Array.isArray(it.teeth) ? it.teeth : []).map(Number).filter((t) => Number.isInteger(t) && t >= 11 && t <= 85)
    const qty = Math.max(1, teeth.length || Math.floor(Number(it.qty) || 1))
    const priority = (PRIORITIES as readonly string[]).includes(String(it.priority)) ? (it.priority as Priority) : 'ALTA'
    let extra = Math.max(0, Math.min(100, Number(it.extraDiscountPct) || 0))
    if (extra > 0) {
      if (!access.canDiscount) throw Object.assign(new Error('Você não tem permissão para dar desconto adicional.'), { status: 403 })
      if (!access.canEdit && extra > s.extraDiscountMaxPct) throw Object.assign(new Error(`Desconto adicional máximo para o seu perfil: ${s.extraDiscountMaxPct}%.`), { status: 403 })
    }
    const phase = Math.max(0, Math.floor(Number(it.phase) || 0))
    const implantMode = (IMPLANT_MODES as readonly string[]).includes(String(it.implantMode)) ? (it.implantMode as ImplantMode) : null
    const reason = (REASONS as readonly string[]).includes(String(it.reason)) ? String(it.reason) : null
    lines.push({ procedureId: p.id, name: p.name, specialty: p.specialty, unit: p.unit, base: reason === 'GARANTIA' ? 0 : Number(p.basePrice), min: reason === 'GARANTIA' ? null : p.minPrice !== null ? Number(p.minPrice) : null, qty, teeth, priority, phase, extra, implantMode, material: it.material ? String(it.material).slice(0, 40) : null, reason })
  }
  // Fase sugerida (quando em branco): enxerto, depois implante, depois prótese; os demais seguem a prioridade (alta 1, moderada 2, baixa 3).
  const rank = (n: string) => (/enxerto|sinus|seio maxilar|biomaterial/i.test(n) ? 1 : /implante/i.test(n) ? 2 : /pr[óo]tese|coroa|protocolo|faceta|zirc/i.test(n) ? 3 : 0)
  const present = [...new Set(lines.filter((l) => !l.phase).map((l) => rank(l.name)).filter(Boolean))].sort()
  for (const l of lines) if (!l.phase) l.phase = rank(l.name) && present.includes(rank(l.name)) ? present.indexOf(rank(l.name)) + 1 : l.priority === 'ALTA' ? 1 : l.priority === 'MEDIA' ? 2 : 3
  if (!lines.length) throw Object.assign(new Error('Escolha pelo menos um procedimento.'), { status: 400 })

  const subsets: Array<{ key: string; label: string; lines: Line[] }> = [
    { key: 'COMPLETO', label: 'Completo (todas as prioridades)', lines },
    { key: 'MEDIA_ALTA', label: 'Prioridade média e alta', lines: lines.filter((l) => l.priority !== 'BAIXA') },
    { key: 'ALTA', label: 'Somente prioridade alta', lines: lines.filter((l) => l.priority === 'ALTA') },
  ]
  const scenarios: any[] = []
  for (const sub of subsets) {
    if (!sub.lines.length) continue
    scenarios.push({ key: sub.key, label: sub.label, lineCount: sub.lines.length, baseTotal: r2(sub.lines.reduce((a, l) => a + sumLine(l), 0)), matrix: matrix(sub.lines, s, access) })
  }
  const phaseNums = [...new Set(lines.map((l) => l.phase))].sort((a, b) => a - b)
  const phases = phaseNums.map((n) => { const ls = lines.filter((l) => l.phase === n); return { phase: n, procedures: ls.map((l) => `${l.name}${l.teeth.length ? ` (dentes ${l.teeth.join(', ')})` : ''}`), baseTotal: r2(ls.reduce((a, l) => a + sumLine(l), 0)), matrix: matrix(ls, s, access) } })
  const procedures = lines.map((l, index) => ({ index, name: l.name, teeth: l.teeth, qty: l.qty, priority: l.priority, baseTotal: r2(sumLine(l)), matrix: matrix([l], s, access) }))
  const implants = lines.filter((l) => l.implantMode).map((l) => ({ procedureId: l.procedureId, name: l.name, teeth: l.teeth, mode: l.implantMode, material: l.material, ...IMPLANT_TEXT[l.implantMode!] }))
  const notIncluded = [...new Set(implants.flatMap((i) => i.notIncluded))]
  return {
    generatedAt: new Date().toISOString(), settings: { cardFreeMax: s.cardFreeMax, cardMax: s.cardMax, boletoFreeMax: s.boletoFreeMax, boletoMax: s.boletoMax, pixDiscount: s.pixDiscount, cashDiscount: s.cashDiscount, schoolDiscount: s.schoolDiscount, validityDays: s.validityDays, notes: s.notes },
    lines: lines.map(({ min: _m, ...l }) => l), scenarios, phases, procedures, implants, notIncluded,
    warnings: { changeModality: CHANGE_WARNING, schedule: SCHEDULE_WARNING },
  }
}

// ---------- Plano final (entrada + parcelas) ----------
export const ATENDIMENTO: Record<string, { label: string; profile: string; team: string }> = {
  PARTICULAR: { label: 'Particular', profile: 'PARTICULAR', team: 'Equipe particular (profissionais da clínica)' },
  CONVENIO: { label: 'Convênio', profile: 'CONVENIO_ESCOLA', team: 'Equipe do convênio' },
  CURSO: { label: 'Curso / Escola', profile: 'CONVENIO_ESCOLA', team: 'Alunos e professores do curso (clínica-escola)' },
}
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const METHOD_NAME: Record<string, string> = { DINHEIRO: 'dinheiro', PIX: 'PIX', DEBITO: 'cartão de débito', CREDITO: 'cartão de crédito', BOLETO: 'boleto' }

// Junta uma ou mais partes do orçamento (cenário, fase ou procedimentos) numa forma de pagamento, com entrada e parcelas. O juro é proporcional ao valor financiado.
export function composeFinal(parts: any[], n: number, entryIn: number) {
  const first = parts[0]
  const total = r2(parts.reduce((a, m) => a + m.total, 0))
  const k = Math.min(Math.max(1, Math.floor(n || 1)), first.maxInstallments)
  const entry = Math.min(Math.max(0, r2(entryIn || 0)), Math.max(0, total - 0.01))
  const o = first.options[k - 1]
  const ratio = first.total > 0 ? o.installment / first.total : 1 / k
  const financed = r2(total - entry)
  const installment = r2(financed * ratio)
  const totalPaid = r2(entry + installment * k)
  const text = k === 1 && entry <= 0 ? `${brl(total)} à vista no ${METHOD_NAME[first.method] || first.method}` : `${entry > 0 ? `${brl(entry)} de entrada + ` : ''}${k}x de ${brl(installment)} no ${METHOD_NAME[first.method] || first.method}${k > 1 ? (o.interest ? ` (com juros de ${o.ratePct}% ao mês)` : ' (sem juros)') : ''}`
  return { method: first.method, total, entry, installments: k, installment, totalPaid, interest: o.interest, ratePct: o.ratePct, text, blocked: parts.some((m) => m.blocked) }
}
