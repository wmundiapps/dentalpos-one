import { Platform } from 'react-native';
import { ExamValues, Flag } from './types';
import { sanitizeFlags } from './rules';

export interface Reading { legivel: boolean; titulo: string; valores: ExamValues; restricoes: Flag[]; orientacoes: string[]; resumo: string }
const BASE = process.env.EXPO_PUBLIC_EXAM_API_URL || (Platform.OS === 'web' ? '' : 'https://wmundi-fit.netlify.app');
export const MAX_FILE_BYTES = 4_000_000;

export async function analyzeExam(file: { base64: string; mediaType: string }): Promise<Reading> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/.netlify/functions/analisar-exame`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consent: true, mediaType: file.mediaType, data: file.base64 }) });
  } catch { throw new Error('Sem conexão. Tente de novo ou preencha os valores manualmente.'); }
  if (res.status === 503) throw new Error('A leitura automática ainda não foi ativada. Preencha os valores manualmente.');
  if (!res.ok) throw new Error('Não foi possível ler este arquivo. Use uma foto nítida ou PDF menor, ou preencha manualmente.');
  const j = await res.json();
  return { legivel: !!j.legivel, titulo: j.titulo ?? 'Exame', valores: j.valores ?? {}, restricoes: sanitizeFlags(j.restricoes), orientacoes: j.orientacoes ?? [], resumo: j.resumo ?? '' };
}
