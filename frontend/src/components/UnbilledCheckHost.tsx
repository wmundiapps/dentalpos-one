import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import { loadFinancialEntries } from "../services/FinancialApi";
import { loadBackendPatient } from "../services/PatientApi";

// Ao finalizar o atendimento ou confirmar o comparecimento, confere se o paciente tem financeiro lançado para aquele dia.
// Sem lançamento, avisa na hora (em vez de ficar nos alertas críticos do financeiro).
type Detail = { appointmentId: string; patientId: string; scheduledAt: string };

export default function UnbilledCheckHost() {
  const navigate = useNavigate();
  const [item, setItem] = useState<{ patientId: string; name: string; date: string } | null>(null);

  useEffect(() => {
    const onCheck = async (ev: Event) => {
      const d = (ev as CustomEvent<Detail>).detail;
      if (!d?.patientId) return;
      try {
        const day = d.scheduledAt.slice(0, 10);
        const entries = await loadFinancialEntries();
        const charged = entries.some((e) => e.type === "INCOME" && e.status !== "CANCELLED" && e.patientId === d.patientId && (e.originId === d.appointmentId || e.dueDate.slice(0, 10) >= day));
        if (charged) return;
        const p = await loadBackendPatient(d.patientId).catch(() => null);
        setItem({ patientId: d.patientId, name: p?.fullName || "O paciente", date: new Date(d.scheduledAt).toLocaleDateString("pt-BR") });
      } catch { /* a conferência é só um aviso: não atrapalha o atendimento */ }
    };
    window.addEventListener("dentalpos-unbilled-check", onCheck);
    return () => window.removeEventListener("dentalpos-unbilled-check", onCheck);
  }, []);

  return (
    <Dialog open={Boolean(item)} onClose={() => setItem(null)} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 800 }}>Conferir cobrança do atendimento</DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 1.5 }}>{item?.name} teve o atendimento de {item?.date} confirmado, mas não há financeiro lançado para ele.</Alert>
        <Typography variant="body2" color="text.secondary">Abra o financeiro do paciente para lançar a cobrança, ou deixe para depois se este atendimento já está coberto por outro lançamento (ex.: tratamento parcelado).</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setItem(null)}>Depois</Button>
        <Button variant="contained" onClick={() => { const id = item?.patientId; setItem(null); if (id) navigate(`/ficha-paciente?patientId=${encodeURIComponent(id)}&aba=financeiro`); }}>Abrir financeiro do paciente</Button>
      </DialogActions>
    </Dialog>
  );
}
