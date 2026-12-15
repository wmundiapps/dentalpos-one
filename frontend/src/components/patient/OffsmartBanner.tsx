import { useCallback, useEffect, useState } from "react";
import { Alert, Button } from "@mui/material";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import { loadPatientVoucher, redeemOffsmart, type PatientVoucher } from "../../services/OffsmartApi";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Cupom Offsmart do paciente: aparece na ficha e na agenda para a recepção aplicar o desconto.
export default function OffsmartBanner({ patientId, canRedeem = false }: { patientId?: string | null; canRedeem?: boolean }) {
  const [data, setData] = useState<PatientVoucher | null>(null);
  const load = useCallback(() => { if (patientId) loadPatientVoucher(patientId).then(setData).catch(() => setData(null)); else setData(null); }, [patientId]);
  useEffect(load, [load]);
  const v = data?.enabled ? data.voucher : null;
  if (!v) return null;
  const redeem = async () => {
    const raw = window.prompt(`Valor do desconto aplicado (máximo ${brl(v.amount)}):`, String(v.amount));
    if (raw === null) return;
    const n = Number(raw.replace(",", "."));
    if (!n || n <= 0) return;
    try { await redeemOffsmart(v.id, n); load(); } catch (e) { window.alert(e instanceof Error ? e.message : "Não foi possível dar baixa."); }
  };
  return (
    <Alert severity="success" icon={<LocalOfferIcon />} sx={{ mb: 1.5, border: "2px solid", borderColor: "success.main" }}
      action={canRedeem ? <Button color="inherit" size="small" onClick={redeem}>Dar baixa</Button> : undefined}>
      <strong>Offsmart: {brl(v.amount)} de desconto em novos procedimentos</strong> — código {v.code}, válido até {new Date(v.expiresAt).toLocaleDateString("pt-BR")}.
    </Alert>
  );
}
