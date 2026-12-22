import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, FormControlLabel, Paper, Switch, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { InboundApi, type InboundBill } from "../services/PricingApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Contas recebidas por e-mail: o sistema lê, a pessoa confere e confirma. Só depois entra em contas a pagar.
export default function InboundBills() {
  const [rows, setRows] = useState<InboundBill[]>([]);
  const [cfg, setCfg] = useState<{ enabled: boolean; address: string; webhookUrl: string } | null>(null);
  const [edit, setEdit] = useState<Record<string, { payee: string; amount: string; dueDate: string; description: string }>>({});
  const [address, setAddress] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([InboundApi.list(), InboundApi.settings().catch(() => null)]);
      setRows(l.rows); if (s) { setCfg(s); setAddress(s.address); }
      setEdit(Object.fromEntries(l.rows.map((r) => [r.id, { payee: r.extracted.payee || "", amount: r.extracted.amount ? String(r.extracted.amount).replace(".", ",") : "", dueDate: r.extracted.dueDate || "", description: r.extracted.description || "" }])));
    } catch (e) { setErr(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const set = (id: string, k: string, v: string) => setEdit((e) => ({ ...e, [id]: { ...e[id], [k]: v } }));
  const approve = async (r: InboundBill) => {
    const f = edit[r.id];
    try { await InboundApi.approve(r.id, { payee: f.payee, description: f.description, dueDate: f.dueDate, amount: Number(f.amount.replace(/\./g, "").replace(",", ".")) }); setMsg("Conta lançada em contas a pagar."); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erro."); }
  };
  const saveCfg = async (b: unknown) => { try { setCfg(await InboundApi.saveSettings(b)); setMsg("Salvo."); } catch (e) { setErr(e instanceof Error ? e.message : "Erro."); } };
  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Contas por e-mail" description="Boletos e faturas encaminhados ao e-mail da clínica chegam aqui para você conferir e lançar em contas a pagar." />
      {err && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr("")}>{err}</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      {cfg && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "grid", gap: 1.5 }}>
          <Typography sx={{ fontWeight: 800 }}>Ligação com o e-mail</Typography>
          <FormControlLabel control={<Switch checked={cfg.enabled} onChange={(e) => void saveCfg({ enabled: e.target.checked })} />} label="Receber contas por e-mail" />
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <TextField size="small" label="E-mail que recebe as contas (ex.: contas@suaclinica.com.br)" value={address} onChange={(e) => setAddress(e.target.value)} sx={{ minWidth: 340 }} />
            <Button variant="outlined" onClick={() => void saveCfg({ address })}>Salvar e-mail</Button>
            <Button color="inherit" onClick={() => { if (window.confirm("Gerar um novo endereço de recebimento? O antigo deixa de funcionar.")) void saveCfg({ rotate: true }); }}>{cfg.webhookUrl ? "Gerar novo endereço de recebimento" : "Gerar endereço de recebimento"}</Button>
          </Box>
          {cfg.webhookUrl && (<>
            <Typography variant="body2" color="text.secondary">Endereço de recebimento (cole no serviço de e-mail que recebe a caixa; é secreto, não divulgue):</Typography>
            <TextField size="small" fullWidth value={cfg.webhookUrl} slotProps={{ input: { readOnly: true } }} onFocus={(e) => e.target.select()} />
          </>)}
        </Paper>
      )}
      <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>A confirmar ({rows.length})</Typography>
      {rows.length === 0 && <Alert severity="info">Nenhuma conta esperando. Quando um e-mail com conta chegar, ele aparece aqui.</Alert>}
      {rows.map((r) => (
        <Paper key={r.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1 }}>
            <Typography sx={{ fontWeight: 800 }}>{r.subject || "(sem assunto)"}</Typography>
            <Chip size="small" label={r.fromEmail || "remetente desconhecido"} />
            {r.attachmentName && <Chip size="small" variant="outlined" label={r.attachmentName} />}
            {!r.extracted.isBill && <Chip size="small" color="warning" label="Não parece uma conta: confira" />}
            {r.extracted.digitableLine && <Chip size="small" variant="outlined" label={`Linha: ${r.extracted.digitableLine}`} />}
          </Box>
          {edit[r.id] && (
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "2fr 2fr 1fr 1fr" } }}>
              <TextField size="small" label="Fornecedor" value={edit[r.id].payee} onChange={(e) => set(r.id, "payee", e.target.value)} />
              <TextField size="small" label="Descrição" value={edit[r.id].description} onChange={(e) => set(r.id, "description", e.target.value)} />
              <TextField size="small" label="Valor (R$)" value={edit[r.id].amount} onChange={(e) => set(r.id, "amount", e.target.value.replace(/[^\d.,]/g, ""))} />
              <TextField size="small" type="date" label="Vencimento" slotProps={{ inputLabel: { shrink: true } }} value={edit[r.id].dueDate} onChange={(e) => set(r.id, "dueDate", e.target.value)} />
            </Box>
          )}
          <Box sx={{ display: "flex", gap: 1, mt: 1.5, alignItems: "center" }}>
            <Button variant="contained" onClick={() => void approve(r)}>Lançar em contas a pagar</Button>
            <Button color="inherit" onClick={() => void InboundApi.discard(r.id).then(load)}>Descartar</Button>
            {r.extracted.amount ? <Typography variant="body2" color="text.secondary">Lido: {brl(r.extracted.amount)}</Typography> : null}
          </Box>
        </Paper>
      ))}
    </Box>
  );
}
