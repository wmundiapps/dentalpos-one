import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import { loadCampaigns, previewCampaign, saveCampaigns, type AutoCampaign, type CampaignLog } from "../services/AutoCampaignApi";

export default function AutoCampaigns() {
  const [list, setList] = useState<AutoCampaign[] | null>(null);
  const [master, setMaster] = useState(false);
  const [log, setLog] = useState<CampaignLog[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { loadCampaigns().then((r) => { setList(r.campaigns); setMaster(r.masterEnabled); setLog(r.log || []); }).catch((e) => setErr(e.message)); }, []);
  if (!list) return <Box sx={{ p: 3 }}>{err ? <Alert severity="error">{err}</Alert> : "Carregando..."}</Box>;
  const set = (i: number, patch: Partial<AutoCampaign>) => setList(list.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const save = async () => { setMsg(""); setErr(""); try { const r = await saveCampaigns(list, master); setList(r.campaigns); setMaster(r.masterEnabled); setMsg("Salvo. As campanhas ligadas rodam sozinhas todo dia a partir das 9h."); } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao salvar."); } };
  const preview = async (c: AutoCampaign) => { setMsg(""); setErr(""); try { const r = await previewCampaign(c.id); setMsg(`${c.name}: ${r.eligible} paciente(s) receberiam hoje (nada foi enviado).`); } catch (e) { setErr(e instanceof Error ? e.message : "Erro na prévia."); } };
  const add = () => setList([...list, { id: `campanha-${list.length + 1}`, name: "Nova campanha", enabled: false, audience: "BASE", procedure: "", subject: "Uma novidade para você", message: "Olá, {nome}! Aqui é da {clinica}. Agende a sua consulta de avaliação: {link}", channels: ["EMAIL"], cooldownDays: 60, minDaysSinceVisit: 90, dailyLimit: 10 }]);
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 820 }}>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>Campanhas automáticas</Typography>
      <FormControlLabel sx={{ mb: 1 }} control={<Switch checked={master} onChange={(e) => setMaster(e.target.checked)} />} label={master ? "Campanhas automáticas LIGADAS (só rodam as marcadas abaixo)" : "Campanhas automáticas DESLIGADAS (nada é enviado)"} />
      <Alert severity="info" sx={{ mb: 2 }}>Rodam sozinhas todo dia, a partir das 9h, para a base de pacientes e para leads novos. Todo envio leva "responda SAIR", e ninguém recebe a mesma campanha antes do intervalo escolhido. O recall de quem sumiu continua em Retorno de ausentes. Use {"{nome}"}, {"{clinica}"} e {"{link}"} (link da consulta) no texto.</Alert>
      <Stack spacing={2}>
        {list.map((c, i) => (
          <Paper key={c.id + i} sx={{ p: 2 }}>
            <Stack spacing={1.5}>
              <FormControlLabel control={<Switch checked={c.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} />} label={c.enabled ? "Ligada" : "Desligada"} />
              <TextField label="Nome" value={c.name} onChange={(e) => set(i, { name: e.target.value })} />
              <TextField select label="Público" value={c.audience} onChange={(e) => set(i, { audience: e.target.value as "BASE" | "LEADS" })}>
                <MenuItem value="BASE">Base: pacientes sem consulta marcada</MenuItem>
                <MenuItem value="LEADS">Leads novos: cadastrados há até 90 dias que nunca agendaram</MenuItem>
              </TextField>
              {c.audience === "BASE" && <TextField label="Procedimento (só quem ainda não fez)" helperText="Ex.: clareamento. Vazio = todos." value={c.procedure} onChange={(e) => set(i, { procedure: e.target.value })} />}
              {c.audience === "BASE" && <TextField label="Dias sem consulta (mínimo)" type="number" value={c.minDaysSinceVisit} onChange={(e) => set(i, { minDaysSinceVisit: Number(e.target.value) })} />}
              <TextField label="Assunto do e-mail" value={c.subject} onChange={(e) => set(i, { subject: e.target.value })} />
              <TextField label="Mensagem" multiline minRows={3} value={c.message} onChange={(e) => set(i, { message: e.target.value })} />
              <Stack direction="row" spacing={2}>
                <FormControlLabel control={<Checkbox checked={c.channels.includes("EMAIL")} onChange={(e) => set(i, { channels: e.target.checked ? [...new Set([...c.channels, "EMAIL" as const])] : c.channels.filter((x) => x !== "EMAIL") })} />} label="E-mail" />
                <FormControlLabel control={<Checkbox disabled checked={false} />} label="WhatsApp (bloqueado até validar o SAIR)" />
              </Stack>
              <Stack direction="row" spacing={2}>
                <TextField label="Não repetir por (dias)" type="number" value={c.cooldownDays} onChange={(e) => set(i, { cooldownDays: Number(e.target.value) })} />
                <TextField label="Máximo por dia" type="number" value={c.dailyLimit} onChange={(e) => set(i, { dailyLimit: Number(e.target.value) })} />
              </Stack>
              <Button variant="outlined" onClick={() => preview(c)}>Ver quantos receberiam hoje</Button>
            </Stack>
          </Paper>
        ))}
        {log.length > 0 && <Paper sx={{ p: 2 }}><Typography sx={{ fontWeight: 700, mb: 1 }}>Últimos envios</Typography>{log.slice(0, 10).map((l, k) => <Typography key={k} variant="body2">{new Date(l.at).toLocaleString("pt-BR")} · {l.campaignId}: {l.sent} enviado(s), {l.failed} falha(s){l.failures[0] ? ` (${l.failures[0]})` : ""}</Typography>)}</Paper>}
        {msg && <Alert severity="success">{msg}</Alert>}
        {err && <Alert severity="error">{err}</Alert>}
        <Stack direction="row" spacing={2}><Button variant="contained" onClick={save}>Salvar</Button><Button onClick={add}>Nova campanha</Button></Stack>
      </Stack>
    </Box>
  );
}
