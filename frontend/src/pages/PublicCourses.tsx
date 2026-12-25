import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Paper, TextField, Typography } from "@mui/material";
import { getCaptcha } from "../services/SubscriptionApi";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
type Course = { id: string; name: string; category: string; workloadHours: number | null; headline: string | null; description: string | null; bannerUrl: string | null; price: number };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Vitrine pública (sem login): só banner, o que o curso resolve e a descrição. Quem clica cai na área de compra.
export default function PublicCourses() {
  const qs = new URLSearchParams(window.location.search);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [sel, setSel] = useState<string>(qs.get("c") || "");
  const [form, setForm] = useState<Record<string, string>>({});
  const [ack, setAck] = useState(false);
  const [captcha, setCaptcha] = useState<{ question: string; token: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  useEffect(() => { fetch(`${API}/public/courses`).then((r) => r.json()).then((d) => setCourses(Array.isArray(d) ? d : [])).catch(() => setCourses([])); }, []);
  useEffect(() => { if (sel) getCaptcha().then(setCaptcha).catch(() => setErr("Não foi possível carregar a verificação anti-robô. Atualize a página.")); }, [sel]);
  const course = courses?.find((c) => c.id === sel) || null;
  const buy = async () => {
    if (!captcha || !course) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch(`${API}/public/courses/${course.id}/checkout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, ack, utm_source: qs.get("utm_source") || "", utm_campaign: qs.get("utm_campaign") || "", captchaToken: captcha.token, captchaAnswer: answer, site: "" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d?.error || "Não foi possível continuar."); getCaptcha().then(setCaptcha).catch(() => undefined); setAnswer(""); return; }
      if (d.url) window.location.href = d.url; else setErr("Não foi possível abrir o pagamento. Tente de novo.");
    } finally { setBusy(false); }
  };
  if (courses === null) return <Box sx={{ p: 3 }}>Carregando...</Box>;
  if (course) {
    return (
      <Box sx={{ maxWidth: 620, mx: "auto", p: { xs: 1.5, md: 3 } }}>
        <Button onClick={() => { setSel(""); window.history.replaceState(null, "", "/cursos"); }}>← Todos os cursos</Button>
        {course.bannerUrl && <Box component="img" src={course.bannerUrl} alt={course.name} sx={{ width: "100%", borderRadius: 3, mb: 2 }} />}
        <Typography variant="h4" sx={{ fontWeight: 800 }}>{course.name}</Typography>
        {course.headline && <Typography sx={{ fontWeight: 700, mt: 0.5 }}>{course.headline}</Typography>}
        <Typography variant="h5" color="primary" sx={{ my: 1, fontWeight: 800 }}>{brl(course.price)}</Typography>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mt: 2 }}>
          <Typography sx={{ fontWeight: 800, mb: 1 }}>Área de compra</Typography>
          <Box sx={{ display: "grid", gap: 1.5 }}>
            <TextField label="Nome completo" value={form.name || ""} onChange={(e) => set("name", e.target.value)} />
            <TextField label="E-mail (o acesso chega por aqui)" value={form.email || ""} onChange={(e) => set("email", e.target.value)} />
            <TextField label="CPF ou CNPJ" value={form.document || ""} onChange={(e) => set("document", e.target.value.replace(/[^\d./-]/g, ""))} />
            <TextField label="WhatsApp com DDD" value={form.whatsapp || ""} onChange={(e) => set("whatsapp", e.target.value)} />
            {captcha && <TextField label={`Anti-robô: ${captcha.question}`} value={answer} onChange={(e) => setAnswer(e.target.value)} />}
            <FormControlLabel control={<Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} />} label="Confirmo meus dados e concordo em receber o acesso e o comprovante por e-mail." />
            {err && <Alert severity="error">{err}</Alert>}
            <Button variant="contained" size="large" disabled={busy || !ack} onClick={() => void buy()}>{busy ? "Abrindo o pagamento..." : "Ir para o pagamento"}</Button>
            <Typography variant="caption" color="text.secondary">Pagamento seguro por Pix, boleto ou cartão. O link do curso é enviado por e-mail assim que o pagamento é confirmado.</Typography>
          </Box>
        </Paper>
      </Box>
    );
  }
  return (
    <Box sx={{ maxWidth: 980, mx: "auto", p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h4" sx={{ fontWeight: 800 }}>Cursos CompletoDonto</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Escolha o curso e clique para comprar.</Typography>
      {courses.length === 0 && <Alert severity="info">Nenhum curso disponível agora.</Alert>}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {courses.map((c) => (
          <Paper key={c.id} variant="outlined" sx={{ borderRadius: 3, overflow: "hidden" }}>
            {c.bannerUrl && <Box component="img" src={c.bannerUrl} alt={c.name} sx={{ width: "100%", display: "block" }} />}
            <Box sx={{ p: 2 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 20 }}>{c.name}</Typography>
              {c.headline && <Typography sx={{ fontWeight: 700 }}>{c.headline}</Typography>}
              {c.description && <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{c.description}</Typography>}
              <Button variant="contained" onClick={() => { setSel(c.id); window.history.replaceState(null, "", `/cursos?c=${c.id}`); }}>Quero este curso</Button>
            </Box>
          </Paper>))}
      </Box>
    </Box>
  );
}
