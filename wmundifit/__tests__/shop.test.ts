import { describe, it, expect } from 'vitest';
import { seedShop, artUri, brl, CATEGORIES } from '../src/shop/catalog';

describe('loja', () => {
  const s = seedShop();
  it('tem produtos de todas as categorias e preços válidos', () => {
    for (const c of CATEGORIES) expect(s.products.some((p) => p.category === c)).toBe(true);
    for (const p of s.products) expect(p.priceCents).toBeGreaterThan(0);
    expect(new Set(s.products.map((p) => p.id)).size).toBe(s.products.length);
  });
  it('gera ilustração para cada produto', () => {
    for (const p of s.products) expect(artUri(p.art, p.hue)).toMatch(/^data:image\/svg\+xml;base64,/);
  });
  it('anúncios têm texto e cor', () => {
    expect(s.ads.length).toBeGreaterThan(1);
    for (const a of s.ads) { expect(a.title).toBeTruthy(); expect(a.color).toMatch(/^#/); }
  });
  it('formata reais', () => { expect(brl(7990)).toContain('79,90'); });
});
