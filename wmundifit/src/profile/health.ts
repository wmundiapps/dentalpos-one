export type Climate = 'quente' | 'frio' | 'umido' | 'seco' | 'temperado';
export type GoalId = 'bem-estar' | 'fit' | 'emagrecimento' | 'fortalecimento' | 'osteoporose' | 'sarcopenia';
export type LevelId = 'bem-estar' | 'definir-corpo' | 'competicao';

export const CONDITIONS = [
  { id: 'hipertensao', label: 'Pressão alta' }, { id: 'diabetes', label: 'Diabetes' },
  { id: 'cardiaco', label: 'Problema no coração' }, { id: 'respiratorio', label: 'Asma ou problema respiratório' },
  { id: 'osteoporose', label: 'Osteoporose ou baixa massa óssea' }, { id: 'articular', label: 'Lesão ou dor em articulação/coluna' },
  { id: 'gestante', label: 'Gestante' }, { id: 'cirurgia', label: 'Cirurgia recente (últimos 6 meses)' },
  { id: 'tontura', label: 'Tontura ou desmaios' }, { id: 'dor-peito', label: 'Dor no peito ao esforço' },
  { id: 'medicacao', label: 'Uso contínuo de medicamentos' },
] as const;
export type ConditionId = typeof CONDITIONS[number]['id'];

export interface HealthForm {
  birthDate: string; // AAAA-MM-DD
  sex: 'feminino' | 'masculino' | '';
  weightKg: number; heightCm: number;
  goal: GoalId; level: LevelId;
  minutesPerDay: number; daysPerWeek: number;
  conditions: ConditionId[]; otherNotes: string;
  mealsPerDay: number; waterLiters: number; fruitVegDaily: boolean; ultraProcessedOften: boolean;
  sleepHours: number; smoker: boolean; alcohol: 'nunca' | 'raro' | 'frequente';
  currentActivity: 'sedentario' | 'leve' | 'moderado' | 'intenso';
  sittingHours: number; stress: 'baixo' | 'medio' | 'alto';
  climate: Climate; city: string;
}

export const EMPTY_FORM: HealthForm = {
  birthDate: '', sex: '', weightKg: 0, heightCm: 0, goal: 'bem-estar', level: 'bem-estar',
  minutesPerDay: 30, daysPerWeek: 3, conditions: [], otherNotes: '', mealsPerDay: 3, waterLiters: 1.5,
  fruitVegDaily: false, ultraProcessedOften: false, sleepHours: 7, smoker: false, alcohol: 'nunca',
  currentActivity: 'sedentario', sittingHours: 6, stress: 'medio', climate: 'temperado', city: '',
};

export function ageFromBirth(birth: string, now = new Date()): number {
  const [y, m, d] = birth.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}
export const isValidAge = (a: number) => Number.isFinite(a) && a >= 10 && a <= 80;

export function bmi(w: number, h: number): number | null {
  if (!w || !h) return null;
  return Math.round((w / Math.pow(h / 100, 2)) * 10) / 10;
}
/** Só para adultos; para menores o app não classifica (depende de curvas de crescimento). */
export function bmiLabel(b: number, age: number): string {
  if (age < 18) return 'Para menores de 18 anos o IMC deve ser avaliado por profissional, com curvas de crescimento.';
  if (b < 18.5) return 'Abaixo do esperado para adultos';
  if (b < 25) return 'Faixa esperada para adultos';
  if (b < 30) return 'Acima do esperado para adultos';
  return 'Bem acima do esperado para adultos';
}

export type Professional = 'educador_fisico' | 'medico' | 'nutricionista' | 'fisioterapeuta';
export interface Screening { needsMedicalClearance: boolean; reasons: string[]; team: Professional[]; tips: string[] }

const RED: ConditionId[] = ['cardiaco', 'dor-peito', 'tontura', 'gestante', 'cirurgia', 'hipertensao', 'diabetes', 'respiratorio'];

