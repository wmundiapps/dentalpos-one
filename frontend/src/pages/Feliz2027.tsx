import { useEffect, useState } from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const hdr = (json = false): Record<string, string> => {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
};
async function call<T>(path: string, method = "GET"): Promise<T> {
  const r = await fetch(`${API}${path}`, { method, headers: hdr(method !== "GET"), body: method === "GET" ? undefined : "{}" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
  return d as T;
}
type Ov = { patients: number; withEmail: number; alreadySent: number; withWhatsapp: number; cardUrl: string };

export default function Feliz2027() {
  const [ov, setOv] = useState<Ov | null>(null);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => call<Ov>("/greeting-2027").then(setOv).catch((e) => setMsg({ type: "error", text: e.message }));
  useEffect(() => { void load(); }, []);

  const send = async () => {
    const falta = ov ? ov.withEmail - ov.alreadySent : 0;
    if (!window.confirm(`Enviar a mensagem de Ano Novo por e-mail para ${falta} paciente(s)? Quem já recebeu e quem pediu SAIR ficam de fora.`)) return;
    setBusy(true); setMsg(null);
    try {
      const r = await call<{ sent: number; failed: number; skipped: number }>("/greeting-2027/email", "POST");
      setMsg({ type: r.failed ? "error" : "success", text: `${r.sent} e-mail(s) enviado(s), ${r.failed} falha(s), ${r.skipped} ignorado(s).` });
      void load();
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Não foi possível enviar." }); }
    finally { setBusy(false); }
  };
  const xlsx = async () => {
    try {
      const r = await fetch(`${API}/greeting-2027/whatsapp.xlsx`, { headers: hdr() });
      if (!r.ok) throw new Error(`Erro ${r.status}`);
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = url; a.download = "feliz-2027-whatsapp.xlsx"; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Erro ao baixar." }); }
  };

  return (
    <Box>
      <PageHeader title="Feliz 2027" description="Agradecimento aos pacientes pela convivência em 2026" />
      {msg && <Alert severity={msg.type} sx={{ mb: 2 }}>{msg.text}</Alert>}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={3} sx={{ alignItems: "flex-start" }}>
          <Box component="img" src="/cards/feliz-2027.png" alt="Cartão Feliz 2027" sx={{ width: 240, borderRadius: 2 }} />
          <Stack spacing={1.5}>
            <Typography>Pacientes ativos: <b>{ov?.patients ?? "…"}</b> · com e-mail: <b>{ov?.withEmail ?? "…"}</b> (já enviados: {ov?.alreadySent ?? 0}) · com WhatsApp: <b>{ov?.withWhatsapp ?? "…"}</b></Typography>
            <Button variant="contained" disabled={busy || !ov} onClick={send}>Enviar por e-mail agora</Button>
            <Button variant="outlined" onClick={xlsx}>Baixar planilha do WhatsApp</Button>
            <Typography variant="caption" color="text.secondary">O e-mail leva o link do cartão e o aviso "responda SAIR". Cada paciente recebe uma única vez. Na planilha, clique em "Enviar no WhatsApp" em cada linha e anexe o cartão (baixe a imagem <a href="/cards/feliz-2027.png" download>aqui</a>).</Typography>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
