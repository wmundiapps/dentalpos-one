import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Paper, Switch, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { getSplit, saveSplit, type SplitState } from "../services/SplitApi";
import { useNavigate } from "react-router-dom";
import { resetMenuAccess } from "../config/menuAccess";

// CompletoDonto Split: usar só as funções escolhidas, junto com o sistema que a clínica já tem. Nada é apagado; desligar volta tudo.
export default function SplitMode() {
  const navigate = useNavigate();
  const [state, setState] = useState<SplitState | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [mods, setMods] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  useEffect(() => { getSplit().then((s) => { setState(s); setEnabled(s.enabled); setMods(s.modules); }).catch((e) => setMsg({ type: "error", text: e instanceof Error ? e.message : "Erro ao carregar." })); }, []);

  const max = state?.maxModules ?? 99;
  const price = (state?.priceCents ?? 2190) / 100;
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const toggle = (m: string) => setMods((x) => (x.includes(m) ? x.filter((y) => y !== m) : x.length >= max ? x : [...x, m]));
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const s = await saveSplit({ enabled, modules: mods });
      setState(s); setEnabled(s.enabled); setMods(s.modules); resetMenuAccess();
      setMsg({ type: "success", text: s.enabled ? "Modo Split ligado. O menu agora mostra só as funções escolhidas." : "Modo Split desligado. O menu voltou a mostrar tudo." });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Não foi possível salvar." }); }
    finally { setBusy(false); }
  };

  return (
    <Box sx={{ display: "grid", gap: 2, maxWidth: 760 }}>
      <PageHeader title="CompletoDonto Split" description="Use o CompletoDonto só nas funções que você quiser, junto com o sistema que você já tem e gosta. Sem trocar de sistema e sem migrar." />
      {msg && <Alert severity={msg.type}>{msg.text}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography sx={{ fontWeight: 900 }}>Ligar o modo Split</Typography>
          <Typography variant="body2" color="text.secondary">Ligado, o menu mostra só as funções marcadas abaixo. Seus dados continuam guardados; desligar traz tudo de volta.</Typography>
        </Box>
        <Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={!state} />
      </Paper>
      <Typography sx={{ fontWeight: 900 }}>Quais funções você quer usar?</Typography>
      <Alert severity="info" icon={false}>
        <b>{brl(price)} por mês durante 12 meses, com todas as funções liberadas.</b> Marque abaixo só o que quer ver no menu (dá para mudar quando quiser).
        {" "}Use o cupom <b>SPLIT27</b> ao cadastrar o cartão em Configurações &gt; Minha assinatura. Depois dos 12 meses você escolhe entre Start, Basic, Intermedium e Plenum.
        <Button size="small" onClick={() => navigate("/configuracoes")} sx={{ ml: 1 }}>Minha assinatura</Button>
      </Alert>
      {(state?.catalog || []).map((c) => (
        <Paper key={c.module} variant="outlined" onClick={() => toggle(c.module)} sx={{ p: 1.5, borderRadius: 3, display: "flex", gap: 1, alignItems: "center", cursor: "pointer", borderColor: mods.includes(c.module) ? "primary.main" : "divider" }}>
          <Checkbox checked={mods.includes(c.module)} />
          <Box><Typography sx={{ fontWeight: 800 }}>{c.label}</Typography><Typography variant="body2" color="text.secondary">{c.hint}</Typography></Box>
        </Paper>
      ))}
      {enabled && mods.length === 0 && <Alert severity="info">Marque pelo menos uma função para ligar o Split.</Alert>}
      <Button variant="contained" size="large" disabled={busy || !state || (enabled && mods.length === 0)} onClick={save} sx={{ borderRadius: 99, py: 1.4, fontWeight: 800 }}>Salvar</Button>
      <Typography variant="caption" color="text.secondary">Dica: o Split esconde as telas; não apaga nada. Início e Configurações ficam sempre disponíveis para você poder desligar.</Typography>
    </Box>
  );
}
