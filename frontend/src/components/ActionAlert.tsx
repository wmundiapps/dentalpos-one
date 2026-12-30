import { Alert, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";

export interface ErrorAction { to: string; label: string }

// Aviso de erro com botão "resolver" (playbook item 8). Só navega para endereços do próprio sistema.
export default function ActionAlert({ message, action, onClose }: { message: string; action?: ErrorAction | null; onClose?: () => void }) {
  const navigate = useNavigate();
  const go = action && action.to.startsWith("/") && !action.to.startsWith("//") ? action : null;
  return (
    <Alert severity="error" sx={{ mb: 2 }} onClose={onClose}>
      {message}
      {go && <Button size="small" variant="contained" sx={{ ml: 1.5 }} onClick={() => navigate(go.to)}>{go.label}</Button>}
    </Alert>
  );
}
