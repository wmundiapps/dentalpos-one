/**
 * Gera o SQL que cria o administrador, sem precisar de acesso ao banco neste computador.
 * A senha é lida de ADMIN_PASSWORD e vira um hash bcrypt: o SQL nunca contém a senha.
 * Uso: npx tsx scripts/admin-sql.ts | Set-Clipboard   (depois cole no SQL Editor do Supabase)
 */
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { passwordProblem } from '../lib/security';

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const pass = process.env.ADMIN_PASSWORD || '';
if (!/^[^@\s']+@[^@\s']+\.[^@\s']+$/.test(email)) {
  console.error('ADMIN_EMAIL inválido');
  process.exit(1);
}
const prob = passwordProblem(pass, email);
if (prob) {
  console.error('Senha fraca: ' + prob);
  process.exit(1);
}
const code = (n: number) => crypto.randomBytes(n).toString('hex').slice(0, n).toUpperCase();
const hash = bcrypt.hashSync(pass, 12);
console.log(`insert into users (role, name, email, phone, password_hash, city, state, member_code, referral_code, ads_accepted_at)
select 'admin', 'Administrador', '${email}', '', '${hash}', '—', 'SP', '${code(8)}', '${code(6)}', now()
where not exists (select 1 from users where lower(email) = '${email}');
select id, role, email from users where lower(email) = '${email}';`);
