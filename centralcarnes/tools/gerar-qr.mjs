// Gera os QR Codes para imprimir.
//   npm run qr -- https://ENDERECO-DO-SISTEMA            (entrada + todos os produtos do cardápio padrão)
// Saída em ./entregaveis/qr/: SVG (vetor, para gráfica), PNG (alta resolução) e cartaz A4 em HTML (e PDF se o Playwright existir).
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { posterHtml } from '../server/index.mjs';
import { db } from '../server/store.mjs';
import { money } from '../server/util.mjs';

const url = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(url)) { console.error('Use: npm run qr -- https://endereco-do-sistema   (sem / no final)'); process.exit(1); }
const suffix = process.argv[3] || '';
const out = path.resolve('entregaveis/qr' + suffix);
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync('web/cartaz.css', path.join(out, 'cartaz.css'));
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
fs.copyFileSync('web/assets/logo.png', path.join(out, 'assets/logo.png'));
fs.mkdirSync(path.join(out, 'js'), { recursive: true });
fs.copyFileSync('web/js/print.js', path.join(out, 'js/print.js'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const alvos = [{ id: 'entrada', link: url + '/', titulo: 'Pague pelo celular', sub: 'e retire pela senha — sem fila no caixa' },
  ...db.products.filter((p) => p.available).map((p) => ({ id: p.id, link: `${url}/?p=${p.id}`, titulo: p.name, sub: p.kind === 'peso' ? `${money(p.price)} por kg · valor final após pesar` : money(p.price) }))];
for (const a of alvos) {
  const svg = await QRCode.toString(a.link, { type: 'svg', margin: 2, errorCorrectionLevel: 'H' });
  fs.writeFileSync(path.join(out, `qr-${a.id}.svg`), svg);
  await QRCode.toFile(path.join(out, `qr-${a.id}.png`), a.link, { margin: 2, width: 1200, errorCorrectionLevel: 'H' });
  const inline = await QRCode.toString(a.link, { type: 'svg', margin: 1, errorCorrectionLevel: 'H' });
  fs.writeFileSync(path.join(out, `cartaz-${a.id}.html`), posterHtml({ svg: inline, url: a.link, titulo: a.titulo, sub: a.sub, esc, loja: db.settings.storeName }).replace('/cartaz.css', 'cartaz.css').replace('/assets/', 'assets/').replace('/js/', 'js/'));
}
console.log(`Gerados ${alvos.length} cartazes em ${out}\nEndereço usado: ${url}`);
process.exit(0);
