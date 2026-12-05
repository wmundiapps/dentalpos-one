/** Restrições possíveis. Lista fechada: a leitura automática só pode escolher entre estas. */
export const FLAGS = ['suspender-ate-liberacao', 'liberacao-medica', 'baixa-intensidade', 'sem-impacto', 'sem-isometria-intensa', 'sem-carga-alta', 'sem-flexao-tronco'] as const;
export type Flag = typeof FLAGS[number];

export const FLAG_LABEL: Record<Flag, string> = {
  'suspender-ate-liberacao': 'Treinos suspensos até liberação do médico',
  'liberacao-medica': 'Pedir liberação médica antes de treinar',
  'baixa-intensidade': 'Só intensidade leve a moderada',
  'sem-impacto': 'Sem exercícios de impacto (saltos, corrida)',
  'sem-isometria-intensa': 'Sem exercícios parados muito intensos (pranchas, cadeirinha)',
  'sem-carga-alta': 'Sem cargas altas ou exercícios de nível avançado',
  'sem-flexao-tronco': 'Sem flexão ou rotação forçada da coluna',
};

export interface ExamValues {
  glicemiaJejum?: number; hba1c?: number; colesterolTotal?: number; ldl?: number; hdl?: number; triglicerides?: number;
  creatinina?: number; tsh?: number; hemoglobina?: number; vitaminaD?: number; pressaoSist?: number; pressaoDia?: number;
  tScore?: number;
  ecg?: 'normal' | 'alterado'; ergometrico?: 'normal' | 'alterado'; ecocardiograma?: 'normal' | 'alterado';
  liberacaoMedica?: 'sim' | 'nao' | 'com-restricoes';
}

export const NUMERIC_FIELDS: { key: keyof ExamValues; label: string; unit: string }[] = [
  { key: 'glicemiaJejum', label: 'Glicemia em jejum', unit: 'mg/dL' }, { key: 'hba1c', label: 'Hemoglobina glicada (HbA1c)', unit: '%' },
  { key: 'colesterolTotal', label: 'Colesterol total', unit: 'mg/dL' }, { key: 'ldl', label: 'LDL', unit: 'mg/dL' }, { key: 'hdl', label: 'HDL', unit: 'mg/dL' },
  { key: 'triglicerides', label: 'Triglicerídeos', unit: 'mg/dL' }, { key: 'creatinina', label: 'Creatinina', unit: 'mg/dL' }, { key: 'tsh', label: 'TSH', unit: 'mUI/L' },
  { key: 'hemoglobina', label: 'Hemoglobina', unit: 'g/dL' }, { key: 'vitaminaD', label: 'Vitamina D', unit: 'ng/mL' },
  { key: 'pressaoSist', label: 'Pressão sistólica (no exame)', unit: 'mmHg' }, { key: 'pressaoDia', label: 'Pressão diastólica (no exame)', unit: 'mmHg' },
  { key: 'tScore', label: 'Densitometria óssea (menor T-score)', unit: '' },
];
export const CATEGORY_FIELDS: { key: 'ecg' | 'ergometrico' | 'ecocardiograma'; label: string }[] = [
  { key: 'ecg', label: 'Eletrocardiograma' }, { key: 'ergometrico', label: 'Teste ergométrico' }, { key: 'ecocardiograma', label: 'Ecocardiograma' },
];

export interface Exam {
  id: string; createdAt: number; title: string; source: 'manual' | 'leitura-automatica';
  values: ExamValues; notes: string;
  autoFlags?: Flag[]; autoAdvice?: string[]; autoSummary?: string;
}
