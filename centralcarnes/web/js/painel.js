import { h, api, clear, beep } from './common.js';
const app = document.getElementById('app');
let prev = new Set();
async function tick() {
  try {
    const d = await api('/api/painel');
    const now = new Set(d.prontos.map((x) => x.senha));
    if ([...now].some((s) => !prev.has(s))) beep(3, 988);
    prev = now;
    const t = (x) => h('div', { class: 'tk' }, h('b', {}, x.senha), h('span', {}, x.nome));
    clear(app).append(
      h('div', { class: 'top' }, h('img', { src: '/assets/logo.png', alt: '' }), h('div', { class: 't' }, h('b', {}, 'Central Carnes'), h('span', {}, 'Retire seu pedido quando sua senha aparecer'))),
      h('div', { class: 'cols' }, h('div', { class: 'pronto' }, h('h2', {}, '✅ Prontos — retire no balcão'), h('div', { class: 'big' }, d.prontos.length ? d.prontos.map(t) : h('p', { style: 'opacity:.6;font-size:1.6rem' }, 'Nenhum pedido pronto agora'))),
        h('div', { class: 'fila' }, h('h2', {}, 'Em preparo'), h('div', { class: 'big' }, d.fila.map(t)))));
  } catch {}
}
tick(); setInterval(tick, 4000);
document.body.addEventListener('click', () => beep(0), { once: true });
