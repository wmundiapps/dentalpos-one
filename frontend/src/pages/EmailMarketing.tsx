import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { EmailMarketingApi, type AudiencePreview, type Campaign, type CampaignInput, type MarketingSettings, type OptOut } from "../services/EmailMarketingApi";
import { readSessionUser } from "../services/DemoAccess";
import { errorMessage, toast } from "../utils/toast";

const STATUS: Record<Campaign["status"], { label: string; color: "default" | "warning" | "info" | "success" | "error" }> = {
  DRAFT: { label: "Rascunho", color: "default" }, SCHEDULED: { label: "Agendada", color: "warning" }, SENDING: { label: "Enviando", color: "info" }, PAUSED: { label: "Pausada", color: "warning" }, DONE: { label: "Concluída", color: "success" }, CANCELLED: { label: "Cancelada", color: "error" },
};
const SCOPES = [
  { v: "ALL", l: "Todos os pacientes com e-mail" },
  { v: "RECENT", l: "Atendidos nos últimos meses" },
  { v: "INACTIVE", l: "Sem atendimento há meses (reativação)" },
  { v: "BIRTHDAY_MONTH", l: "Aniversariantes do mês" },
] as const;
const BLANK: CampaignInput = { name: "", subject: "", body: "Olá, {nome}!\n\n", audience: { scope: "ALL", months: 12 }, batchSize: 50 };

