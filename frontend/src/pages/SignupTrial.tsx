import { useEffect, useMemo, useState } from "react";
import { Box, Button, Checkbox, CircularProgress, FormControlLabel, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { appRootUrl, clearClientSession, writeDemoAccess, writeSessionUser } from "../services/DemoAccess";
import { brDate, brl, checkTrialCode, getCaptcha, getOffer, quickSignup, ticketLogin, type Offer } from "../services/SubscriptionApi";
import ActionAlert, { type ActionLink } from "../components/ActionAlert";
import { trackConversion } from "../utils/ads";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

function useCountdown(untilIso?: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!untilIso) return null;
  const left = new Date(untilIso).getTime() - now;
  if (!(left > 0)) return null;
  const s = Math.floor(left / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

// Entra no sistema com o bilhete recebido no cadastro (vale 5 minutos), sem pedir login e senha de novo.
async function enterWithTicket(ticket: string) {
  const data = await ticketLogin(ticket);
  const u = data.user as { clinicId?: string };
  clearClientSession();
  localStorage.setItem("dentalpos.token", data.token);
  if (u?.clinicId) localStorage.setItem("dentalpos.clinicId", u.clinicId);
  writeSessionUser(data.user as never);
  writeDemoAccess(data.demo as never);
  window.location.href = appRootUrl();
}

// Cadastro único com teste grátis de 30 dias, sem cartão. Cria a conta e já abre o sistema.
// O CPF/CNPJ e o endereço de cobrança só são pedidos quando a pessoa cadastrar o cartão.
export default function SignupTrial() {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState("BASIC");
  const [form, setForm] = useState({ nome: "", email: "", zap: "", cro: "", uf: "", cidade: "", clinica: "", password: "", site: "", acceptTerms: false });
  const [password2, setPassword2] = useState("");
  const [code, setCode] = useState("");
  const [codeInfo, setCodeInfo] = useState<{ ok: boolean; text: string; days?: number } | null>(null);
  const [action, setAction] = useState<ActionLink | null>(null);
  const [captcha, setCaptcha] = useState<{ question: string; token: string } | null>(null);
  const [answer, setAnswer] = useState("");

  const loadCaptcha = () => { setAnswer(""); getCaptcha().then(setCaptcha).catch(() => setCaptcha(null)); };

  useEffect(() => {
    loadCaptcha();
    let ticket = "";
    try {
      const q = new URLSearchParams(window.location.search);
      ticket = q.get("entrar") || "";
      const p = q.get("plano"); if (p) setPlan(p.toUpperCase());
      const c = q.get("codigo") || q.get("code"); if (c) { setCode(c.toUpperCase()); void verifyCode(c); }
    } catch { /* sem parâmetro */ }
    if (ticket) {
      // Veio da landing já cadastrado: abre o sistema direto.
      enterWithTicket(ticket).catch(() => { setError("Seu acesso foi criado, mas o link de entrada expirou. Entre com seu e-mail e senha."); setLoading(false); });
      return;
    }
    getOffer().then(setOffer).catch((e) => setError(e instanceof Error ? e.message : "Não foi possível abrir o cadastro.")).finally(() => setLoading(false));
  }, []);

  async function verifyCode(value: string) {
    const c = value.trim();
    if (!c) { setCodeInfo(null); return; }
    try {
      const r = await checkTrialCode(c);
      setCodeInfo(r.valid ? { ok: true, days: r.trialDays, text: `Código ${r.code} aplicado: ${r.trialDays} dias grátis${r.promoCycles ? ` e ${r.promoPercent}% de desconto nos ${r.promoCycles} primeiros meses de mensalidade` : ""}.` } : { ok: false, text: "Código inválido." });
    } catch (e) { setCodeInfo({ ok: false, text: e instanceof Error ? e.message : "Código inválido." }); }
  }
  const trialDays = codeInfo?.ok && codeInfo.days ? codeInfo.days : (offer?.trialDays ?? 30);
  const countdown = useCountdown(offer?.promoActive ? offer.promoUntil : undefined);
  const chosen = useMemo(() => offer?.plans.find((p) => p.key === plan) || offer?.plans[0], [offer, plan]);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const terms = offer && chosen
    ? `Entendi que o teste é grátis por ${trialDays} dias, sem cartão. Para continuar depois do teste, preciso cadastrar o cartão no sistema (plano ${chosen.name}: ${brl(chosen.promoPrice)} por mês${offer.promoActive ? `, com ${offer.promoPercent}% de desconto nos primeiros ${offer.promoCycles} meses` : ""}, depois ${brl(chosen.price)}). Sem fidelidade, cancelo quando quiser. Declaro que sou cirurgião-dentista com CRO ativo.`
    : "";

  async function submit() {
    setError(""); setAction(null);
    if (form.password !== password2) { setError("As senhas não são iguais. Digite a mesma senha nos dois campos."); return; }
    if (!captcha) { setError("Não foi possível carregar a verificação anti-robô. Atualize a página."); return; }
    setBusy(true);
    try {
      const r = await quickSignup({ ...form, plano: plan, promoCode: code.trim() || undefined, captchaToken: captcha.token, captchaAnswer: answer });
      trackConversion("cadastro");
      localStorage.setItem("dentalpos.clinicId", r.clinicId);
      if (r.ticket) { await enterWithTicket(r.ticket); return; }
      window.location.href = appRootUrl();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível concluir o cadastro.");
      setAction((e as { action?: ActionLink }).action || null);
      loadCaptcha();
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2, bgcolor: "background.default" }}>
      <Paper variant="outlined" sx={{ p: { xs: 2.5, md: 4 }, borderRadius: 4, width: "min(720px,100%)" }}>
        <Typography variant="h4" sx={{ fontWeight: 950 }}>Teste o CompletoDonto por {trialDays} dias grátis</Typography>
        <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
          {offer?.promoActive ? `Depois, ${offer.promoPercent}% de desconto nos ${offer.promoCycles} meses seguintes. ` : ""}Um cadastro só: ao concluir, o sistema já abre para você. Sem cartão, sem fidelidade.
        </Typography>
        {countdown && offer && (
          <Box role="timer" aria-label="Tempo restante da promoção" sx={{ mb: 3, p: 2, borderRadius: 3, bgcolor: "primary.main", color: "primary.contrastText", textAlign: "center" }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{offer.promoPercent}% de desconto por {offer.promoCycles} meses. A promoção termina em {brDate(offer.promoUntil)}:</Typography>
            <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 1 }}>
              {([["dias", countdown.days], ["horas", countdown.hours], ["min", countdown.minutes], ["seg", countdown.seconds]] as const).map(([label, value]) => (
                <Box key={label} sx={{ minWidth: 56 }}>
                  <Typography variant="h4" sx={{ fontWeight: 950, lineHeight: 1 }}>{String(value).padStart(2, "0")}</Typography>
                  <Typography variant="caption">{label}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}
        {error && <ActionAlert message={error} action={action} sx={{ mb: 2 }} />}
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          <TextField select label="Plano" value={plan} onChange={(e) => setPlan(e.target.value)} sx={{ gridColumn: { md: "1 / -1" } }}>
            {(offer?.plans || []).map((p) => <MenuItem key={p.key} value={p.key}>{p.name} · {offer?.promoActive ? `${brl(p.promoPrice)} (de ${brl(p.price)})` : brl(p.price)} por mês</MenuItem>)}
          </TextField>
          <TextField label="Nome completo" value={form.nome} onChange={set("nome")} autoComplete="name" sx={{ gridColumn: { md: "1 / -1" } }} />
          <TextField label="E-mail" type="email" value={form.email} onChange={set("email")} autoComplete="email" />
          <TextField label="WhatsApp (com DDD)" value={form.zap} onChange={set("zap")} autoComplete="tel" />
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "2fr 1fr" }}>
            <TextField label="Número do CRO" value={form.cro} onChange={set("cro")} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
            <TextField select label="UF do CRO" value={form.uf} onChange={set("uf")}>{UFS.map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}</TextField>
          </Box>
          <TextField label="Cidade" value={form.cidade} onChange={set("cidade")} autoComplete="address-level2" />
          <TextField label="Nome da clínica (opcional)" value={form.clinica} onChange={set("clinica")} sx={{ gridColumn: { md: "1 / -1" } }} />
          <TextField label="Crie sua senha (mínimo 10 caracteres)" type="password" value={form.password} onChange={set("password")} autoComplete="new-password" />
          <TextField label="Repita a senha" type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" />
          <TextField label="Código promocional (se tiver)" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setCodeInfo(null); }} onBlur={() => void verifyCode(code)}
            error={codeInfo?.ok === false} color={codeInfo?.ok ? "success" : undefined} focused={codeInfo?.ok ? true : undefined}
            helperText={codeInfo?.text || "Tem um código promocional (como o NATAL)? Digite aqui."}
            slotProps={{ htmlInput: { autoCapitalize: "characters", maxLength: 20 } }} />
          <TextField label={captcha ? `Anti-robô: quanto é ${captcha.question}?` : "Anti-robô"} value={answer} onChange={(e) => setAnswer(e.target.value.replace(/\D/g, ""))} slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 3 } }} />
          {/* Campo escondido: pessoas não veem, robôs preenchem. */}
          <Box sx={{ position: "absolute", left: -9999, height: 0, overflow: "hidden" }} aria-hidden="true"><input tabIndex={-1} autoComplete="off" value={form.site} onChange={(e) => setForm((f) => ({ ...f, site: e.target.value }))} /></Box>
        </Box>
        <FormControlLabel sx={{ mt: 2, alignItems: "flex-start" }} control={<Checkbox checked={form.acceptTerms} onChange={(e) => setForm((f) => ({ ...f, acceptTerms: e.target.checked }))} />} label={<Typography variant="body2">{terms}</Typography>} />
        <Button fullWidth size="large" variant="contained" sx={{ mt: 2 }} disabled={busy || !form.acceptTerms || !answer} onClick={submit}>
          {busy ? "Criando sua conta e entrando..." : `Criar minha conta e entrar (${trialDays} dias grátis)`}
        </Button>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>Veja nossa <a href="/privacidade" target="_blank" rel="noreferrer">política de privacidade</a>.</Typography>
      </Paper>
    </Box>
  );
}
