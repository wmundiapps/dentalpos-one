import { Exam, ExamValues, Flag, FLAGS } from './types';

export interface Reason { flag: Flag; text: string }
const ASK = 'Converse com seu médico';

/** Regras conservadoras de orientação de exercício. Não é diagnóstico nem interpretação clínica. */
export function evaluateExam(v: ExamValues): { flags: Flag[]; reasons: Reason[]; advice: string[] } {
  const reasons: Reason[] = [];
  const advice: string[] = [];
  const add = (flag: Flag, text: string) => reasons.push({ flag, text });

  if (v.ecg === 'alterado' || v.ergometrico === 'alterado' || v.ecocardiograma === 'alterado')
    add('suspender-ate-liberacao', `Algum exame do coração está marcado como alterado. ${ASK} e só treine com liberação.`);
  if (v.liberacaoMedica === 'nao') add('suspender-ate-liberacao', 'Seu médico não liberou exercícios por enquanto.');
  if (v.liberacaoMedica === 'com-restricoes') { add('liberacao-medica', 'Seu médico liberou com restrições: siga as orientações dele.'); add('baixa-intensidade', 'Com restrições, o app mantém intensidade leve a moderada.'); }

  if (v.glicemiaJejum != null) {
    if (v.glicemiaJejum >= 250 || v.glicemiaJejum < 60) add('suspender-ate-liberacao', `Glicemia de ${v.glicemiaJejum} mg/dL está bem fora do usual para treinar. ${ASK} antes.`);
    else if (v.glicemiaJejum >= 126) { add('liberacao-medica', `Glicemia de ${v.glicemiaJejum} mg/dL está acima do usual. ${ASK} antes de aumentar o esforço.`); advice.push('Se tiver diabetes, combine com o médico quando medir a glicemia antes e depois do treino e tenha um lanche à mão.'); }
  }
  if (v.hba1c != null) {
    if (v.hba1c >= 10) { add('liberacao-medica', `HbA1c de ${v.hba1c}% está bem alta. ${ASK} antes de treinar.`); add('baixa-intensidade', 'Comece só com intensidade leve.'); }
    else if (v.hba1c >= 6.5) add('liberacao-medica', `HbA1c de ${v.hba1c}% está acima do usual. ${ASK}.`);
  }
  if ((v.ldl != null && v.ldl >= 190) || (v.triglicerides != null && v.triglicerides >= 500)) { add('liberacao-medica', `Gorduras no sangue muito altas. ${ASK} antes de treinar.`); add('baixa-intensidade', 'Comece com intensidade leve a moderada.'); }
  else if ((v.ldl != null && v.ldl >= 160) || (v.colesterolTotal != null && v.colesterolTotal >= 240)) advice.push('Colesterol acima do usual: caminhadas e exercícios regulares ajudam, mas confirme o plano com seu médico.');
  if (v.creatinina != null && v.creatinina > 1.5) { add('liberacao-medica', `Creatinina de ${v.creatinina} mg/dL está alta. ${ASK} antes de treinar.`); add('sem-carga-alta', 'Evite cargas altas até a orientação médica.'); }
  if (v.tsh != null && (v.tsh < 0.1 || v.tsh > 10)) { add('liberacao-medica', `TSH de ${v.tsh} está bem fora do usual. ${ASK}.`); add('baixa-intensidade', 'Comece só com intensidade leve.'); }
  if (v.hemoglobina != null) {
    if (v.hemoglobina < 8) add('suspender-ate-liberacao', `Hemoglobina de ${v.hemoglobina} g/dL está bem baixa. ${ASK} antes de treinar.`);
    else if (v.hemoglobina < 10) { add('liberacao-medica', `Hemoglobina de ${v.hemoglobina} g/dL está baixa. ${ASK}.`); add('baixa-intensidade', 'Cansaço fácil é esperado; vá devagar.'); }
  }
  if (v.vitaminaD != null && v.vitaminaD < 20) advice.push('Vitamina D baixa: converse com seu médico ou nutricionista; ela importa para ossos e músculos.');
  if (v.pressaoSist != null || v.pressaoDia != null) {
    const s = v.pressaoSist ?? 0, d = v.pressaoDia ?? 0;
    if (s >= 180 || d >= 110) add('suspender-ate-liberacao', `Pressão de ${s}/${d} mmHg está muito alta. ${ASK} antes de treinar.`);
    else if (s >= 140 || d >= 90) { add('liberacao-medica', `Pressão de ${s}/${d} mmHg está acima do usual. ${ASK}.`); add('sem-isometria-intensa', 'Evite exercícios parados muito intensos e prender a respiração.'); add('sem-carga-alta', 'Evite cargas altas.'); add('baixa-intensidade', 'Mantenha intensidade leve a moderada.'); }
  }
  if (v.tScore != null) {
    if (v.tScore <= -2.5) { add('liberacao-medica', `Densitometria com T-score ${v.tScore}: ossos frágeis. ${ASK} e, se possível, um fisioterapeuta.`); add('sem-flexao-tronco', 'Evite dobrar ou torcer a coluna com força.'); add('sem-impacto', 'Sem saltos ou impacto até orientação.'); add('sem-carga-alta', 'Evite cargas altas.'); advice.push('Para ossos, exercícios de fortalecimento e equilíbrio são valiosos quando bem orientados: monte o plano com fisioterapeuta ou professor.'); }
    else if (v.tScore <= -1) { add('sem-flexao-tronco', `T-score ${v.tScore}: evite dobrar ou torcer a coluna com força.`); advice.push('Massa óssea abaixo do ideal: priorize fortalecimento, equilíbrio e impacto leve com orientação.'); }
  }
  const flags = [...new Set(reasons.map((r) => r.flag))];
  return { flags, reasons, advice };
}

export function sanitizeFlags(x: unknown): Flag[] {
  return Array.isArray(x) ? [...new Set(x.filter((f): f is Flag => (FLAGS as readonly string[]).includes(f)))] : [];
}

/** União das restrições de todos os exames (regras + leitura automática validada). */
export function activeFlags(exams: Exam[]): Flag[] {
  const all = new Set<Flag>();
  for (const e of exams) { evaluateExam(e.values).flags.forEach((f) => all.add(f)); sanitizeFlags(e.autoFlags).forEach((f) => all.add(f)); }
  return [...all];
}
export function activeReasons(exams: Exam[]): Reason[] {
  return exams.flatMap((e) => [...evaluateExam(e.values).reasons, ...sanitizeFlags(e.autoFlags).map((f) => ({ flag: f, text: `Leitura do exame "${e.title}" indica: ${f.replace(/-/g, ' ')}.` }))]);
}
