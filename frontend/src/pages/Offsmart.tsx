import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, FormControlLabel, Paper, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import {
  downloadOffsmartXlsx, loadOffsmart, loadOffsmartVouchers, loadOffsmartWhatsapp, markOffsmartWhatsappSent, saveOffsmartSettings, sendOffsmartBlast,
  type OffsmartOverview, type OffsmartVoucherRow, type OffsmartWhatsappItem,
} from "../services/OffsmartApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dmy = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
const STATUS = { ACTIVE: ["Ativo", "success"], USED: ["Usado", "default"], EXPIRED: ["Vencido", "warning"] } as const;

export default function Offsmart() {
  const [tab, setTab] = useState(0);
  const [ov, setOv] = useState<OffsmartOverview | null>(null);
  const [amount, setAmount] = useState("50");
  const [list, setList] = useState<OffsmartVoucherRow[]>([]);
  const [wa, setWa] = useState<OffsmartWhatsappItem[]>([]);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    loadOffsmart().then((d) => { setOv(d); setAmount(String(d.settings.amount)); }).catch((e) => setMsg({ type: "error", text: e.message }));
    loadOffsmartVouchers().then((d) => setList(d.vouchers)).catch(() => undefined);
    loadOffsmartWhatsapp().then((d) => setWa(d.items)).catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true); setMsg(null);
    try { const t = await fn(); if (t) setMsg({ type: "success", text: t }); load(); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "Não foi possível concluir." }); }
    finally { setBusy(false); }
  };
  const s = ov?.settings;
  const st = ov?.stats;

  return (
    <Box>
      <PageHeader title="Offsmart" description="Clube de descontos do CompletoDonto para os seus pacientes" />
      {msg && <Alert severity={msg.type} sx={{ mb: 2 }} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <FormControlLabel control={<Switch checked={Boolean(s?.enabled)} disabled={busy || !s} onChange={(e) => run(async () => { await saveOffsmartSettings({ enabled: e.target.checked }); return e.target.checked ? "Offsmart ligado." : "Offsmart desligado." })} />}
          label={<strong>{s?.enabled ? "Offsmart ligado para os pacientes da clínica" : "Offsmart desligado"}</strong>} />
        {s?.enabled && (
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center", mt: 1 }}>
            <TextField size="small" label={`Desconto (R$, máximo ${ov?.maxAmount})`} value={amount} onChange={(e) => setAmount(e.target.value)} sx={{ width: 220 }} />
            <Button variant="outlined" disabled={busy} onClick={() => run(async () => { const r = await saveOffsmartSettings({ amount: Number(amount.replace(",", ".")) }); setAmount(String(r.amount)); return "Valor salvo." })}>Salvar valor</Button>
            <FormControlLabel control={<Switch checked={Boolean(s.autoEmail)} disabled={busy} onChange={(e) => run(async () => { await saveOffsmartSettings({ autoEmail: e.target.checked }) })} />} label="E-mail automático (tratamento concluído ou mais de 6 meses sem voltar)" />
          </Box>
        )}
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>Cada cupom vale por {ov?.validMonths ?? 6} meses, no máximo {brl(ov?.maxAmount ?? 100)}, só para novos procedimentos. Aparece na ficha e na agenda do paciente.</Typography>
      </Paper>

      {st && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2,1fr)", md: "repeat(5,1fr)" }, gap: 1.5, mb: 2 }}>
          {[["Cupons enviados", st.issued], ["Ativos", st.active], ["Usados", st.used], ["Vencidos", st.expired], ["E-mails enviados", st.emailed]].map(([l, v]) => (
            <Paper key={String(l)} variant="outlined" sx={{ p: 1.5 }}><Typography variant="caption" color="text.secondary">{l}</Typography><Typography variant="h5" sx={{ fontWeight: 800 }}>{v}</Typography></Paper>
          ))}
        </Box>
      )}

      {s?.enabled && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography sx={{ fontWeight: 700 }}>Envio de Natal para todos os pacientes</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Cria o cupom de {brl(s.amount)} para cada paciente ativo e envia por e-mail para quem tem e-mail cadastrado. Quem não tem e-mail fica na lista de WhatsApp. Quem já recebeu cupom ativo não recebe outro.</Typography>
          <Button variant="contained" disabled={busy} onClick={() => { if (window.confirm(`Enviar o cupom de ${brl(s.amount)} por e-mail para todos os pacientes que têm e-mail? Isso não pode ser desfeito.`)) void run(async () => { const r = await sendOffsmartBlast(); return `${r.created} cupom(ns) criado(s), ${r.emailed} e-mail(s) enviado(s)${r.failed ? `, ${r.failed} falha(s)` : ""}.` }); }}>Enviar e-mails agora</Button>
        </Paper>
      )}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}><Tab label={`Lista de WhatsApp (${wa.length})`} /><Tab label={`Cupons enviados (${list.length})`} /></Tabs>

      {tab === 0 && (
        <Paper variant="outlined" sx={{ p: 1.5 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, flexWrap: "wrap", mb: 1 }}>
            <Typography variant="body2" color="text.secondary">Envio um a um, pela recepção: clique em "Enviar", confira a mensagem no WhatsApp e envie. Não é disparo automático.</Typography>
            <Button size="small" variant="outlined" onClick={() => downloadOffsmartXlsx().catch((e) => setMsg({ type: "error", text: e.message }))}>Baixar planilha (Excel)</Button>
          </Box>
          <Table size="small"><TableHead><TableRow><TableCell>Paciente</TableCell><TableCell>Telefone</TableCell><TableCell>Código</TableCell><TableCell>Situação</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>{wa.map((i) => (
              <TableRow key={i.id}><TableCell>{i.patientName}</TableCell><TableCell>{i.phone}</TableCell><TableCell>{i.code}</TableCell>
                <TableCell>{i.sent ? <Chip size="small" color="success" label="Enviado" /> : <Chip size="small" label="Falta enviar" />}</TableCell>
                <TableCell align="right"><Button size="small" variant={i.sent ? "text" : "contained"} component="a" href={i.link} target="_blank" rel="noopener noreferrer" onClick={() => { void markOffsmartWhatsappSent(i.id).then(load).catch(() => undefined); }}>Enviar</Button></TableCell></TableRow>
            ))}{wa.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary">A lista aparece depois do "Enviar e-mails agora" (que cria os cupons).</Typography></TableCell></TableRow>}</TableBody></Table>
        </Paper>
      )}

      {tab === 1 && (
        <Paper variant="outlined" sx={{ p: 1.5, overflowX: "auto" }}>
          <Table size="small"><TableHead><TableRow><TableCell>Paciente</TableCell><TableCell>Código</TableCell><TableCell>Valor</TableCell><TableCell>Enviado</TableCell><TableCell>Validade</TableCell><TableCell>Situação</TableCell></TableRow></TableHead>
            <TableBody>{list.map((v) => (
              <TableRow key={v.id}><TableCell>{v.patientName}</TableCell><TableCell>{v.code}</TableCell><TableCell>{brl(v.amount)}</TableCell>
                <TableCell>{[v.emailedAt ? `e-mail ${dmy(v.emailedAt)}` : "", v.whatsappSentAt ? `WhatsApp ${dmy(v.whatsappSentAt)}` : ""].filter(Boolean).join(" · ") || "—"}</TableCell>
                <TableCell>{dmy(v.expiresAt)}</TableCell><TableCell><Chip size="small" color={STATUS[v.status][1]} label={STATUS[v.status][0] + (v.status === "USED" && v.usedAmount ? ` (${brl(v.usedAmount)})` : "")} /></TableCell></TableRow>
            ))}</TableBody></Table>
        </Paper>
      )}
    </Box>
  );
}
