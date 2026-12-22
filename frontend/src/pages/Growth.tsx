import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, FormControlLabel, LinearProgress, Paper, Switch, TextField, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { SalesApi, type FollowSettings, type GrowthSnapshot } from "../services/PricingApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Meta de faturamento do mês e sugestões diárias para vender mais.
export default function Growth() {
  const navigate = useNavigate();
  const [g, setG] = useState<GrowthSnapshot | null>(null);
  const [digest, setDigest] = useState(true);
  const [fu, setFu] = useState<FollowSettings | null>(null);
  const [goal, setGoal] = useState("");
  const [planBase, setPlanBase] = useState("");
  const [planOn, setPlanOn] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { const d = await SalesApi.growth(); setG(d.snapshot); setDigest(d.settings.digest); setFu(d.followUp); setGoal(d.settings.monthlyGoal ? String(d.settings.monthlyGoal) : ""); setPlanOn(d.settings.planOn); setPlanBase(d.settings.planBase ? String(d.settings.planBase) : ""); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (extra: Record<string, unknown> = {}) => {
    try { await SalesApi.saveGrowth({ monthlyGoal: goal.replace(/\./g, "").replace(",", "."), digest, ...extra }); setMsg("Salvo."); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro ao salvar."); }
  };
  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Crescimento e metas" description="Defina a meta de faturamento do mês e receba, todo dia, o que fazer para vender mais." />
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "grid", gap: 2 }}>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
          <TextField label="Meta de faturamento do mês (R$)" value={goal} onChange={(e) => setGoal(e.target.value.replace(/[^\d.,]/g, ""))} sx={{ minWidth: 280 }} />
          <Button variant="contained" onClick={() => void save()}>Salvar meta</Button>
          <FormControlLabel control={<Switch checked={digest} onChange={(e) => { setDigest(e.target.checked); void save({ digest: e.target.checked }); }} />} label="Enviar resumo diário por e-mail ao dono e gestores" />
          <Button onClick={() => void SalesApi.sendGrowth().then((r) => setMsg(r.sent ? "Resumo enviado." : "Não enviei: defina a meta e confirme os e-mails dos gestores.")).catch((e) => setErr(e.message))}>Enviar agora</Button>
        </Box>
        {g && g.goal > 0 && (
          <Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <Typography sx={{ fontWeight: 800 }}>Recebido {brl(g.received)} de {brl(g.goal)} ({g.pct}%)</Typography>
              <Typography color="text.secondary">Faltam {brl(g.gap)} • {g.daysLeft} dia(s) • {brl(g.perDayNeeded)} por dia</Typography>
            </Box>
            <LinearProgress variant="determinate" value={g.pct} sx={{ height: 12, borderRadius: 6, my: 1 }} />
            <Typography variant="body2" color="text.secondary">Previsto a receber ainda neste mês: {brl(g.expectedMonth)} • Ticket médio (90 dias): {brl(g.avgTicket)}</Typography>
          </Box>
        )}
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "grid", gap: 1.5 }}>
        <Typography sx={{ fontWeight: 800 }}>Plano de crescimento automático</Typography>
        <Typography variant="body2" color="text.secondary">A meta de cada mês sobe sozinha: +50% ao mês nos 4 primeiros meses, depois +30%, +25%, +20%, +15% e +10% ao mês daí em diante. Quando ligado, substitui a meta fixa acima.</Typography>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
          <TextField size="small" label="Faturamento mensal de partida (R$)" value={planBase} onChange={(e) => setPlanBase(e.target.value.replace(/[^\d.,]/g, ""))} sx={{ minWidth: 280 }} />
          <FormControlLabel control={<Switch checked={planOn} onChange={(e) => setPlanOn(e.target.checked)} />} label="Usar o plano de crescimento" />
          <Button variant="contained" onClick={() => void save({ planOn, planBase: planBase.replace(/\./g, "").replace(",", ".") })}>Salvar plano</Button>
        </Box>
        {g?.plan && (
          <Box sx={{ display: "grid", gap: 0.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
            {g.plan.rows.map((r) => <Typography key={r.month} variant="body2">{r.month.slice(5)}/{r.month.slice(0, 4)}: <b>{brl(r.goal)}</b> (+{r.rate}%)</Typography>)}
          </Box>
        )}
      </Paper>
      {g && (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
          <Box sx={{ display: "grid", gap: 1.2 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>O que fazer hoje para vender mais</Typography>
            {g.suggestions.map((s, i) => (
              <Paper key={i} variant="outlined" sx={{ p: 2 }}>
                <Typography sx={{ fontWeight: 800 }}>{i + 1}. {s.title}</Typography>
                <Typography variant="body2" color="text.secondary">{s.text}</Typography>
                {s.link && <Button size="small" sx={{ mt: 0.5 }} onClick={() => navigate(s.link!)}>Abrir</Button>}
              </Paper>
            ))}
          </Box>
          <Box sx={{ display: "grid", gap: 2, alignContent: "start" }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography sx={{ fontWeight: 800 }}>Dica de vendas do dia</Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>{g.tip}</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 2, display: "grid", gap: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>Avisos automáticos dos orçamentos em aberto</Typography>
              <Typography variant="body2" color="text.secondary">1º aviso com valores e convite para agendar, reforço 2 dias depois e depois mensagens diárias com benefícios, riscos de não tratar e condições (prazo maior ou tratar por fases). Para sozinho se o paciente agendar ou o orçamento for aprovado.</Typography>
              {fu && (<>
                <FormControlLabel control={<Switch checked={fu.enabled} onChange={(e) => void save({ followUp: { enabled: e.target.checked } })} />} label="Ligar avisos automáticos" />
                <FormControlLabel control={<Switch checked={fu.email} onChange={(e) => void save({ followUp: { email: e.target.checked } })} />} label="Por e-mail" />
                <FormControlLabel control={<Switch checked={fu.sms} onChange={(e) => void save({ followUp: { sms: e.target.checked } })} />} label="Por SMS (precisa da chave do SMS)" />
                <Button size="small" variant="outlined" onClick={() => void SalesApi.followRun().then((r) => setMsg(`${r.sent} aviso(s) enviado(s). A cópia com o texto e os destinatários foi para o seu e-mail.`)).catch((e) => setErr(e.message))}>Enviar os avisos agora</Button>
                <Chip size="small" label={`Máximo de ${fu.maxMessages} avisos por orçamento`} />
                <Typography variant="caption" color="text.secondary">WhatsApp: a mensagem do dia aparece pronta em Orçamentos salvos para a recepção enviar.</Typography>
              </>)}
            </Paper>
          </Box>
        </Box>
      )}
    </Box>
  );
}
