import crypto from 'node:crypto';

export const uid = () => crypto.randomUUID();
export const onlyDigits = (s) => String(s ?? '').replace(/\D/g, '');

export function isValidCpf(raw) {
  const c = onlyDigits(raw);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (const t of [9, 10]) {
    let s = 0;
    for (let i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i);
    const d = ((s * 10) % 11) % 10;
    if (d !== Number(c[t])) return false;
  }
  return true;
}
export const maskCpf = (cpf) => { const c = onlyDigits(cpf); return c.length === 11 ? `***.***.***-${c.slice(9)}` : ''; };

/** Telefone BR → 55DDNXXXXXXXX (só dígitos). */
export function normalizePhone(raw) {
  let d = onlyDigits(raw);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  return '55' + d;
}
/** WhatsApp antigo às vezes vem sem o 9º dígito: compara DDD + últimos 8. */
export function samePhone(a, b) {
  const x = normalizePhone(a), y = normalizePhone(b);
  if (!x || !y) return false;
  return x.slice(2, 4) === y.slice(2, 4) && x.slice(-8) === y.slice(-8);
}

export const money = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
export function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ---- Horário de Brasília (sem horário de verão desde 2019: UTC-3 fixo) ----
const BR_OFFSET_MIN = -180;
export function brParts(date = new Date()) {
  const d = new Date(date.getTime() + BR_OFFSET_MIN * 60000);
  const iso = d.toISOString();
  return { date: iso.slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), weekday: d.getUTCDay() };
}
export const hhmmToMin = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
export const minToHhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export function brIso(dateStr, minutes) { return `${dateStr}T${minToHhmm(minutes)}:00-03:00`; }
export function addDays(dateStr, n) { const d = new Date(dateStr + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
