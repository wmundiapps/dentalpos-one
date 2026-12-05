export const DEFAULT_FUND_PCT = 30;

/** Divide a primeira parcela: parte para o fundo de avaliações e o resto para a plataforma, sem perder centavos. */
export function firstInstallmentSplit(
  installmentCents: number,
  cfg: { evaluationFundPct: number } = { evaluationFundPct: DEFAULT_FUND_PCT },
): { fundCents: number; platformCents: number } {
  const total = Math.max(0, Math.round(installmentCents));
  const pct = Math.min(100, Math.max(0, cfg.evaluationFundPct));
  const fundCents = Math.round((total * pct) / 100);
  return { fundCents, platformCents: total - fundCents };
}

/** Quanto sai do fundo para pagar uma avaliação; o que faltar fica pendente (nunca some). */
export function evaluationPayout(p: { evaluationCents: number; fundBalanceCents: number }): {
  payoutCents: number;
  pendingCents: number;
  insufficient: boolean;
} {
  const need = Math.max(0, Math.round(p.evaluationCents));
  const balance = Math.max(0, Math.round(p.fundBalanceCents));
  const payoutCents = Math.min(need, balance);
  const pendingCents = need - payoutCents;
  return { payoutCents, pendingCents, insufficient: pendingCents > 0 };
}
