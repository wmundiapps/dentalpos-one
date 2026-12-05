// Prévia no navegador: banco em memória (no aparelho é SQLite de verdade).
const KEY = 'wmundifit-web';
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
const kv = new Map(saved.kv || []); const rows = saved.rows || { measurements: [], consents: [], workouts: [] };
let id = saved.id || 1;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ kv: [...kv], rows, id })); } catch (e) {} };
const db = {
  execAsync: async () => {},
  runAsync: async (sql, ...a) => { setTimeout(persist, 0);
    if (/INTO kv/.test(sql)) kv.set(a[0], a[1]);
    else if (/INTO measurements/.test(sql)) rows.measurements.push({ id: id++, kind: a[0], v1: a[1], v2: a[2], v3: a[3], quality: a[4], context: a[5], note: a[6], source: a[7], at: a[8] });
    else if (/INTO consents/.test(sql)) rows.consents.push({ document_id: a[0], version: a[1], accepted_at: a[2], accepted_by: a[3], responsible_name: a[4] });
    else if (/INTO workouts/.test(sql)) rows.workouts.push({ id: id++, title: a[0], seconds: a[1], exercises: a[2], at: a[3] });
    else if (/DELETE FROM measurements WHERE/.test(sql)) rows.measurements = rows.measurements.filter((m) => m.id !== a[0]);
    else if (/DELETE FROM/.test(sql)) { kv.clear(); rows.measurements = []; rows.consents = []; rows.workouts = []; }
  },
  getFirstAsync: async (sql, k) => (kv.has(k) ? { v: kv.get(k) } : null),
  getAllAsync: async (sql) => (/measurements/.test(sql) ? [...rows.measurements].sort((a, b) => b.at - a.at) : /consents/.test(sql) ? rows.consents : rows.workouts),
};
module.exports = { openDatabaseAsync: async () => db };
