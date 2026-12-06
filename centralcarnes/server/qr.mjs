// Destino do QR Code. Modo WhatsApp: o QR abre uma conversa com a loja já com a mensagem escrita;
// o sistema responde com o link do pedido (não precisa de site/domínio próprio no cartaz).
import { onlyDigits } from './util.mjs';

export const PEDIDO_TXT = 'Quero fazer meu pedido';
export function waLink(whatsappStore, produto) {
  const n = onlyDigits(whatsappStore);
  const txt = produto ? `Quero pagar: ${produto.name} [item:${produto.id}]` : PEDIDO_TXT;
  return `https://wa.me/${n}?text=${encodeURIComponent(txt)}`;
}
export const fmtTel = (n) => { const d = onlyDigits(n).replace(/^55/, ''); return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : n; };
/** Mensagem do cliente que pede o link do cardápio/item (não confunde com legenda de comprovante). */
export function pedidoDoTexto(text) {
  const t = String(text || '');
  const item = /\[item:([\w-]{1,40})\]/.exec(t)?.[1];
  if (item) return { item };
  if (/^\s*quero fazer meu pedido\b/i.test(t)) return { item: null };
  return null;
}