export function climateTips(c: Climate): string[] {
  switch (c) {
    case 'quente': return ['Treine nas horas mais frescas e beba água antes, durante e depois.', 'Pare se sentir tontura, náusea ou calafrios.'];
    case 'frio': return ['Aqueça mais tempo antes de começar e use camadas de roupa.', 'Mantenha-se hidratado mesmo sem sentir sede.'];
    case 'umido': return ['Prefira local ventilado e roupas leves; o suor evapora menos.', 'Cuidado com piso escorregadio.'];
    case 'seco': return ['Hidrate-se com mais frequência; ar seco aumenta a perda de água.', 'Pessoas com asma devem ter a medicação à mão.'];
    default: return ['Ajuste a roupa e a água à temperatura do dia.'];
  }
}

export function screen(f: HealthForm, age: number): Screening {
  const reasons: string[] = [];
  const hit = f.conditions.filter((c) => RED.includes(c));
  for (const c of hit) reasons.push(CONDITIONS.find((x) => x.id === c)!.label);
  if (age >= 60 && f.currentActivity === 'sedentario' && f.level !== 'bem-estar') reasons.push('Idade a partir de 60 anos, sedentário e nível acima de bem-estar');
  if (f.level === 'competicao' && age >= 40) reasons.push('Nível competição a partir dos 40 anos');
  const team = new Set<Professional>(['educador_fisico']);
  if (reasons.length || age >= 60 || f.level === 'competicao') team.add('medico');
  if (f.goal === 'emagrecimento' || f.ultraProcessedOften || f.mealsPerDay < 3 || f.conditions.includes('diabetes')) team.add('nutricionista');
  if (['osteoporose', 'sarcopenia'].includes(f.goal) || f.conditions.includes('articular') || f.conditions.includes('osteoporose')) team.add('fisioterapeuta');
  const tips = [...climateTips(f.climate)];
  if (f.sleepHours < 6) tips.push('Dormir menos de 6 horas atrapalha a recuperação; priorize o sono.');
  if (f.sittingHours >= 8) tips.push('Levante e caminhe alguns minutos a cada hora sentado.');
  return { needsMedicalClearance: reasons.length > 0, reasons, team: [...team], tips };
}

export function validateForm(f: HealthForm): string[] {
  const e: string[] = [];
  if (!isValidAge(ageFromBirth(f.birthDate))) e.push('Data de nascimento inválida (idade entre 10 e 80 anos).');
  if (f.sex !== 'feminino' && f.sex !== 'masculino') e.push('Informe o sexo (masculino ou feminino).');
  if (f.weightKg < 25 || f.weightKg > 300) e.push('Peso fora do intervalo (25 a 300 kg).');
  if (f.heightCm < 100 || f.heightCm > 230) e.push('Altura fora do intervalo (100 a 230 cm).');
  if (f.minutesPerDay < 5 || f.minutesPerDay > 180) e.push('Tempo por dia entre 5 e 180 minutos.');
  if (f.daysPerWeek < 1 || f.daysPerWeek > 7) e.push('Dias por semana entre 1 e 7.');
  return e;
}

export const PROFESSIONAL_LABEL: Record<Professional, string> = {
  educador_fisico: 'Professor de educação física', medico: 'Médico', nutricionista: 'Nutricionista', fisioterapeuta: 'Fisioterapeuta',
};
export const LEVELS: { id: LevelId; name: string; desc: string }[] = [
  { id: 'bem-estar', name: 'Bem-estar', desc: 'Mexer o corpo com leveza, ganhar disposição e hábito.' },
  { id: 'definir-corpo', name: 'Definir o corpo', desc: 'Treinos mais completos para força e composição corporal.' },
  { id: 'competicao', name: 'Competição', desc: 'Volume e intensidade maiores, com acompanhamento da equipe.' },
];
export const GOALS: { id: GoalId; name: string }[] = [
  { id: 'bem-estar', name: 'Bem-estar' }, { id: 'fit', name: 'Ficar fit' }, { id: 'emagrecimento', name: 'Emagrecimento' },
  { id: 'fortalecimento', name: 'Fortalecimento muscular' }, { id: 'osteoporose', name: 'Osteoporose (saúde dos ossos)' }, { id: 'sarcopenia', name: 'Prevenção de sarcopenia' },
];
