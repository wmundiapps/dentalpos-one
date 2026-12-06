// Armazenamento simples em arquivo JSON (suficiente para 1 loja / demonstrativo).
// Para produção com várias lojas: ver backend/prisma/manual-migrations (SQL em docs/).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || new URL('../data', import.meta.url).pathname);
fs.mkdirSync(path.join(DATA_DIR, 'receipts'), { recursive: true });
const FILE = path.join(DATA_DIR, 'db.json');

const seed = () => ({
  settings: {
    storeName: 'Central Carnes',
    tagline: 'Venda de carnes nobres e assados',
    // Dados de recebimento Pix informados pelo estabelecimento (chave CNPJ — não é segredo, mas é editável em /admin).
    pixKey: '56993342000104',
    pixName: 'EMPORIO CENTRAL CONVENIENCIA LTDA',
    pixCity: 'PARANA',
    bankName: 'ITAÚ UNIBANCO S.A',
    whatsappStore: '5544997579061',
    openTime: '07:30',
    closeTime: '13:30',
    lastPickup: '13:00',
    prepMinutes: 20,
    payWindowMinutes: 10,
    onlineEnabled: true,
    welcome: 'Pague pelo celular e retire pela senha — sem fila no caixa.',
  },
  products: [
    { id: 'frango-assado', name: 'Frango assado', category: 'Assados', kind: 'unit', price: 3990, available: true, online: true, note: 'Inteiro, quentinho' },
    { id: 'costela-assada', name: 'Costela assada (porção)', category: 'Assados', kind: 'unit', price: 5990, available: true, online: true, note: '' },
    { id: 'lasanha', name: 'Lasanha à bolonhesa (bandeja)', category: 'Assados', kind: 'unit', price: 2990, available: true, online: true, note: 'Serve 2 pessoas' },
    { id: 'picanha', name: 'Picanha', category: 'Carnes nobres', kind: 'peso', price: 8990, available: true, online: true, note: 'Preço por kg — valor final após pesar' },
    { id: 'maminha', name: 'Maminha', category: 'Carnes nobres', kind: 'peso', price: 6990, available: true, online: true, note: 'Preço por kg — valor final após pesar' },
    { id: 'file-mignon', name: 'Filé mignon', category: 'Carnes nobres', kind: 'peso', price: 9490, available: true, online: true, note: 'Preço por kg — valor final após pesar' },
    { id: 'linguica', name: 'Linguiça toscana', category: 'Churrasco', kind: 'peso', price: 2890, available: true, online: true, note: 'Preço por kg — valor final após pesar' },
    { id: 'carvao', name: 'Carvão 3 kg', category: 'Mercearia', kind: 'unit', price: 1990, available: true, online: false, note: 'Só no balcão' },
  ],
  customers: [],
  orders: [],
  inbox: [],
  outbox: [],
  seenMessages: [],
  counters: { date: '', seq: { P: 0, O: 0 } },
});

let db;
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { db = seed(); }
for (const k of Object.keys(seed())) if (db[k] === undefined) db[k] = seed()[k];

let timer = null;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(flush, 150);
}
export function flush() {
  clearTimeout(timer);
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}
process.on('exit', () => { try { flush(); } catch {} });
if (!fs.existsSync(FILE)) flush();

export { db };

/** Segredos locais (assinatura de sessão e PINs) — gerados uma vez, ficam só no servidor. */
const SECRETS = path.join(DATA_DIR, 'secrets.json');
export function loadSecrets() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SECRETS, 'utf8')); } catch {}
  let changed = false, novos = [];
  if (!s.session) { s.session = crypto.randomBytes(32).toString('hex'); changed = true; }
  if (!process.env.STAFF_PIN && !s.staffPin) { s.staffPin = String(crypto.randomInt(100000, 999999)); changed = true; novos.push('atendente'); }
  if (!process.env.ADMIN_PIN && !s.adminPin) { s.adminPin = String(crypto.randomInt(100000, 999999)); changed = true; novos.push('gerente'); }
  if (changed) fs.writeFileSync(SECRETS, JSON.stringify(s), { mode: 0o600 });
  return {
    session: process.env.SESSION_SECRET || s.session,
    staffPin: process.env.STAFF_PIN || s.staffPin,
    adminPin: process.env.ADMIN_PIN || s.adminPin,
    novos,
  };
}
