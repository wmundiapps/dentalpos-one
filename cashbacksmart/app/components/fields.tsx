'use client';

import { useState } from 'react';
import { PercentSelect } from './PercentSelect';
import { CATEGORIES, STATES } from '@/lib/config';

export function Field({ label, name, type = 'text', hint, prefix = 'f', ...rest }: { label: string; name: string; type?: string; hint?: string; prefix?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `${prefix}-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} type={type} {...rest} />
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

export function StateSelect({ defaultValue = 'PR', prefix = 'f' }: { defaultValue?: string; prefix?: string }) {
  return (
    <div className="field">
      <label htmlFor={`${prefix}-state`}>UF</label>
      <select id={`${prefix}-state`} name="state" defaultValue={defaultValue} required>
        {STATES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </div>
  );
}

export function CategorySelect({ defaultValue, prefix = 'f' }: { defaultValue?: string; prefix?: string }) {
  return (
    <div className="field">
      <label htmlFor={`${prefix}-category`}>Ramo</label>
      <select id={`${prefix}-category`} name="category" defaultValue={defaultValue || ''} required>
        <option value="" disabled>
          Escolha
        </option>
        {CATEGORIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </div>
  );
}

export function CashbackFields({ kind: kind0 = 'percent', value = '' }: { kind?: string; value?: string }) {
  const [kind, setKind] = useState(kind0 === 'fixed' ? 'fixed' : 'percent');
  const [pct, setPct] = useState(value && kind === 'percent' ? String(Number(value) || 5) : '5');
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
      <legend style={{ fontWeight: 600, fontSize: '.92rem', marginBottom: 6 }}>Cashback que você vai oferecer</legend>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="seg" role="radiogroup" aria-label="Tipo de cashback">
          <label>
            <input type="radio" name="cashbackKind" value="percent" checked={kind === 'percent'} onChange={() => setKind('percent')} />
            <span>% da compra</span>
          </label>
          <label>
            <input type="radio" name="cashbackKind" value="fixed" checked={kind === 'fixed'} onChange={() => setKind('fixed')} />
            <span>Valor fixo R$</span>
          </label>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          {kind === 'percent' ? (
            <PercentSelect name="cashbackValue" value={pct} onChange={setPct} label="Percentual do cashback" />
          ) : (
            <input name="cashbackValue" aria-label="Valor do cashback" inputMode="decimal" placeholder="ex.: 3,00" defaultValue={kind0 === 'fixed' ? value : ''} required />
          )}
        </div>
      </div>
      <small className="muted" style={{ display: 'block', marginTop: 6 }}>
        O cashback é sempre um percentual pequeno da compra e nunca passa de 50% do valor pago. Você pode criar outras regras depois: dias da semana, compra mínima, teto e validade.
      </small>
    </fieldset>
  );
}

/** Tipo e valor da promoção de boas-vindas (percentual por seletor, máximo 50%) */
export function WelcomeValueFields() {
  const [kind, setKind] = useState('percent');
  return (
    <div className="grid-2">
      <div className="field">
        <label htmlFor="f-wkind">Tipo</label>
        <select id="f-wkind" name="welcomeKind" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="percent">% da compra</option>
          <option value="fixed">Valor fixo (R$)</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="f-wvalue">Valor</label>
        {kind === 'percent' ? (
          <PercentSelect id="f-wvalue" name="welcomeValue" defaultValue={30} label="Percentual da promoção" />
        ) : (
          <input id="f-wvalue" name="welcomeValue" inputMode="decimal" defaultValue="5,00" />
        )}
        <small className="muted">ex.: 30% na primeira compra. O cashback nunca passa de 50% do valor da compra.</small>
      </div>
    </div>
  );
}
