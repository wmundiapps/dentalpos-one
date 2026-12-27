import { Button } from "@mui/material";
import RequestQuoteIcon from "@mui/icons-material/RequestQuote";
import { useNavigate } from "react-router-dom";

// Abre o gerador de orçamento já com o paciente escolhido (prontuário, agenda, ficha).
export default function NewBudgetButton({ patientId, size = "medium", label = "Novo orçamento" }: { patientId?: string; size?: "small" | "medium" | "large"; label?: string }) {
  const navigate = useNavigate();
  return (
    <Button variant="contained" color="success" size={size} startIcon={<RequestQuoteIcon />} sx={{ fontWeight: 800 }}
      onClick={() => navigate(`/tabela-precos?novo=1${patientId ? `&paciente=${encodeURIComponent(patientId)}` : ""}`)}>{label}</Button>
  );
}
