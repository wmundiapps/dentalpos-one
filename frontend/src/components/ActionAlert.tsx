import { Alert, Button, type AlertProps } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export interface ActionLink { to: string; label: string }

// Aviso com o botão que leva aonde resolver (item 8 do playbook).
export default function ActionAlert({ message, action, severity = "error", sx }: { message: string; action?: ActionLink | null; severity?: AlertProps["severity"]; sx?: AlertProps["sx"] }) {
  return (
    <Alert severity={severity} sx={sx} action={action ? <Button color="inherit" size="small" component={RouterLink} to={action.to}>{action.label}</Button> : undefined}>
      {message}
    </Alert>
  );
}
