import { Alert, Button } from "@mui/material";
import type { AlertColor } from "@mui/material";
import { appRootUrl } from "../services/DemoAccess";

// Aviso que pede uma ação sempre traz o botão que leva a onde resolver (regra do playbook, item 8).
// `to` pode ser um caminho do sistema ("/configuracoes#assinatura") ou um endereço completo.
export interface ActionTarget { to: string; label: string }

export function actionHref(to: string) {
  if (/^https?:\/\//i.test(to)) return to;
  return new URL(to.replace(/^\//, ""), appRootUrl()).toString();
}

export default function ActionAlert({ severity = "error", message, action, onClose }: { severity?: AlertColor; message: string; action?: ActionTarget | null; onClose?: () => void }) {
  return (
    <Alert
      severity={severity}
      sx={{ mb: 2 }}
      onClose={onClose}
      action={action ? <Button color="inherit" size="small" variant="outlined" href={actionHref(action.to)}>{action.label}</Button> : undefined}
    >
      {message}
    </Alert>
  );
}
