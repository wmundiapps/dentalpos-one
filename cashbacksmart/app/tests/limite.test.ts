import { describe, expect, it } from 'vitest';
import { cashbackFor, saveRule } from '@/lib/services/cashback';
import { registerBusiness, registerConsumer } from '@/lib/services/accounts';
import { one } from '@/lib/db';
import { genCNPJ, genCPF } from './helpers';

const rule = (o: any) => ({ id: 'x', title: 't', kind: 'percent', value: 500, active: true, min_purchase_cents: 0, max_cashback_cents: null, weekdays: null, starts_at: null, ends_at: null, ...o });

describe('trava de cashback', () => {
  it('nunca passa de 50% da compra, nem do limite por compra', () => {
    expect(cashbackFor(rule({ kind: 'percent', value: 8000 }) as any, 10000, new Date())).toBe(5000);
    expect(cashbackFor(rule({ kind: 'fixed', value: 9000 }) as any, 10000, new Date())).toBe(5000);
    expect(cashbackFor(rule({ kind: 'percent', value: 5000 }) as any, 100000000, new Date())).toBe(100000);
    expect(cashbackFor(rule({ kind: 'percent', value: 500 }) as any, 10000, new Date())).toBe(500);
  });
  it('bloqueia regra e cadastro acima de 50%; exige o aviso legal do cliente', async () => {
    const b = await registerBusiness({ name: 'Dono L', email: 'dono-limite@t.com', phone: '44988880000', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', businessName: 'Loja L', cnpj: genCNPJ(321), category: 'Alimentação', cashbackKind: 'percent', cashbackValue: 500, acceptAds: true });
    await expect(saveRule(b.businessId, b.id, { title: 'Alta', kind: 'percent', value: 5100 })).rejects.toThrow('50%');
    await expect(saveRule(b.businessId, b.id, { title: 'Baixa', kind: 'percent', value: 49 })).rejects.toThrow('0,5%');
    await saveRule(b.businessId, b.id, { title: 'Mín', kind: 'percent', value: 50 });
    await saveRule(b.businessId, b.id, { title: 'Máx', kind: 'percent', value: 5000 });
    await expect(registerBusiness({ name: 'Dono M', email: 'dono-limite2@t.com', phone: '44988880000', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', businessName: 'Loja M', cnpj: genCNPJ(322), category: 'Alimentação', cashbackKind: 'percent', cashbackValue: 6000, acceptAds: true })).rejects.toThrow('50%');
    await expect(registerConsumer({ name: 'Cli L', email: 'cli-limite@t.com', phone: '44991112222', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', cpf: genCPF(654), acceptAds: true } as any)).rejects.toThrow('aviso legal');
    const c = await registerConsumer({ name: 'Cli L', email: 'cli-limite@t.com', phone: '44991112222', password: 'Senha#2026ok', city: 'Maringá', state: 'PR', cpf: genCPF(654), acceptAds: true, acceptCashbackTerms: true });
    const u = await one<any>('select promo_consent_version v from users where id=$1', [c.id]);
    expect(u.v).toBe('v3-2026-12');
  });
});
