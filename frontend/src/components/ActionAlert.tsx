import { Alert, Button } from "@mui/material";
import type { AlertColor } from "@mui/material";
import { appRootUrl } from "../services/DemoAccess";

export interface AlertAction { to: string; label: string }

// Aviso com botão "ir resolver". O servidor manda { error, action: { to, label } };
// "#âncora" rola até o campo na própria página, "/" abre a entrada do sistema e o resto é um endereço do app.
export function goTo(to: string) {
  if (to.startsWith("#")) {
    const el = document.getElementById(to.slice(1));
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    (el as HTMLElement | null)?.focus?.();
    return;
  }
  window.location.href = to === "/" ? appRootUrl() : to;
}

export default function ActionAlert({ message, action, severity = "error" }: { message: string; action?: AlertAction | null; severity?: AlertColor }) {
  return (
    <Alert severity={severity} sx={{ mb: 2 }} action={action ? <Button color="inherit" size="small" onClick={() => goTo(action.to)}>{action.label}</Button> : undefined}>
      {message}
    </Alert>
  );
}
