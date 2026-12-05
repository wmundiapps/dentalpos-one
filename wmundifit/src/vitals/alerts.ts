/** Avisos de atenção. Nunca diagnostica: só orienta a buscar avaliação profissional. */
export type AlertLevel = 'ok' | 'atencao' | 'procure-ajuda';
export interface VitalsInput {
  age: number;
  context?: 'repouso' | 'apos-exercicio' | 'outro';
  bpm?: number | null;
  spo2?: number | null;
  systolic?: number | null;
  diastolic?: number | null;
}
export interface AlertItem { level: AlertLevel; text: string }

const ASK = 'Procure atendimento médico.';
const WATCH = 'Repita a medição em repouso e, se persistir, converse com um profissional de saúde.';

export function restingBpmRange(age: number): [number, number] {
  if (age < 18) return [55, 105];
  return [50, 100];
}

export function evaluateVitals(v: VitalsInput): { level: AlertLevel; items: AlertItem[] } {
  const items: AlertItem[] = [];
  const rest = (v.context ?? 'repouso') === 'repouso';
  if (v.bpm != null) {
    const [lo, hi] = restingBpmRange(v.age);
    if (rest && (v.bpm < 40 || v.bpm > 130)) items.push({ level: 'procure-ajuda', text: `Batimentos de ${v.bpm} bpm em repouso estão bem fora do esperado. ${ASK} Se houver tontura, falta de ar ou dor no peito, ligue 192.` });
    else if (rest && (v.bpm < lo || v.bpm > hi)) items.push({ level: 'atencao', text: `Batimentos de ${v.bpm} bpm em repouso estão fora da faixa esperada (${lo} a ${hi}). ${WATCH}` });
    else if (!rest && v.bpm > 220 - v.age) items.push({ level: 'atencao', text: `Batimentos acima do máximo estimado para a idade (${220 - v.age} bpm). Reduza o esforço e descanse.` });
  }
  if (v.spo2 != null) {
    if (v.spo2 < 92) items.push({ level: 'atencao', text: `Estimativa de oxigenação de ${v.spo2}% está baixa. A câmera não é precisa: confirme com um oxímetro certificado. Se confirmar, ou se houver falta de ar, ${ASK.toLowerCase()} (192).` });
    else if (v.spo2 < 95) items.push({ level: 'atencao', text: `Estimativa de oxigenação de ${v.spo2}% está um pouco abaixo do esperado. ${WATCH}` });
  }
  if (v.systolic != null && v.diastolic != null) {
    if (v.systolic >= 180 || v.diastolic >= 120) items.push({ level: 'procure-ajuda', text: `Pressão ${v.systolic}/${v.diastolic} mmHg está muito alta. Descanse e repita em 5 minutos; se mantiver ou houver dor de cabeça forte, dor no peito ou fraqueza, ${ASK.toLowerCase()} (192).` });
    else if (v.systolic >= 140 || v.diastolic >= 90) items.push({ level: 'atencao', text: `Pressão ${v.systolic}/${v.diastolic} mmHg está acima do esperado. ${WATCH}` });
    else if (v.systolic < 90 || v.diastolic < 60) items.push({ level: 'atencao', text: `Pressão ${v.systolic}/${v.diastolic} mmHg está abaixo do esperado. Se sentir tontura ou desmaio, sente-se e procure avaliação.` });
  }
  const rank = { ok: 0, atencao: 1, 'procure-ajuda': 2 } as const;
  const level = items.reduce<AlertLevel>((m, i) => (rank[i.level] > rank[m] ? i.level : m), 'ok');
  return { level, items };
}
