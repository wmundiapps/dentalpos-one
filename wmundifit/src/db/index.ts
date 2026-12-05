import * as SQLite from 'expo-sqlite';
import { Measurement } from '../vitals/stats';

let dbp: Promise<SQLite.SQLiteDatabase> | null = null;
export function db() {
  if (!dbp) {
    dbp = (async () => {
      const d = await SQLite.openDatabaseAsync('wmundifit.db');
      await d.execAsync(`PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS measurements(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, v1 REAL NOT NULL, v2 REAL, v3 REAL, quality REAL, context TEXT NOT NULL DEFAULT 'repouso', note TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual', at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS idx_m_at ON measurements(at);
        CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS consents(id INTEGER PRIMARY KEY AUTOINCREMENT, document_id TEXT NOT NULL, version TEXT NOT NULL, accepted_at TEXT NOT NULL, accepted_by TEXT NOT NULL, responsible_name TEXT, responsible_cpf TEXT, responsible_rel TEXT, signature TEXT);
        CREATE TABLE IF NOT EXISTS workouts(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, seconds INTEGER NOT NULL, exercises INTEGER NOT NULL, at INTEGER NOT NULL);`);
      return d;
    })();
  }
  return dbp;
}

export async function getKv<T>(k: string, fallback: T): Promise<T> {
  const r = await (await db()).getFirstAsync<{ v: string }>('SELECT v FROM kv WHERE k=?', k);
  return r ? (JSON.parse(r.v) as T) : fallback;
}
export async function setKv(k: string, v: unknown) {
  await (await db()).runAsync('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v));
}

export async function addMeasurement(m: Measurement) {
  await (await db()).runAsync('INSERT INTO measurements(kind,v1,v2,v3,quality,context,note,source,at) VALUES(?,?,?,?,?,?,?,?,?)',
    m.kind, m.v1, m.v2 ?? null, m.v3 ?? null, m.quality ?? null, m.context, m.note, m.source, m.at);
}
export async function listMeasurements(): Promise<Measurement[]> {
  return (await db()).getAllAsync<Measurement>('SELECT id,kind,v1,v2,v3,quality,context,note,source,at FROM measurements ORDER BY at DESC');
}
export async function deleteMeasurement(id: number) { await (await db()).runAsync('DELETE FROM measurements WHERE id=?', id); }

export interface ConsentRow { document_id: string; version: string; accepted_at: string; accepted_by: string; responsible_name: string | null }
export async function saveConsent(c: { documentId: string; version: string; acceptedBy: string; responsibleName?: string; responsibleCpf?: string; responsibleRelationship?: string; signature?: string }) {
  await (await db()).runAsync('INSERT INTO consents(document_id,version,accepted_at,accepted_by,responsible_name,responsible_cpf,responsible_rel,signature) VALUES(?,?,?,?,?,?,?,?)',
    c.documentId, c.version, new Date().toISOString(), c.acceptedBy, c.responsibleName ?? null, c.responsibleCpf ?? null, c.responsibleRelationship ?? null, c.signature ?? null);
}
export async function listConsents(): Promise<ConsentRow[]> {
  return (await db()).getAllAsync<ConsentRow>('SELECT document_id,version,accepted_at,accepted_by,responsible_name FROM consents ORDER BY id DESC');
}
export async function addWorkout(title: string, seconds: number, exercises: number) {
  await (await db()).runAsync('INSERT INTO workouts(title,seconds,exercises,at) VALUES(?,?,?,?)', title, seconds, exercises, Date.now());
}
export async function listWorkouts() {
  return (await db()).getAllAsync<{ id: number; title: string; seconds: number; exercises: number; at: number }>('SELECT * FROM workouts ORDER BY at DESC LIMIT 100');
}
export async function wipeAll() {
  const d = await db();
  await d.execAsync('DELETE FROM measurements; DELETE FROM kv; DELETE FROM consents; DELETE FROM workouts;');
}
