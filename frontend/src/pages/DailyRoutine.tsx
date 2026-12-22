import { useEffect, useState } from "react";
import { Alert, Box, Button, Paper, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { SalesApi, type RoutineSection } from "../services/PricingApi";

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Tarefas do dia por setor, para imprimir e entregar a cada responsável.
export default function DailyRoutine() {
  const [data, setData] = useState<{ date: string; sections: RoutineSection[]; recipients: string } | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { SalesApi.routine().then(setData).catch((e) => setErr(e instanceof Error ? e.message : "Erro ao carregar.")); }, []);

  const print = (list: RoutineSection[]) => {
    if (!data) return;
    const w = window.open("", "_blank");
    if (!w) { setErr("O navegador bloqueou a janela. Permita pop-ups para este site."); return; }
    const pages = list.map((s) => `<section><h1>${esc(s.title)}</h1><h2>Rotina de ${dmy(data.date)}</h2><ul>${s.items.map((i) => (i ? (i.endsWith(":") ? `<li class="h">${esc(i)}</li>` : `<li><span class="b"></span>${esc(i.trim())}</li>`) : "")).join("")}</ul><p class="f">Responsável: ____________________   Visto: __________</p></section>`).join("");
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Rotina diária</title><style>body{font-family:Arial,sans-serif;margin:0}section{page-break-after:always;padding:28px 36px}h1{margin:0;font-size:26px}h2{margin:2px 0 14px;font-size:14px;color:#555}ul{list-style:none;padding:0}li{padding:7px 0;border-bottom:1px solid #ddd;font-size:14px;display:flex;gap:10px}li.h{font-weight:700;border:0;padding-top:14px}.b{flex:0 0 14px;height:14px;border:2px solid #333;margin-top:2px}.f{margin-top:30px;font-size:13px}</style>${pages}<script>window.onload=function(){window.print()}</script>`);
    w.document.close();
  };

  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Rotina diária por setor" description="O que cada setor precisa fazer hoje. Imprima e entregue a cada responsável." />
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      {data && (
        <>
          <Box sx={{ display: "flex", gap: 1, mb: 2, flexWrap: "wrap", alignItems: "center" }}>
            <Button variant="contained" onClick={() => print(data.sections)}>Imprimir todos os setores</Button>
            <Button variant="outlined" onClick={() => void SalesApi.routineSend().then((r) => setMsg(r.sent ? `Rotina enviada por e-mail para ${data.recipients}.` : "Não consegui enviar: confira os e-mails dos usuários.")).catch((e) => setErr(e.message))}>Enviar por e-mail agora</Button>
            <Typography variant="body2" color="text.secondary">Todo dia útil de manhã o sistema envia por e-mail para: {data.recipients}.</Typography>
          </Box>
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
            {data.sections.map((s) => (
              <Paper key={s.code} variant="outlined" sx={{ p: 2 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>{s.title}</Typography>
                  <Button size="small" onClick={() => print([s])}>Imprimir</Button>
                </Box>
                {s.items.map((i, k) => i ? <Typography key={k} variant="body2" sx={{ py: 0.5, borderBottom: "1px solid", borderColor: "divider", fontWeight: i.endsWith(":") ? 700 : 400 }}>{i}</Typography> : null)}
              </Paper>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}
