import { useCallback, useEffect, useState } from 'react';
import { getKv, setKv } from '../db';

export type Kind = 'personal' | 'medico' | 'fisioterapeuta' | 'nutricionista' | 'psicologo' | 'outro';
export const KIND_LABEL: Record<Kind, string> = {
  personal: 'Personal trainer', medico: 'Médico', fisioterapeuta: 'Fisioterapeuta', nutricionista: 'Nutricionista', psicologo: 'Psicólogo', outro: 'Outro profissional',
};
export const KINDS = Object.keys(KIND_LABEL) as Kind[];

export interface Service { id: string; title: string; instructions: string; priceCents: number; recurring: boolean; video: boolean }
export interface Student { id: string; name: string; since: number }
export interface Pro { id: string; kind: Kind; kindLabel?: string; name: string; council?: string; bio: string; photo?: string; students: Student[]; services: Service[] }
export interface Msg { id: string; from: 'aluno' | 'pro'; text: string; at: number }
export type PhotoKind = 'antes' | 'progresso' | 'depois';
/** privado: só o aluno e o profissional escolhido veem. divulgacao: o aluno autorizou o uso da imagem. */
export interface Photo {
  id: string; studentId: string; proId?: string; repo: 'privado' | 'divulgacao'; kind: PhotoKind; note: string; at: number; data: string;
  consent?: { at: number; version: string };
}
export interface TeamData {
  photos: Photo[];
  pros: Pro[];
  /** serviços contratados pelo aluno (você): proId -> ids dos serviços */
  paid: Record<string, string[]>;
  /** conversas: "proId:alunoId" -> mensagens */
  chats: Record<string, Msg[]>;
  /** profissional que você administra no painel */
  me: string;
}

const day = 864e5;
const names = ['Ana Beatriz', 'Bruno Lima', 'Carla Mendes', 'Diego Souza', 'Eduarda Reis', 'Felipe Costa', 'Gabriela Nunes', 'Henrique Alves', 'Isabela Rocha', 'João Pedro', 'Karina Dias', 'Lucas Prado', 'Marina Teles', 'Nicolas Braga', 'Olívia Ramos'];
const studs = (n: number): Student[] => names.slice(0, n).map((nm, i) => ({ id: `s${i + 1}`, name: nm, since: Date.now() - (i + 2) * 9 * day }));
const svc = (id: string, title: string, instructions: string, priceCents: number, recurring: boolean, video = false): Service => ({ id, title, instructions, priceCents, recurring, video });

