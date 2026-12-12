const int = (name: string, def: number) => {
  const v = process.env[name];
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : def;
};

export const config = {
  appName: 'Cashbacksmart',
  appUrl: process.env.APP_URL || 'http://localhost:3000',

  // Cliente: grátis. Premium opcional (saldo nunca expira): R$ 4/mês, cobrado uma vez por ano
  premiumMonthlyCents: int('PREMIUM_MONTHLY_CENTS', 400),
  // Loja: 30 dias grátis, depois R$ 49,90/mês. Sem taxa sobre o cashback (a taxa fica desligada: CASHBACK_FEE_BPS=0)
  businessTrialDays: int('BUSINESS_TRIAL_DAYS', 30),
  businessMonthlyCents: int('BUSINESS_MONTHLY_CENTS', 4990),
  cashbackFeeBps: int('CASHBACK_FEE_BPS', 0),
  feeBase: (process.env.FEE_BASE === 'granted' ? 'granted' : 'redeemed') as 'granted' | 'redeemed',
  feeDuringTrial: process.env.FEE_DURING_TRIAL !== '0',

  invoiceDueDays: int('INVOICE_DUE_DAYS', 3),
  graceDays: int('GRACE_DAYS', 5),
  cancelWindowDays: int('CANCEL_WINDOW_DAYS', 7),
  localCampaignsPerMonth: int('LOCAL_CAMPAIGNS_PER_MONTH', 4),
  // Cashbacksmart Ads: libera com esta base mínima de clientes da loja; preço por mensagem e recarga mínima (centavos)
  adsMinAudience: int('ADS_MIN_AUDIENCE', 500),
  adsPricePerMessageCents: int('ADS_PRICE_PER_MESSAGE_CENTS', 10),
  adsMinTopupCents: int('ADS_MIN_TOPUP_CENTS', 5000),
  redemptionCodeMinutes: int('REDEMPTION_CODE_MINUTES', 15),
  // Teto de cashback: nunca mais que 50% do valor da compra (5000 = 50%) e um limite absoluto por compra (centavos)
  minCashbackBps: int('MIN_CASHBACK_BPS', 50),
  maxCashbackBps: int('MAX_CASHBACK_BPS', 5000),
  maxCashbackPerPurchaseCents: int('MAX_CASHBACK_PER_PURCHASE_CENTS', 100000),
  platformNoticeEmail: process.env.PLATFORM_NOTICE_EMAIL || '',
  minExpiresDays: int('MIN_EXPIRES_DAYS', 30),
  // Validade padrão do cashback de quem não assina o Premium (quem assina nunca perde o saldo)
  defaultExpiresDays: int('DEFAULT_EXPIRES_DAYS', 30),

  // Indicação: o indicado ganha 30 dias de Premium e quem indicou ganha +30 dias (até 12 por ano)
  referralBonusDays: int('REFERRAL_BONUS_DAYS', 30),
  referralMaxPerYear: int('REFERRAL_MAX_PER_YEAR', 12),

  // Nota fiscal enviada pelo cliente
  claimMaxPerDay: int('CLAIM_MAX_PER_DAY', 5),
  claimMaxPerMonth: int('CLAIM_MAX_PER_MONTH', 20),
  claimMaxCents: int('CLAIM_MAX_CENTS', 500000),
  claimAutoApproveHours: int('CLAIM_AUTO_APPROVE_HOURS', 48),
  claimAutoApproveMaxCents: int('CLAIM_AUTO_APPROVE_MAX_CENTS', 30000),
  claimMergeHours: int('CLAIM_MERGE_HOURS', 3),
  claimRejectBlock: int('CLAIM_REJECT_BLOCK', 3),

  // Celular verificado por SMS é exigido para promoções de boas-vindas e envio de notas
  requirePhoneVerification: process.env.REQUIRE_PHONE_VERIFICATION
    ? process.env.REQUIRE_PHONE_VERIFICATION === '1'
    : !!process.env.TWILIO_ACCOUNT_SID,
};

export function premiumPriceCents() {
  return config.premiumMonthlyCents * 12;
}

export const CATEGORIES = [
  'Alimentação', 'Mercado', 'Farmácia', 'Beleza e estética', 'Saúde', 'Moda', 'Casa e construção',
  'Automotivo', 'Pets', 'Educação', 'Serviços', 'Academia e esporte', 'Eletrônicos', 'Outros',
];

export const STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
