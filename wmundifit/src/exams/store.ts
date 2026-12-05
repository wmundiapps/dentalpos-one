import { getKv, setKv } from '../db';
import { Exam } from './types';

export const loadExams = () => getKv<Exam[]>('exams', []);
export const saveExams = (l: Exam[]) => setKv('exams', l);
