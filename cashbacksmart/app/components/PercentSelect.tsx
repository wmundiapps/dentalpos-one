'use client';

/** Seletor de percentual de cashback (máximo 50% da compra) */
export const PERCENT_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50];

export function PercentSelect({ id, name, defaultValue = 5, value, onChange, label = 'Percentual de cashback' }: { id?: string; name: string; defaultValue?: number; value?: string; onChange?: (v: string) => void; label?: string }) {
  const controlled = value !== undefined;
  return (
    <select
      id={id}
      name={name}
      aria-label={label}
      {...(controlled ? { value, onChange: (e) => onChange?.(e.target.value) } : { defaultValue: String(defaultValue) })}
    >
      {PERCENT_OPTIONS.map((p) => (
        <option key={p} value={p}>{String(p).replace('.', ',')}% da compra</option>
      ))}
    </select>
  );
}
