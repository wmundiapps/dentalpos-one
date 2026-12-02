export const parseMoney = (raw: string): number => {
  const s = String(raw || "").replace(/[^\d.,]/g, "");
  if (!s) return NaN;
  const sep = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  const tail = sep >= 0 ? s.slice(sep + 1) : "";
  if (sep >= 0 && tail.length > 0 && tail.length <= 2) return Math.round(Number(`${s.slice(0, sep).replace(/[.,]/g, "")}.${tail}`) * 100) / 100;
  return Number(s.replace(/[.,]/g, ""));
};
export const brl = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dmy = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
