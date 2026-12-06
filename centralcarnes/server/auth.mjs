import crypto from 'node:crypto';
import { db, loadSecrets } from './store.mjs';
import { safeEqual, sha256 } from './util.mjs';

export const secrets = loadSecrets();
const b64 = (b) => Buffer.from(b).toString('base64url');
const mac = (s) => crypto.createHmac('sha256', secrets.session).update(s).digest('base64url');

export function makeStaffToken(role) {
  const body = b64(JSON.stringify({ role, exp: Date.now() + 12 * 3600000 }));
  return `${body}.${mac(body)}`;
}
export function readStaffToken(tok) {
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig || !safeEqual(sig, mac(body))) return null;
  try { const d = JSON.parse(Buffer.from(body, 'base64url')); return d.exp > Date.now() && ['atendente', 'gerente'].includes(d.role) ? d : null; } catch { return null; }
}
export const roleForPin = (pin) => (safeEqual(pin, secrets.adminPin) ? 'gerente' : safeEqual(pin, secrets.staffPin) ? 'atendente' : null);

export function cookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}
export const staffFrom = (req) => readStaffToken(cookie(req, 'cc_staff'));

export function newCustomerToken() { return crypto.randomBytes(32).toString('hex'); }
export function customerFrom(req) {
  const t = /^Bearer (\w{64})$/.exec(req.headers.authorization || '')?.[1];
  if (!t) return null;
  const h = sha256(t);
  return db.customers.find((c) => c.tokenHash === h) || null;
}

// limitador simples em memória
const hits = new Map();
export function limited(key, max, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return arr.length > max;
}
