import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { getCaptcha } from "../services/SubscriptionApi";
import { MarketWarning } from "./Market";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const ROLES: Record<string, string> = { AUXILIAR: "Auxiliar / ASB", DENTISTA: "Dentista", PROTETICO: "Protético", MARKETING: "Marketing", ADMINISTRACAO: "Administração", CONTABILIDADE: "Contabilidade" };
type Opening = { id: string; role: string; title: string; description: string; city: string; state: string; contract?: string | null; contactName: string };

// Tela pública (sem login): quem procura emprego vê as vagas e manda o currículo simplificado.
export default function PublicJobs() {
  const [openings, setOpenings] = useState<Opening[]>([]);
  const [form, setForm] = useState<Record<string, string>>({ role: "AUXILIAR", kind: "EMPREGO" });
  const [consent, setConsent] = useState(false);
  const [openingId, setOpeningId] = useState("");
  const [captcha, setCaptcha] = useState<{ question: string; token: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  useEffect(() => {
    fetch(`${API}/public/market/openings`).then((r) => r.json()).then((d) => Array.isArray(d) && setOpenings(d)).catch(() => undefined);
    getCaptcha().then(setCaptcha).catch(() => setErr("Não foi possível carregar a verificação anti-robô. Atualize a página."));
  }, []);
  const send = async () => {
    if (!captcha) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch(`${API}/public/market/candidate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, consent, ack: consent, openingId: openingId || undefined, captchaToken: captcha.token, captchaAnswer: answer, site: "" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d?.error || "Não foi possível enviar."); getCaptcha().then(setCaptcha).catch(() => undefined); setAnswer(""); return; }
      setDone(true);
    } finally { setBusy(false); }
  };
  if (done) return <Box sx={{ maxWidth: 560, mx: "auto", p: 3 }}><Alert severity="success">Cadastro recebido! Ele passa por aprovação. Depois de aprovado, você recebe por e-mail as oportunidades cadastradas. Seus dados não ficam públicos.</Alert></Box>;
  return (
    <Box sx={{ maxWidth: 820, mx: "auto", p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h4" sx={{ fontWeight: 800 }}>Empregos na odontologia</Typography>
      <MarketWarning />
      <Typography color="text.secondary" sx={{ mb: 2 }}>Auxiliares, dentistas, protéticos, marketing, administração e contabilidade. Cadastre-se de graça: seu currículo não fica público e, depois de aprovado, você recebe as vagas por e-mail. Também dá para oferecer seu serviço por diária.</Typography>
      {openings.length > 0 && <Box sx={{ mb: 3 }}>
        <Typography sx={{ fontWeight: 800, mb: 1 }}>Vagas abertas</Typography>
        {openings.map((o) => (
          <Paper key={o.id} variant="outlined" sx={{ p: 1.5, mb: 1, borderRadius: 3 }}>
            <Typography sx={{ fontWeight: 700 }}>{o.title} <Typography component="span" variant="body2" color="text.secondary">• {ROLES[o.role] || o.role} • {o.city}/{o.state}{o.contract ? ` • ${o.contract}` : ""}</Typography></Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", my: 0.5 }}>{o.description}</Typography>
            <Button size="small" variant={openingId === o.id ? "contained" : "outlined"} onClick={() => { setOpeningId(openingId === o.id ? "" : o.id); set("role", o.role); }}>{openingId === o.id ? "Candidatura selecionada" : "Quero me candidatar"}</Button>
            <Button size="small" color="error" sx={{ ml: 1 }} onClick={() => { const reason = window.prompt("Conte o motivo da denúncia (golpe, cobrança de taxa, dados falsos...):"); if (reason) fetch(`${API}/public/market/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "opening", id: o.id, reason }) }).then((r) => window.alert(r.ok ? "Denúncia enviada. Obrigado." : "Não foi possível enviar.")).catch(() => undefined); }}>Denunciar</Button>
          </Paper>))}
      </Box>}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        <Typography sx={{ fontWeight: 800, mb: 1 }}>Seu currículo simplificado</Typography>
        {err && <Alert severity="error" sx={{ mb: 1 }}>{err}</Alert>}
        <Box sx={{ display: "grid", gap: 1.5 }}>
          <TextField select label="O que você procura?" value={form.kind} onChange={(e) => set("kind", e.target.value)}><MenuItem value="EMPREGO">Emprego fixo</MenuItem><MenuItem value="DIARIA">Prestar serviço por diária</MenuItem><MenuItem value="AMBOS">Os dois</MenuItem></TextField>
          <TextField label="Especialidade ou área de atuação" value={form.areas || ""} onChange={(e) => set("areas", e.target.value)} />
          {form.kind !== "EMPREGO" && <TextField label="Valor da diária (R$, opcional)" value={form.dailyRate || ""} onChange={(e) => set("dailyRate", e.target.value.replace(/[^\d,]/g, ""))} />}
          <TextField label="CPF ou CNPJ (obrigatório)" value={form.document || ""} onChange={(e) => set("document", e.target.value.replace(/[^\d./-]/g, ""))} helperText="Conferimos os dados antes de aprovar." />
          <TextField label="Endereço completo (rua, número, bairro, CEP)" value={form.address || ""} onChange={(e) => set("address", e.target.value)} helperText="Obrigatório." />
          <TextField label="Nome completo" value={form.name || ""} onChange={(e) => set("name", e.target.value)} />
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            <TextField label="E-mail" value={form.email || ""} onChange={(e) => set("email", e.target.value)} />
            <TextField label="WhatsApp com DDD" value={form.whatsapp || ""} onChange={(e) => set("whatsapp", e.target.value)} />
          </Box>
          <TextField select label="Cargo pretendido" value={form.role} onChange={(e) => set("role", e.target.value)}>{Object.entries(ROLES).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}</TextField>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "1fr 90px 120px" }}>
            <TextField label="Cidade" value={form.city || ""} onChange={(e) => set("city", e.target.value)} />
            <TextField select label="UF" value={form.state || ""} onChange={(e) => set("state", e.target.value)}>{UFS.map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}</TextField>
            <TextField label="Anos de experiência" value={form.years || ""} onChange={(e) => set("years", e.target.value.replace(/\D/g, ""))} />
          </Box>
          <TextField label="Conselho (CRO/TPD, se tiver)" value={form.council || ""} onChange={(e) => set("council", e.target.value)} />
          <TextField label="Disponibilidade (ex.: manhã, integral)" value={form.availability || ""} onChange={(e) => set("availability", e.target.value)} />
          <TextField label="Experiência (resumo)" multiline minRows={3} value={form.experience || ""} onChange={(e) => set("experience", e.target.value)} />
          <input type="text" name="site" tabIndex={-1} autoComplete="off" style={{ position: "absolute", left: -9999 }} />
          <TextField label={captcha ? `Anti-robô: quanto é ${captcha.question}?` : "Anti-robô"} value={answer} onChange={(e) => setAnswer(e.target.value.replace(/\D/g, ""))} />
          <FormControlLabel control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />} label="Autorizo o uso dos meus dados para receber oportunidades por e-mail e para me candidatar às vagas que eu escolher. Meu nome e contato não ficam públicos. Posso pedir para sair a qualquer momento." />
          <Button variant="contained" disabled={busy || !consent || !captcha} onClick={() => void send()}>{openingId ? "Enviar currículo e candidatura" : "Enviar currículo"}</Button>
        </Box>
      </Paper>
    </Box>
  );
}