// Disparador de e-mail para pacientes (propagandas, informativos). Sai de contato@dentalpos.com.br, em lotes, com link de descadastro em todo e-mail.
export default function EmailMarketing() {
  const [tab, setTab] = useState(0);
  const [rows, setRows] = useState<Campaign[] | null>(null);
  const [optouts, setOptouts] = useState<OptOut[]>([]);
  const [edit, setEdit] = useState<{ id: string | null; f: CampaignInput } | null>(null);
  const [preview, setPreview] = useState<AudiencePreview | null>(null);
  const [saving, setSaving] = useState(false);
  const [startFor, setStartFor] = useState<Campaign | null>(null);
  const [startPreview, setStartPreview] = useState<AudiencePreview | null>(null);
  const [agree, setAgree] = useState(false);
  const [detail, setDetail] = useState<Campaign | null>(null);
  const [newOut, setNewOut] = useState("");
  const [settings, setSettings] = useState<MarketingSettings>({ copyTo: [], links: {} });
  const [copyText, setCopyText] = useState("");
  const [schedFor, setSchedFor] = useState<Campaign | null>(null);
  const [schedAt, setSchedAt] = useState("");

  const load = useCallback(() => { EmailMarketingApi.list().then(setRows).catch((e) => { setRows([]); toast.error(errorMessage(e, "Não foi possível carregar as campanhas.")); }); EmailMarketingApi.optouts().then(setOptouts).catch(() => setOptouts([])); EmailMarketingApi.settings().then((st) => { setSettings(st); setCopyText(st.copyTo.join(", ")); }).catch(() => undefined); }, []);
  useEffect(load, [load]);
  useEffect(() => { if (!rows?.some((r) => r.status === "SENDING")) return; const t = window.setInterval(load, 15000); return () => window.clearInterval(t); }, [rows, load]);

  useEffect(() => {
    if (!edit) { setPreview(null); return; }
    const t = window.setTimeout(() => { EmailMarketingApi.audience(edit.f.audience).then(setPreview).catch(() => setPreview(null)); }, 350);
    return () => window.clearTimeout(t);
  }, [edit?.f.audience.scope, edit?.f.audience.months, edit !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!edit) return;
    setSaving(true);
    try { const r = edit.id ? await EmailMarketingApi.update(edit.id, edit.f) : await EmailMarketingApi.create(edit.f); toast.success("Rascunho salvo."); setEdit(null); load(); return r; }
    catch (e) { toast.error(errorMessage(e, "Não foi possível salvar.")); } finally { setSaving(false); }
  };
  const sendTest = async (c: Campaign) => {
    const to = window.prompt("Enviar o teste para qual e-mail?", readSessionUser()?.email || "");
    if (!to) return;
    try { await EmailMarketingApi.test(c.id, to.trim()); toast.success(`Teste enviado para ${to.trim()}.`); } catch (e) { toast.error(errorMessage(e, "Não foi possível enviar o teste.")); }
  };
  const openStart = async (c: Campaign) => { setStartFor(c); setAgree(false); setStartPreview(null); EmailMarketingApi.audience(c.audience).then(setStartPreview).catch(() => setStartPreview(null)); };
  const start = async () => {
    if (!startFor) return;
    setSaving(true);
    try { await EmailMarketingApi.start(startFor.id); toast.success("Envio iniciado. O restante sai em lotes, a cada hora."); setStartFor(null); load(); }
    catch (e) { toast.error(errorMessage(e, "Não foi possível iniciar o envio.")); } finally { setSaving(false); }
  };
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); load(); } catch (e) { toast.error(errorMessage(e, "Não foi possível concluir.")); } };
  const openEdit = async (c: Campaign) => { try { const full = await EmailMarketingApi.get(c.id); setEdit({ id: c.id, f: { name: full.name, subject: full.subject, body: full.body || "", audience: full.audience, batchSize: full.batchSize } }); } catch (e) { toast.error(errorMessage(e, "Não foi possível abrir.")); } };
  const openDetail = async (c: Campaign) => { try { setDetail(await EmailMarketingApi.get(c.id)); } catch (e) { toast.error(errorMessage(e, "Não foi possível abrir.")); } };

  const hours = (n: number, b: number) => Math.max(1, Math.ceil(n / b));
  return (
    <Box>
      <PageHeader title="Disparador de e-mail" description="Propagandas e informativos para os pacientes cadastrados. Sai de contato@dentalpos.com.br, em lotes, e todo e-mail leva o link para o paciente cancelar o recebimento." actionLabel="Nova campanha" onAction={() => setEdit({ id: null, f: { ...BLANK } })} />
      <Alert severity="info" sx={{ mb: 2 }}>Envie só para quem aceitou receber comunicações da clínica (LGPD). Quem clicar em "cancelar o recebimento" nunca mais recebe, em nenhuma campanha. Campanhas grandes saem aos poucos (lotes por hora) para proteger a reputação do e-mail, que também é usado nos avisos do sistema.</Alert>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}><Tab label="Campanhas" /><Tab label={`Descadastrados (${optouts.length})`} /><Tab label="Ajustes" /></Tabs>
      {tab === 0 && (rows === null ? <LinearProgress /> : rows.length === 0 ? <Alert severity="warning">Nenhuma campanha ainda. Clique em "Nova campanha".</Alert> : (
        <Box sx={{ display: "grid", gap: 1.5 }}>
          {rows.map((c) => {
            const st = STATUS[c.status]; const done = c.sent + c.failed + c.skipped;
            return (
              <Paper key={c.id} variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
                  <Typography sx={{ fontWeight: 900, flex: 1, minWidth: 200 }}>{c.name}</Typography>
                  <Chip size="small" color={st.color} label={st.label} />
                </Box>
                <Typography variant="body2" color="text.secondary">Assunto: {c.subject} • Público: {SCOPES.find((s) => s.v === c.audience.scope)?.l}{c.audience.scope === "RECENT" || c.audience.scope === "INACTIVE" ? ` (${c.audience.months} meses)` : ""} • {c.batchSize} por hora</Typography>
                {c.status !== "DRAFT" && c.status !== "SCHEDULED" && <Box sx={{ mt: 1 }}><LinearProgress variant="determinate" value={c.total ? Math.min(100, (done / c.total) * 100) : 0} /><Typography variant="caption">{c.sent} enviados de {c.total}{c.failed ? ` • ${c.failed} com falha` : ""}{c.skipped ? ` • ${c.skipped} descadastrados` : ""}</Typography></Box>}
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1 }}>
                  {c.status === "DRAFT" && <><Button size="small" onClick={() => void openEdit(c)}>Editar</Button><Button size="small" onClick={() => void sendTest(c)}>Enviar teste</Button><Button size="small" variant="contained" onClick={() => void openStart(c)}>Iniciar envio</Button><Button size="small" onClick={() => { setSchedFor(c); setSchedAt(""); }}>Agendar</Button><Button size="small" color="error" onClick={() => { if (window.confirm("Excluir este rascunho?")) void act(() => EmailMarketingApi.remove(c.id), "Rascunho excluído."); }}>Excluir</Button></>}
                  {c.status === "SCHEDULED" && <><Typography variant="body2" sx={{ alignSelf: "center" }}>Sai em {c.scheduledFor ? new Date(c.scheduledFor).toLocaleString("pt-BR") : ""}</Typography><Button size="small" onClick={() => void act(() => EmailMarketingApi.unschedule(c.id), "Agendamento cancelado.")}>Cancelar agendamento</Button></>}
                  {c.status === "SENDING" && <><Button size="small" onClick={() => void act(() => EmailMarketingApi.pause(c.id), "Envio pausado.")}>Pausar</Button><Button size="small" color="error" onClick={() => { if (window.confirm("Cancelar o envio? O que falta não será enviado.")) void act(() => EmailMarketingApi.cancel(c.id), "Campanha cancelada."); }}>Cancelar</Button></>}
                  {c.status === "PAUSED" && <><Button size="small" variant="contained" onClick={() => void act(() => EmailMarketingApi.resume(c.id), "Envio retomado.")}>Retomar</Button><Button size="small" color="error" onClick={() => { if (window.confirm("Cancelar o envio? O que falta não será enviado.")) void act(() => EmailMarketingApi.cancel(c.id), "Campanha cancelada."); }}>Cancelar</Button></>}
                  {c.status !== "DRAFT" && c.status !== "SCHEDULED" && <Button size="small" onClick={() => void openDetail(c)}>Detalhes</Button>}
                </Box>
              </Paper>
            );
          })}
        </Box>
      ))}
      {tab === 1 && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
          <Box sx={{ display: "flex", gap: 1, mb: 1.5 }}><TextField size="small" label="Adicionar e-mail que não quer receber" value={newOut} onChange={(e) => setNewOut(e.target.value)} sx={{ flex: 1 }} /><Button variant="outlined" disabled={!newOut.includes("@")} onClick={() => void act(async () => { await EmailMarketingApi.addOptout(newOut.trim()); setNewOut(""); }, "E-mail adicionado à lista.")}>Adicionar</Button></Box>
          {optouts.length === 0 ? <Typography color="text.secondary">Ninguém pediu para sair ainda.</Typography> : optouts.map((o) => (
            <Box key={o.id} sx={{ display: "flex", gap: 1, alignItems: "center", borderTop: "1px solid", borderColor: "divider", py: 0.6 }}>
              <Typography sx={{ flex: 1 }}>{o.email}</Typography><Typography variant="caption" color="text.secondary">{o.source === "LINK" ? "pelo link do e-mail" : "manual"} • {new Date(o.createdAt).toLocaleDateString("pt-BR")}</Typography>
              <Button size="small" color="error" onClick={() => { if (window.confirm("Voltar a incluir este e-mail nos envios? Só faça se o paciente pediu.")) void act(() => EmailMarketingApi.removeOptout(o.id), "E-mail liberado."); }}>Liberar</Button>
            </Box>
          ))}
        </Paper>
      )}

      {tab === 2 && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: "grid", gap: 1.5, maxWidth: 720 }}>
          <Typography sx={{ fontWeight: 900 }}>Cópia de cada campanha</Typography>
          <TextField label="E-mails que recebem uma cópia de toda campanha" value={copyText} onChange={(e) => setCopyText(e.target.value)} helperText="Separe por vírgula (até 5). Você recebe o mesmo e-mail que os pacientes." />
          <Typography sx={{ fontWeight: 900, mt: 1 }}>Links das redes sociais (aparecem no rodapé de todo e-mail)</Typography>
          {([["instagram", "Instagram"], ["facebook", "Facebook"], ["google", "Google Meu Negócio (link de avaliação)"], ["tiktok", "TikTok"], ["whatsapp", "WhatsApp (link wa.me)"], ["site", "Site"]] as const).map(([k, l]) => <TextField key={k} label={l} value={settings.links[k] || ""} onChange={(e) => setSettings({ ...settings, links: { ...settings.links, [k]: e.target.value } })} placeholder="https://" />)}
          <Box><Button variant="contained" onClick={() => void act(async () => { const st = await EmailMarketingApi.saveSettings({ copyTo: copyText.split(/[,;\s]+/).filter(Boolean), links: settings.links }); setSettings(st); setCopyText(st.copyTo.join(", ")); }, "Ajustes salvos.")}>Salvar ajustes</Button></Box>
        </Paper>
      )}
      <Dialog open={Boolean(schedFor)} onClose={() => setSchedFor(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 900 }}>Agendar envio</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
          <Typography variant="body2" color="text.secondary">{schedFor?.name}. O envio começa na primeira rodada depois do horário escolhido (as rodadas são de hora em hora, das 8h às 20h) e segue em lotes. Ao agendar, você confirma que estes pacientes aceitaram receber comunicações da clínica.</Typography>
          <TextField type="datetime-local" label="Enviar em" value={schedAt} onChange={(e) => setSchedAt(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        </DialogContent>
        <DialogActions><Button onClick={() => setSchedFor(null)}>Voltar</Button><Button variant="contained" disabled={!schedAt} onClick={() => { if (schedFor) void act(() => EmailMarketingApi.schedule(schedFor.id, new Date(schedAt).toISOString()), "Campanha agendada.").then(() => setSchedFor(null)); }}>Agendar</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(edit)} onClose={() => !saving && setEdit(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 900 }}>{edit?.id ? "Editar campanha" : "Nova campanha"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px!important" }}>
          {edit && <>
            <TextField label="Nome da campanha (só para você)" value={edit.f.name} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, name: e.target.value } })} />
            <TextField label="Assunto do e-mail" value={edit.f.subject} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, subject: e.target.value } })} helperText="Pode usar {nome} para o primeiro nome do paciente" />
            <TextField multiline minRows={8} label="Mensagem" value={edit.f.body} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, body: e.target.value } })} helperText="Use {nome} e {clinica}. Linha em branco separa parágrafos. Links começando com https:// ficam clicáveis. O link para cancelar o recebimento é acrescentado automaticamente." />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr 1fr" }, gap: 1.5 }}>
              <TextField select label="Público" value={edit.f.audience.scope} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, audience: { ...edit.f.audience, scope: e.target.value as CampaignInput["audience"]["scope"] } } })}>{SCOPES.map((s) => <MenuItem key={s.v} value={s.v}>{s.l}</MenuItem>)}</TextField>
              <TextField label="Meses" type="number" value={edit.f.audience.months ?? 12} disabled={!["RECENT", "INACTIVE"].includes(edit.f.audience.scope)} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, audience: { ...edit.f.audience, months: Number(e.target.value) } } })} />
              <TextField select label="E-mails por hora" value={edit.f.batchSize} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, batchSize: Number(e.target.value) } })}>{[25, 50, 100, 200, 500].map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}</TextField>
            </Box>
            <Alert severity={preview && preview.count > 0 ? "success" : "warning"} icon={false}>{preview ? `${preview.count} paciente(s) vão receber (1 por e-mail).${preview.optedOut ? ` ${preview.optedOut} descadastrado(s) ficam de fora.` : ""}${preview.invalid ? ` ${preview.invalid} e-mail(s) inválido(s) ignorado(s).` : ""}${preview.count ? ` Com ${edit.f.batchSize} por hora, leva cerca de ${hours(preview.count, edit.f.batchSize)} hora(s).` : ""}` : "Calculando o público…"}</Alert>
          </>}
        </DialogContent>
        <DialogActions><Button onClick={() => setEdit(null)} disabled={saving}>Cancelar</Button><Button variant="contained" disabled={saving} onClick={() => void save()}>{saving ? "Salvando…" : "Salvar rascunho"}</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(startFor)} onClose={() => !saving && setStartFor(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 900 }}>Iniciar o envio?</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
          {startFor && <>
            <Typography><b>{startFor.name}</b> — {startPreview ? `${startPreview.count} destinatário(s)` : "calculando…"}</Typography>
            <Typography variant="body2" color="text.secondary">Os primeiros e-mails saem agora; o restante sai em lotes de {startFor.batchSize} por hora{startPreview ? ` (cerca de ${hours(startPreview.count, startFor.batchSize)} hora(s))` : ""}. Você pode pausar ou cancelar a qualquer momento. Recomendo enviar um teste antes.</Typography>
            <FormControlLabel control={<Checkbox checked={agree} onChange={(e) => setAgree(e.target.checked)} />} label="Confirmo que estes pacientes aceitaram receber comunicações da clínica por e-mail." />
          </>}
        </DialogContent>
        <DialogActions><Button onClick={() => setStartFor(null)} disabled={saving}>Voltar</Button><Button variant="contained" color="success" disabled={saving || !agree || !startPreview?.count} onClick={() => void start()}>{saving ? "Iniciando…" : "Iniciar envio"}</Button></DialogActions>
      </Dialog>

      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 900 }}>{detail?.name}</DialogTitle>
        <DialogContent>{detail && <Box sx={{ display: "grid", gap: 0.8 }}>
          <Typography>Enviados: <b>{detail.sent}</b> de {detail.total} • Faltam: <b>{detail.pending ?? 0}</b> • Falhas: <b>{detail.failed}</b> • Descadastrados no caminho: <b>{detail.skipped}</b></Typography>
          {detail.startedAt && <Typography variant="body2" color="text.secondary">Iniciada em {new Date(detail.startedAt).toLocaleString("pt-BR")}{detail.finishedAt ? ` • terminou em ${new Date(detail.finishedAt).toLocaleString("pt-BR")}` : ""}</Typography>}
          {detail.failures && detail.failures.length > 0 && <><Typography sx={{ fontWeight: 800, mt: 1 }}>Falhas recentes</Typography>{detail.failures.map((f, i) => <Typography key={i} variant="body2" color="error">{f.name}: {f.error}</Typography>)}</>}
        </Box>}</DialogContent>
        <DialogActions><Button onClick={() => setDetail(null)}>Fechar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
