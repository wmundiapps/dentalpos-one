import { h, api, money, clear, toast, reaisToCents, hhmm } from './common.js';
const app = document.getElementById('app');
const S = { d: null, tab: 'produtos' };

function login(msg) {
  const pin = h('input', { type: 'password', class: 'pin', inputmode: 'numeric', autocomplete: 'off' });
  const err = h('div', { class: 'alert bad ' + (msg ? '' : 'hide') }, msg);
  const f = h('form', { class: 'card', style: 'max-width:380px;margin:12vh auto' }, h('div', { class: 'center' }, h('img', { src: '/assets/logo.png', width: 90, height: 90, alt: '' }), h('h2', {}, 'Administração'), h('p', { class: 'muted' }, 'PIN do gerente')), pin, err, h('button', { class: 'btn ouro block', style: 'margin-top:12px' }, 'Entrar'));
  f.addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await api('/api/staff/login', { method: 'POST', body: { pin: pin.value } }); if (r.role !== 'gerente') { await api('/api/staff/logout', { method: 'POST' }); throw new Error('Este PIN não é do gerente.'); } load(); } catch (x) { err.textContent = x.message; err.classList.remove('hide'); pin.value = ''; } });
  clear(app).append(f);
}
async function load() { try { S.d = await api('/api/admin/settings'); S.rep = await api('/api/admin/report'); S.out = await api('/api/staff/outbox'); render(); } catch (e) { login(e.status === 401 || e.status === 403 ? '' : e.message); } }

const field = (label, input) => h('div', {}, h('label', {}, label), input);
const inp = (v, type = 'text') => h('input', { type, value: v ?? '' });

function render() {
  const tabs = [['produtos', 'Produtos e preços'], ['loja', 'Loja e horários'], ['pagto', 'Pagamento e WhatsApp'], ['qr', 'QR Codes para imprimir'], ['dia', 'Resumo do dia']];
  clear(app).append(h('div', { class: 'top' }, h('img', { src: '/assets/logo.png', alt: '' }), h('div', { class: 't' }, h('b', {}, 'Central Carnes — Administração'), h('span', {}, 'Gerente')), h('a', { class: 'btn sm ghost', href: '/tablet' }, 'Tablet')),
    h('div', { class: 'wrap', style: 'max-width:900px' }, h('div', { class: 'chips' }, tabs.map(([k, t]) => h('button', { class: 'chip' + (S.tab === k ? ' on' : ''), onclick: () => { S.tab = k; render(); } }, t))), TABS[S.tab]()));
}

