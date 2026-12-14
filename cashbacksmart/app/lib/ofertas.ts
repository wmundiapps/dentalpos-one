/**
 * Destaques do OffSmart na aba Ofertas do cliente.
 * Só entram aqui vantagens que o próprio sistema entrega de verdade.
 * Ofertas de produtos/serviços das lojas aparecem sozinhas (campanhas e Ads das lojas).
 */
export type Destaque = { titulo: string; texto: string; href: string; cta: string };

export const DESTAQUES: Destaque[] = [
  { titulo: 'Convide um amigo e ganhe 30 dias de Premium', texto: 'Seu amigo também ganha 30 dias. No Premium o seu saldo de cashback nunca vence.', href: '/app/conta', cta: 'Pegar meu código de indicação' },
  { titulo: 'Boas-vindas nas lojas parceiras', texto: 'Muitas lojas oferecem descontos extras na primeira compra. Confirme seu celular na conta para liberar.', href: '/app/lojas', cta: 'Ver lojas com boas-vindas' },
  { titulo: 'Tem nota fiscal guardada? Vira cashback', texto: 'Envie a nota fiscal de uma loja parceira e receba o cashback depois da confirmação.', href: '/app/nota', cta: 'Enviar nota fiscal' },
];
