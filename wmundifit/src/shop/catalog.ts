export type Category = 'roupas' | 'suplementos' | 'barras' | 'natacao' | 'acessorios' | 'protecao';
export const CATEGORY_LABEL: Record<Category, string> = {
  roupas: 'Roupas', suplementos: 'Suplementos', barras: 'Barras', natacao: 'Natação', acessorios: 'Acessórios', protecao: 'Proteção',
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export type Art = 'camiseta' | 'calca' | 'bermuda' | 'protetor' | 'balanca' | 'pote' | 'barra' | 'garrafa' | 'touca' | 'oculos' | 'halter';
export interface Product { id: string; name: string; category: Category; art: Art; hue: number; priceCents: number; desc: string; photo?: string; active: boolean }
export interface Ad { id: string; advertiser: string; title: string; text: string; cta: string; color: string; route?: string; url?: string; active: boolean }
export interface CartItem { productId: string; qty: number }
export interface Order { id: string; at: number; items: { name: string; qty: number; priceCents: number }[]; totalCents: number }
export interface ShopData { products: Product[]; ads: Ad[]; cart: CartItem[]; orders: Order[] }

export const COLORS = ['#00FFD5', '#FF2BD6', '#B6FF00', '#00B4FF', '#FFC400', '#FF5A00'];
const p = (id: string, name: string, category: Category, art: Art, hue: number, priceCents: number, desc: string): Product => ({ id, name, category, art, hue, priceCents, desc, active: true });

export function seedShop(): ShopData {
  return {
    cart: [], orders: [],
    ads: [
      { id: 'a1', advertiser: 'Seu anúncio aqui', title: 'Sua marca na frente de quem treina', text: 'Anuncie no WMundi Fit e fale com alunos todos os dias. Fale com o Prof. César.', cta: 'Quero anunciar', color: '#00FFD5', route: '/rede/cesar', active: true },
      { id: 'a2', advertiser: 'Loja WMundi Fit', title: 'Treine com estilo', text: 'Camisetas, bermudas e calças de treino com preço de lançamento.', cta: 'Ver a loja', color: '#FF2BD6', route: '/loja', active: true },
      { id: 'a3', advertiser: 'Suplementos', title: 'Whey, creatina e barras', text: 'Monte seu kit de treino. Converse com um nutricionista antes de usar suplementos.', cta: 'Ver suplementos', color: '#B6FF00', route: '/loja', active: true },
      { id: 'a4', advertiser: 'Natação', title: 'Touca e óculos para nadar', text: 'Tudo para a piscina em um só lugar.', cta: 'Ver natação', color: '#00B4FF', route: '/loja', active: true },
    ],
    products: [
      p('p1', 'Camiseta dry fit', 'roupas', 'camiseta', 170, 7990, 'Tecido leve que seca rápido. Vários tamanhos.'),
      p('p2', 'Camiseta regata', 'roupas', 'camiseta', 320, 6990, 'Regata de treino, corte confortável.'),
      p('p3', 'Calça legging de treino', 'roupas', 'calca', 280, 12990, 'Cintura alta, não marca e não fica transparente.'),
      p('p4', 'Calça de moletom', 'roupas', 'calca', 210, 14990, 'Para o aquecimento e para o dia a dia.'),
      p('p5', 'Bermuda de treino', 'roupas', 'bermuda', 30, 8990, 'Bermuda leve com bolso.'),
      p('p6', 'Whey protein 900 g', 'suplementos', 'pote', 340, 15990, 'Suplemento de proteína. Não substitui a alimentação; converse com um nutricionista.'),
      p('p7', 'Creatina 300 g', 'suplementos', 'pote', 15, 12990, 'Suplemento de creatina. Menores de 18 anos só com orientação profissional.'),
      p('p8', 'Barra de cereal (12 un.)', 'barras', 'barra', 45, 3990, 'Caixa com 12 barras de cereal.'),
      p('p9', 'Barra de proteína (12 un.)', 'barras', 'barra', 0, 8990, 'Caixa com 12 barras de proteína.'),
      p('p10', 'Garrafinha 1 litro', 'acessorios', 'garrafa', 190, 4990, 'Com marcação de horários para beber água.'),
      p('p11', 'Par de pesinhos 1 kg', 'acessorios', 'halter', 260, 5990, 'Pesinhos revestidos, para casa e academia.'),
      p('p12', 'Balança digital', 'acessorios', 'balanca', 200, 9990, 'Balança de vidro com visor digital.'),
      p('p13', 'Touca de natação', 'natacao', 'touca', 205, 3490, 'Silicone, serve na maioria das cabeças.'),
      p('p14', 'Óculos de natação', 'natacao', 'oculos', 195, 6990, 'Lentes antiembaçantes e ajuste regulável.'),
      p('p15', 'Protetor bucal', 'protecao', 'protetor', 350, 4990, 'Protetor moldável para lutas e esportes de contato.'),
    ],
  };
}

export const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const uid = () => Math.random().toString(36).slice(2, 9);

/** Ilustração simples do produto (vetor), usada enquanto não há foto. */
export function artUri(art: Art, hue: number): string {
  const c1 = `hsl(${hue},85%,55%)`, c2 = `hsl(${hue},85%,35%)`, w = '#FFFFFF';
  const shapes: Record<Art, string> = {
    camiseta: `<path d="M60 40 L90 28 Q100 44 110 28 L140 40 L162 74 L138 88 L132 74 L132 168 L68 168 L68 74 L62 88 L38 74 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/>`,
    calca: `<path d="M64 24 H136 L146 176 H108 L100 82 L92 176 H54 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="64" y="24" width="72" height="14" fill="${c2}"/>`,
    bermuda: `<path d="M62 40 H138 L150 128 H108 L100 84 L92 128 H50 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="62" y="40" width="76" height="14" fill="${c2}"/>`,
    protetor: `<path d="M44 96 Q100 30 156 96 Q150 150 100 150 Q50 150 44 96 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><path d="M62 100 Q100 70 138 100" fill="none" stroke="${w}" stroke-width="8" stroke-linecap="round"/>`,
    balanca: `<rect x="38" y="48" width="124" height="108" rx="18" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="72" y="68" width="56" height="30" rx="6" fill="${w}"/><text x="100" y="91" font-size="22" font-weight="800" text-anchor="middle" fill="${c2}" font-family="sans-serif">72,4</text>`,
    pote: `<rect x="56" y="34" width="88" height="22" rx="6" fill="${c2}"/><rect x="48" y="56" width="104" height="116" rx="12" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="62" y="84" width="76" height="46" rx="6" fill="${w}"/>`,
    barra: `<rect x="30" y="74" width="140" height="56" rx="14" fill="${c1}" stroke="${c2}" stroke-width="4" transform="rotate(-12 100 102)"/><rect x="50" y="88" width="100" height="26" rx="6" fill="${w}" opacity="0.9" transform="rotate(-12 100 102)"/>`,
    garrafa: `<rect x="82" y="22" width="36" height="22" rx="6" fill="${c2}"/><path d="M76 44 H124 L132 62 V168 Q132 178 122 178 H78 Q68 178 68 168 V62 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="82" y="90" width="36" height="52" rx="8" fill="${w}" opacity="0.85"/>`,
    touca: `<path d="M44 128 Q44 44 100 44 Q156 44 156 128 Z" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="40" y="124" width="120" height="16" rx="8" fill="${c2}"/>`,
    oculos: `<circle cx="66" cy="100" r="30" fill="${w}" stroke="${c2}" stroke-width="8"/><circle cx="134" cy="100" r="30" fill="${w}" stroke="${c2}" stroke-width="8"/><path d="M96 100 H104" stroke="${c2}" stroke-width="8"/><path d="M36 96 L16 90 M164 96 L184 90" stroke="${c1}" stroke-width="8" stroke-linecap="round"/><circle cx="66" cy="100" r="22" fill="${c1}" opacity="0.5"/><circle cx="134" cy="100" r="22" fill="${c1}" opacity="0.5"/>`,
    halter: `<rect x="70" y="92" width="60" height="16" fill="${c2}"/><rect x="40" y="66" width="30" height="68" rx="8" fill="${c1}" stroke="${c2}" stroke-width="4"/><rect x="130" y="66" width="30" height="68" rx="8" fill="${c1}" stroke="${c2}" stroke-width="4"/>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="hsl(${hue},60%,14%)"/><circle cx="100" cy="100" r="86" fill="none" stroke="hsl(${hue},90%,55%)" stroke-width="3"/>${shapes[art]}</svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
