import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
type Status = { active: boolean; mode?: "START" | "FREE"; basicPrice?: number; price?: number; open?: { module: string; label: string; daysLeft: number } | null; ask?: { module: string; label: string } | null };
function headers(json = false) {
  const token = localStorage.getItem("dentalpos.token") || "";
  const clinicId = localStorage.getItem("dentalpos.clinicId") || "";
  return { Authorization: `Bearer ${token}`, ...(clinicId ? { "X-Clinic-ID": clinicId } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
}

// Modo Grátis: mostra a função aberta por 10 dias e, no fim, pergunta se gostou e se quer contratar (R$ 19,90). Some sozinho fora do modo Grátis.
export default function FeatureTrialBanner() {
  const [st, setSt] = useState<Status | null>(null);
  const navigate = useNavigate();
  const load = useCallback(() => {
    if (!localStorage.getItem("dentalpos.token")) return;
    fetch(`${API}/feature-trial`, { headers: headers() }).then((r) => (r.ok ? r.json() : null)).then(setSt).catch(() => setSt(null));
  }, []);
  useEffect(load, [load]);
  const reply = async (module: string, yes: boolean) => {
    const r = await fetch(`${API}/feature-trial/answer`, { method: "POST", headers: headers(true), body: JSON.stringify({ module, answer: yes ? "SIM" : "NAO" }) });
    if (r.ok) setSt(await r.json());
  };
  if (!st?.active) return null;
  const price = (st.price ?? 19.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (st.mode === "START") {
    if (st.ask) {
      return (
        <Alert severity="info" sx={{ borderRadius: 0, px: { xs: 2, md: 4 }, py: 1, "& .MuiAlert-message": { width: "100%" } }}>
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
            <span><b>Gostou de {st.ask.label}?</b> No plano Basic todas as funções ficam liberadas o tempo todo.</span>
            <Button size="small" variant="contained" onClick={() => navigate("/configuracoes")}>Fazer upgrade para o Basic</Button>
          </Box>
        </Alert>
      );
    }
    if (st.open) {
      return (
        <Alert severity="success" sx={{ borderRadius: 0, px: { xs: 2, md: 4 }, py: 1 }}>
          <b>Degustação do plano Start: {st.open.label} liberado por mais {st.open.daysLeft} dia(s).</b> Experimente à vontade.
        </Alert>
      );
    }
    return null;
  }
  if (st.ask) {
    return (
      <Alert severity="info" sx={{ borderRadius: 0, px: { xs: 2, md: 4 }, py: 1, "& .MuiAlert-message": { width: "100%" } }}>
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
          <span><b>Gostou de {st.ask.label}?</b> Contrate só essa função por {price} por mês, sem fidelidade.</span>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button size="small" variant="contained" onClick={() => reply(st.ask!.module, true)}>Quero contratar</Button>
            <Button size="small" variant="outlined" color="inherit" onClick={() => reply(st.ask!.module, false)}>Agora não</Button>
          </Box>
        </Box>
      </Alert>
    );
  }
  if (st.open) {
    return (
      <Alert severity="success" sx={{ borderRadius: 0, px: { xs: 2, md: 4 }, py: 1 }}>
        <b>{st.open.label} liberado de graça por mais {st.open.daysLeft} dia(s).</b> Use à vontade; no fim perguntamos se você gostou.
      </Alert>
    );
  }
  return null;
}
