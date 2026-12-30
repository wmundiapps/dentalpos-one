import { Alert, type AlertColor, Box, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";

// Item 8 do playbook de reaproveitar (wmundiapps/ifaco): erro de servidor com botão "ir resolver".
// O backend manda { error, action: { to, label } } (ver backend/src/lib/httpError.ts e
// subscriptionBlock() em backend/src/services/subscriptionService.ts); esta tela usa isso para
// mostrar um botão que já leva a pessoa para onde ela precisa ir, em vez de só um texto de erro.

export interface ActionAlertAction {
  to: string;
  label: string;
}

export function errorAction(payload: unknown): ActionAlertAction | null {
  const a = (payload as { action?: ActionAlertAction } | null | undefined)?.action;
  return a && typeof a.to === "string" && typeof a.label === "string" ? a : null;
}

export default function ActionAlert({
  message,
  action,
  severity = "error",
  onClose,
}: {
  message: string;
  action?: ActionAlertAction | null;
  severity?: AlertColor;
  onClose?: () => void;
}) {
  const navigate = useNavigate();
  if (!message) return null;
  return (
    <Alert severity={severity} onClose={onClose} sx={{ "& .MuiAlert-message": { width: "100%" } }}>
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
        <span>{message}</span>
        {action && (
          <Button size="small" variant="contained" onClick={() => navigate(action.to)}>
            {action.label}
          </Button>
        )}
      </Box>
    </Alert>
  );
}
