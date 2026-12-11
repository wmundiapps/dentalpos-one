import { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, MenuItem, Paper, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { FiscalApi, type ProofReportData } from "../services/FiscalApi";
import { money } from "../utils/money";

const KIND: Record<string, string> = { NFSE: "Nota fiscal (NFS-e)", RECEITA_SAUDE: "Recibo / Receita Saúde", RECIBO: "Recibo", OUTRO: "Outro (sem comprovante)", INDEFINIDO: "Indefinido" };
const STATUS: Record<string, string> = { AGUARDANDO_EMISSAO: "Aguardando emissão", PROGRAMADO: "Programado", AGUARDANDO_RECEITA_SAUDE: "Falta lançar na Receita Saúde", FALHA: "Falha", EMITIDO: "Emitido", ENVIADO: "Enviado", CONCLUIDO: "Concluído", NAO_SOLICITADO: "Não solicitado" };
const dmy = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

// Relatório dos comprovantes por tipo (nota, recibo, outro) e por pessoa jurídica/física, com busca para recuperar documentos já emitidos.
export default function FiscalProofs({ patientId, embedded }: { patientId?: string; embedded?: boolean } = {}) {
  const [data, setData] = useState<ProofReportData | null>(null);
  const [f, setF] = useState({ from: "", to: "", kind: "", issuerType: "", status: "", search: "" });
  const [error, setError] = useState("");
  const load = () => FiscalApi.proofReport({ ...f, patientId }).then(setData).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar."));
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Box>
      {!embedded && <PageHeader title="Comprovantes fiscais" description="Notas fiscais, recibos e pagamentos sem comprovante, por tipo e por pessoa jurídica ou física." />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(6, 1fr)" }, gap: 1.2 }}>
        <TextField size="small" type="date" label="De" value={f.from} onChange={set("from")} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" type="date" label="Até" value={f.to} onChange={set("to")} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" select label="Tipo" value={f.kind} onChange={set("kind")}><MenuItem value="">Todos</MenuItem>{Object.entries(KIND).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
        <TextField size="small" select label="Quem recebe" value={f.issuerType} onChange={set("issuerType")}><MenuItem value="">Todos</MenuItem><MenuItem value="PJ">Pessoa jurídica</MenuItem><MenuItem value="PF">Pessoa física</MenuItem></TextField>
        <TextField size="small" select label="Situação" value={f.status} onChange={set("status")}><MenuItem value="">Todas</MenuItem>{Object.entries(STATUS).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
        <TextField size="small" label="Paciente, CPF ou nº do documento" value={f.search} onChange={set("search")} />
        <Box sx={{ gridColumn: "1 / -1", display: "flex", gap: 1 }}>
          <Button variant="contained" onClick={() => void load()}>Buscar</Button>
          <Button onClick={() => { setF({ from: "", to: "", kind: "", issuerType: "", status: "", search: "" }); }}>Limpar</Button>
        </Box>
      </Paper>
      {data && (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 1.2, mb: 2 }}>
            {data.groups.length === 0 && <Alert severity="info" sx={{ gridColumn: "1 / -1" }}>Nenhum comprovante neste filtro.</Alert>}
            {data.groups.map((g) => (
              <Paper key={`${g.kind}${g.issuerType}`} variant="outlined" sx={{ p: 1.5 }}>
                <Typography sx={{ fontWeight: 900 }}>{KIND[g.kind] || g.kind} • {g.issuerType === "PF" ? "Pessoa física" : "Pessoa jurídica"}</Typography>
                <Typography variant="h6" sx={{ fontWeight: 900 }}>{g.count} • {money(g.amount)}</Typography>
                <Typography variant="body2" color="text.secondary">{g.issued} emitido(s) • {g.pending} pendente(s)</Typography>
              </Paper>
            ))}
          </Box>
          {data.rows.map((r) => (
            <Paper key={r.id} variant="outlined" sx={{ p: 1.5, mb: 1, display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800 }}>{r.payerName}</Typography>
                <Typography variant="body2" color="text.secondary">{r.description} • pago em {dmy(r.paymentDate)}{r.documentNumber ? ` • nº ${r.documentNumber}` : ""}{r.protocolNumber ? ` • protocolo ${r.protocolNumber}` : ""}</Typography>
                <Box sx={{ display: "flex", gap: 0.7, mt: 0.5, flexWrap: "wrap" }}>
                  <Chip size="small" label={KIND[r.kind] || r.kind} />
                  <Chip size="small" variant="outlined" label={r.issuerType === "PF" ? "Pessoa física" : "Pessoa jurídica"} />
                  <Chip size="small" color={["EMITIDO", "ENVIADO", "CONCLUIDO"].includes(r.status) ? "success" : r.status === "NAO_SOLICITADO" ? "default" : "warning"} label={STATUS[r.status] || r.status} />
                  {r.documentUrl && <Chip size="small" clickable component="a" href={r.documentUrl} target="_blank" rel="noopener" label="Abrir documento" />}
                </Box>
              </Box>
              <Typography sx={{ fontWeight: 900 }}>{money(r.amount)}</Typography>
            </Paper>
          ))}
        </>
      )}
    </Box>
  );
}