const TABS = {
  produtos() {
    const rows = S.d.products.map((p) => {
      const name = inp(p.name), cat = inp(p.category), price = inp((p.price / 100).toFixed(2).replace('.', ',')), kind = h('select', {}, h('option', { value: 'unit', selected: p.kind === 'unit' }, 'Unidade'), h('option', { value: 'peso', selected: p.kind === 'peso' }, 'Por kg (pesar)'));
      const av = h('input', { type: 'checkbox', checked: p.available }), on = h('input', { type: 'checkbox', checked: p.online });
      return h('tr', {}, h('td', {}, name), h('td', {}, cat), h('td', {}, kind), h('td', {}, price), h('td', {}, av), h('td', {}, on), h('td', {}, h('button', { class: 'btn sm', onclick: async () => { try { await api('/api/admin/products/' + p.id, { method: 'PUT', body: { name: name.value, category: cat.value, kind: kind.value, price: reaisToCents(price.value), available: av.checked, online: on.checked } }); toast('Salvo', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); } } }, 'Salvar')));
    });
    const n = { name: inp(''), cat: inp('Assados'), price: inp(''), kind: h('select', {}, h('option', { value: 'unit' }, 'Unidade'), h('option', { value: 'peso' }, 'Por kg (pesar)')) };
    return h('div', {}, h('div', { class: 'alert info' }, 'Preços de exemplo — ajuste aos valores reais. "Por kg" deixa o valor aberto: o atendente pesa e o cliente paga depois. Para tirar um item do cardápio, desmarque "Tem hoje" (nada é apagado).'),
      h('div', { class: 'card', style: 'overflow-x:auto' }, h('table', {}, h('thead', {}, h('tr', {}, ['Produto', 'Categoria', 'Tipo', 'Preço (R$)', 'Tem hoje', 'Online', ''].map((t) => h('th', {}, t)))), h('tbody', {}, rows))),
      h('div', { class: 'card' }, h('h3', {}, 'Adicionar produto'), h('div', { class: 'row wrapr' }, field('Nome', n.name), field('Categoria', n.cat), field('Tipo', n.kind), field('Preço (R$ — por kg se for "Por kg")', n.price)),
        h('button', { class: 'btn ok', style: 'margin-top:10px', onclick: async () => { try { await api('/api/admin/products', { method: 'POST', body: { name: n.name.value, category: n.cat.value, kind: n.kind.value, price: reaisToCents(n.price.value) } }); toast('Adicionado', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); } } }, 'Adicionar')));
  },
  loja() {
    const s = S.d.settings, f = { openTime: inp(s.openTime, 'time'), closeTime: inp(s.closeTime, 'time'), lastPickup: inp(s.lastPickup, 'time'), prepMinutes: inp(s.prepMinutes, 'number'), payWindowMinutes: inp(s.payWindowMinutes, 'number'), storeName: inp(s.storeName), tagline: inp(s.tagline), welcome: inp(s.welcome) };
    const on = h('input', { type: 'checkbox', checked: s.onlineEnabled });
    return h('div', { class: 'card' }, h('div', { class: 'row wrapr' }, field('Abre às', f.openTime), field('Fecha às', f.closeTime), field('Retirar até (último horário)', f.lastPickup)),
      h('div', { class: 'row wrapr' }, field('Tempo de preparo (min)', f.prepMinutes), field('Tempo para pagar (min)', f.payWindowMinutes)),
      field('Nome da loja', f.storeName), field('Slogan', f.tagline), field('Mensagem de boas-vindas', f.welcome),
      h('label', { class: 'row', style: 'font-weight:400;margin-top:12px' }, on, 'Aceitar pedidos online (retirada com horário)'),
      h('button', { class: 'btn ok', style: 'margin-top:12px', onclick: () => save({ ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.value])), onlineEnabled: on.checked }) }, 'Salvar'));
  },
  pagto() {
    const s = S.d.settings, f = { pixKey: inp(s.pixKey), pixName: inp(s.pixName), pixCity: inp(s.pixCity), whatsappStore: inp(s.whatsappStore) };
    const st = (ok, t) => h('span', { class: 'badge ' + (ok ? 'ok' : 'warn') }, (ok ? '✔ ' : '• ') + t);
    return h('div', {}, h('div', { class: 'card' }, h('h3', {}, 'Situação das ligações'), h('div', { class: 'row wrapr' }, st(true, 'Modo de pagamento: ' + S.d.mode), st(S.d.asaasConfigured, 'Asaas ' + (S.d.asaasConfigured ? 'ligado' : 'não ligado')), st(S.d.whatsappConfigured, 'WhatsApp ' + (S.d.whatsappConfigured ? 'ligado' : 'não ligado'))),
      h('p', { class: 'small muted' }, 'As chaves (Asaas e WhatsApp) ficam só no servidor, nunca nesta tela. Veja os passos em docs/INSTRUCOES-ASAAS.md e docs/INSTRUCOES-WHATSAPP.md.')),
      h('div', { class: 'card' }, h('h3', {}, 'Recebimento por Pix (chave)'), field('Chave Pix', f.pixKey), field('Nome do recebedor (como no banco)', f.pixName), field('Cidade', f.pixCity), field('WhatsApp da loja (só números, com 55)', f.whatsappStore),
        h('button', { class: 'btn ok', style: 'margin-top:12px', onclick: () => save(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.value]))) }, 'Salvar')),
      h('div', { class: 'card' }, h('h3', {}, 'Últimas mensagens de WhatsApp enviadas'), S.out.length ? S.out.map((m) => h('div', { class: 'small', style: 'padding:4px 0;border-top:1px solid #e3e6f2' }, h('b', {}, `${hhmm(m.at)} → ${m.to}`), ` (${m.via})`, h('div', { class: 'muted' }, m.text))) : h('p', { class: 'muted small' }, 'Nenhuma ainda.')));
  },
  qr() {
    return h('div', {}, h('div', { class: 'alert info' }, 'Estes QR abrem o WhatsApp da loja com a mensagem já escrita. O cliente toca em Enviar e recebe o link do pedido. Não precisa de domínio no cartaz. Confira o número em "Pagamento e WhatsApp" e imprima (A4).'),
      h('div', { class: 'card' }, h('h3', {}, 'QR da entrada'), h('p', { class: 'small muted' }, 'Abre o cardápio completo.'), h('a', { class: 'btn ouro', href: '/cartaz', target: '_blank' }, '🖨 Cartaz da entrada')),
      h('div', { class: 'card' }, h('h3', {}, 'QR por item'), h('p', { class: 'small muted' }, 'Cada QR abre direto o pagamento daquele item (ex.: frango assado no balcão).'), S.d.products.map((p) => h('div', { class: 'row sp', style: 'padding:6px 0;border-top:1px solid #e3e6f2' }, h('span', {}, p.name), h('a', { class: 'btn sm ghost', href: '/cartaz?p=' + encodeURIComponent(p.id), target: '_blank' }, 'Cartaz')))));
  },
  dia() {
    const r = S.rep;
    return h('div', { class: 'card' }, h('h3', {}, 'Hoje'), h('p', {}, h('b', {}, r.pedidosPagos), ' pedidos pagos · ', h('b', {}, money(r.totalCents))), Object.entries(r.porForma).map(([k, v]) => h('div', { class: 'row sp small' }, h('span', {}, k.replace('/banco', ' (banco)').replace('/vendedor', ' (conferido pelo vendedor)').replace('/demo', ' (simulado)')), h('b', {}, money(v)))), r.alertas ? h('div', { class: 'alert bad' }, `${r.alertas} pedido(s) com alerta de segurança no tablet.`) : null);
  },
};
async function save(body) { try { await api('/api/admin/settings', { method: 'PUT', body }); toast('Salvo', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); } }
load();