const ph = (label: string, hue: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260"><rect width="200" height="260" fill="hsl(${hue},55%,16%)"/><circle cx="100" cy="64" r="26" fill="hsl(${hue},70%,62%)"/><path d="M52 230 C52 150 70 110 100 110 C130 110 148 150 148 230 Z" fill="hsl(${hue},70%,52%)"/><text x="100" y="250" font-size="16" fill="#fff" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`)}`;

export function seedTeam(): TeamData {
  return {
    photos: [
      { id: 'p1', studentId: 's1', proId: 'cesar', repo: 'privado', kind: 'antes', note: 'Início do ciclo', at: Date.now() - 60 * day, data: ph('Antes (exemplo)', 190) },
      { id: 'p2', studentId: 's1', proId: 'cesar', repo: 'privado', kind: 'depois', note: 'Semana 8', at: Date.now() - 3 * day, data: ph('Depois (exemplo)', 160) },
      { id: 'p3', studentId: 's2', proId: 'cesar', repo: 'divulgacao', kind: 'depois', note: 'Resultado de 3 meses', at: Date.now() - 10 * day, data: ph('Autorizada (exemplo)', 280), consent: { at: Date.now() - 10 * day, version: 'exemplo' } },
    ],
    me: 'cesar',
    paid: {},
    chats: {
      'cesar:s1': [{ id: 'm1', from: 'aluno', text: 'Prof, senti o joelho hoje no agachamento. Posso manter a carga?', at: Date.now() - 3 * 3600e3 }],
      'cesar:s2': [{ id: 'm2', from: 'aluno', text: 'Terminei o treino A. Posso trocar a rosca por martelo?', at: Date.now() - 26 * 3600e3 }],
    },
    pros: [
      { id: 'cesar', kind: 'personal', name: 'Prof. César', council: 'CREF', bio: 'Personal trainer. Treinos individuais, acompanhamento semanal e ajustes pelo chat.', students: studs(12), services: [
        svc('c1', 'Acompanhamento mensal pelo chat', 'Treino personalizado, ajustes semanais e dúvidas pelo chat (resposta em até 24 h úteis).', 19900, true),
        svc('c2', 'Montagem de treino (única)', 'Treino completo de 8 semanas montado para o seu objetivo.', 8900, false),
        svc('c3', 'Aula por vídeo (avulsa)', 'Aula individual de 40 min por videochamada, dentro do app.', 12000, false, true),
      ] },
      { id: 'med', kind: 'medico', name: 'Dra. Helena (Clínica médica)', council: 'CRM', bio: 'Avaliação clínica e liberação para exercícios.', students: studs(5), services: [
        svc('m1', 'Consulta on-line', 'Consulta por vídeo de 30 min, com liberação para exercícios.', 25000, false, true),
        svc('m2', 'Retorno pelo chat (30 dias)', 'Dúvidas e ajustes por 30 dias após a consulta.', 7000, false),
      ] },
      { id: 'fis', kind: 'fisioterapeuta', name: 'Dr. Rafael (Fisioterapia)', council: 'CREFITO', bio: 'Reabilitação, dor e mobilidade.', students: studs(7), services: [
        svc('f1', 'Avaliação on-line', 'Avaliação postural e de dor por vídeo, 40 min.', 15000, false, true),
        svc('f2', 'Plano de reabilitação mensal', 'Exercícios, correções e acompanhamento pelo chat.', 16000, true),
      ] },
      { id: 'nut', kind: 'nutricionista', name: 'Dra. Paula (Nutrição)', council: 'CRN', bio: 'Plano alimentar para o seu objetivo.', students: studs(9), services: [
        svc('n1', 'Plano alimentar (único)', 'Consulta por vídeo e plano alimentar personalizado.', 18000, false, true),
        svc('n2', 'Acompanhamento mensal', 'Ajustes do plano e dúvidas pelo chat.', 12000, true),
      ] },
      { id: 'psi', kind: 'psicologo', name: 'Dr. Marcos (Psicologia)', council: 'CRP', bio: 'Saúde mental, ansiedade e hábitos.', students: studs(4), services: [
        svc('p1', 'Sessão on-line', 'Sessão por vídeo de 50 min.', 20000, false, true),
        svc('p2', 'Pacote mensal (4 sessões)', 'Quatro sessões por vídeo e chat entre elas.', 68000, true, true),
      ] },
    ],
  };
}

export const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const labelOf = (p: Pro) => (p.kind === 'outro' && p.kindLabel ? p.kindLabel : KIND_LABEL[p.kind]);
export const uid = () => Math.random().toString(36).slice(2, 9);
export const hasPaid = (d: TeamData, proId: string) => (d.paid[proId] ?? []).length > 0;

export async function loadTeam(): Promise<TeamData> {
  const d = await getKv<TeamData | null>('team', null);
  if (d) { if (!d.photos) d.photos = []; return d; }
  const s = seedTeam();
  await setKv('team', s);
  return s;
}

/** Estado da rede de profissionais, guardado no aparelho (até existir o servidor). */
export function useTeam() {
  const [data, setData] = useState<TeamData | null>(null);
  useEffect(() => { loadTeam().then(setData); }, []);
  const save = useCallback(async (fn: (d: TeamData) => TeamData) => {
    const cur = await loadTeam();
    const next = fn(cur);
    await setKv('team', next);
    setData(next);
  }, []);
  return { data, save };
}

/** Sala de vídeo estável por profissional e aluno. */
export const roomFor = (proId: string, alunoId: string) => `WMundiFit-${proId}-${alunoId}-${proId.length * 7919 + alunoId.length * 104729}`.replace(/[^A-Za-z0-9-]/g, '');
