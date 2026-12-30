import { Alert, Button, type AlertProps } from "@mui/material";

import { actionForMessage } from "../services/errorActions";

// Aviso que leva aonde se resolve: quando o servidor diz o destino, aparece um botão no próprio aviso.
// Sem destino, é um Alert comum. Usa link comum (href) porque o destino pode estar em outra parte do sistema.
export default function ActionAlert(props: AlertProps) {
  const { children, action, ...rest } = props;
  const fix = !action && typeof children === "string" ? actionForMessage(children) : undefined;
  return (
    <Alert {...rest} action={action ?? (fix && <Button href={fix.to} color="inherit" size="small" variant="outlined" sx={{ whiteSpace: "nowrap", alignSelf: "center" }}>{fix.label}</Button>)}>
      {children}
    </Alert>
  );
}
