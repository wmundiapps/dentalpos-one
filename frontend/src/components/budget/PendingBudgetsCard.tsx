import { useEffect, useMemo, useState } from "react";
import { Box, Button, Chip, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { listBudgets, type BudgetRow } from "../../services/BudgetApi";
import { loadBackendPatients, type BackendPatient } from "../../services/PatientApi";
import NewBudgetButton from "./NewBudgetButton";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Row = BudgetRow & { createdAt?: string };

// Orçamentos aguardando desfecho: o orçamento é o mecanismo de venda da clínica e merece atenção prioritária de toda a equipe.
// `reception` mostra a lista com ações (ligar, WhatsApp); sem ela, só o resumo com o botão de abrir.
export default function PendingBudgetsCard({ reception = false, patientId }: { reception?: boolean; patientId?: string }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [patients, setPatients] = useState<BackendPatient[]>([]);
  useEffect(() => {
    listBudgets().then((r) => setRows(r as Row[])).catch(() => undefined);
    if (reception) loadBackendPatients().then(setPatients).catch(() => undefined);
  }, [reception]);
  const pending = useMemo(() => rows.filter((b) => b.status === "PENDING" && (!patientId || b.patientId === patientId)).sort((a, c) => String(a.createdAt || a.validUntil).localeCompare(String(c.createdAt || c.validUntil))), [rows, patientId]);
  const total = pending.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const days = (b: Row) => Math.max(0, Math.floor((Date.now() - new Date(b.createdAt || b.validUntil).getTime()) / 86400000));
  if (!pending.length && !reception) return null;
  return (
    <Paper variant="outlined" sx={{ p: 2, borderColor: pending.length ? "warning.main" : "divider", borderWidth: 2, borderRadius: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography sx={{ fontWeight: 900 }}>Orçamentos aguardando resposta: {pending.length}{pending.length ? ` · ${brl(total)}` : ""}</Typography>
          <Typography variant="body2" color="text.secondary">{pending.length ? "Sem confirmação do paciente. Ligue, mande mensagem e descubra o que faltou para fechar." : "Nenhum orçamento em aberto agora."}</Typography>
          {reception && pending.length > 0 && <Typography variant="caption" color="text.secondary">O CompletoDonto já envia e-mail e SMS todos os dias durante a primeira semana (saúde bucal, riscos de não tratar) e, depois, pergunta o que faltou. O WhatsApp fica pronto aqui, um a um.</Typography>}
        </Box>
        <NewBudgetButton patientId={patientId} />
        <Button variant="outlined" onClick={() => navigate("/orcamentos-salvos")}>Abrir central de orçamentos</Button>
      </Box>
      {reception && pending.slice(0, 12).map((b) => {
        const p = patients.find((x) => x.id === b.patientId);
        const phone = String(p?.phone || "").replace(/\D/g, "");
        const wa = phone.length >= 10 ? `https://wa.me/${phone.length <= 11 ? `55${phone}` : phone}?text=${encodeURIComponent(`Olá, ${(b.patient?.fullName || "").split(" ")[0]}! Aqui é da clínica. Seu orçamento está aguardando você. Podemos ajustar prazo, entrada ou tratar por fases? O que faltou para você começar?`)}` : "";
        return (
          <Box key={b.id} sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mt: 1, p: 1, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Typography variant="body2" sx={{ fontWeight: 800 }}>{b.patient?.fullName || p?.fullName}</Typography>
              <Typography variant="caption" color="text.secondary">{b.description.slice(0, 90)}</Typography>
            </Box>
            <Chip size="small" color={days(b) >= 7 ? "error" : "warning"} label={`${days(b)} dia(s) sem resposta`} />
            <Typography variant="body2" sx={{ fontWeight: 800 }}>{brl(Number(b.totalAmount || 0))}</Typography>
            {phone && <Button size="small" variant="outlined" href={`tel:${phone}`}>Ligar</Button>}
            {wa && <Button size="small" variant="outlined" color="success" href={wa} target="_blank" rel="noreferrer">WhatsApp</Button>}
          </Box>
        );
      })}
    </Paper>
  );
}
