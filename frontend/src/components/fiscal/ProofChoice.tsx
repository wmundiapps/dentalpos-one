import { useEffect, useState } from "react";
import { Alert, Box, FormControlLabel, Radio, RadioGroup, Typography } from "@mui/material";
import { FiscalApi, type ProofSuggestion } from "../../services/FiscalApi";
import { money } from "../../utils/money";

export type ProofValue = "NOTA" | "RECIBO" | "OUTRO";
export const PROOF_LABEL: Record<string, string> = { NOTA: "Nota fiscal (pessoa jurídica)", RECIBO: "Recibo (pessoa física, Receita Saúde)", OUTRO: "Outro — o paciente não precisa de nota nem recibo" };

// Escolha do comprovante no contrato/orçamento, com a sugestão do sistema (despesas x imposto).
export default function ProofChoice({ value, onChange, amount }: { value: ProofValue | ""; onChange: (v: ProofValue) => void; amount?: number }) {
  const [sug, setSug] = useState<ProofSuggestion | null>(null);
  useEffect(() => { FiscalApi.suggestion(amount).then(setSug).catch(() => setSug(null)); }, [amount]);
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Typography sx={{ fontWeight: 800 }}>Comprovante do pagamento</Typography>
      {sug && (
        <Alert severity="info" sx={{ "& .MuiAlert-message": { width: "100%" } }}>
          <b>Sugestão do sistema: {sug.suggested === "NOTA" ? "NOTA FISCAL (pessoa jurídica)" : "RECIBO (pessoa física)"}.</b> {sug.reason}
          {sug.forAmount && <Box sx={{ mt: 0.5 }}>Neste valor ({money(sug.forAmount.amount)}), imposto estimado: nota fiscal {money(sug.forAmount.pjTax)} • recibo {money(sug.forAmount.pfTax)}.</Box>}
          <Box sx={{ mt: 0.5, fontSize: 12, opacity: 0.8 }}>{sug.warning}</Box>
        </Alert>
      )}
      <RadioGroup value={value} onChange={(e) => onChange(e.target.value as ProofValue)}>
        {(["NOTA", "RECIBO", "OUTRO"] as const).map((k) => <FormControlLabel key={k} value={k} control={<Radio size="small" />} label={PROOF_LABEL[k]} />)}
      </RadioGroup>
      {value === "NOTA" && <Alert severity="warning">Nota fiscal: o pagamento deve entrar na conta/maquininha da <b>pessoa jurídica</b> (Asaas PJ ou cartão PJ).</Alert>}
      {value === "RECIBO" && <Alert severity="warning">Recibo: o pagamento deve entrar na conta/maquininha da <b>pessoa física</b> (Asaas PF ou cartão PF) e o recibo vai para a Receita Saúde.</Alert>}
    </Box>
  );
}
