import { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import { confirmEmailLink } from "../services/SubscriptionApi";

// Página aberta pelo link do e-mail de confirmação: /confirmar-email?token=...
export default function ConfirmEmail() {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!token) { setState("error"); setMessage("Link incompleto. Abra o link do e-mail de novo."); return; }
    confirmEmailLink(token).then(() => setState("ok")).catch((e) => { setState("error"); setMessage(e instanceof Error ? e.message : "Não foi possível confirmar agora."); });
  }, []);

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2, bgcolor: "background.default" }}>
      <Paper sx={{ p: 4, maxWidth: 460, width: "100%", textAlign: "center" }}>
        <Typography variant="h5" sx={{ mb: 2 }}>Confirmação de e-mail</Typography>
        {state === "loading" && <CircularProgress />}
        {state === "ok" && <Alert severity="success" sx={{ textAlign: "left" }}>E-mail confirmado! Agora você já pode cadastrar o cartão em Configurações &gt; Minha assinatura.</Alert>}
        {state === "error" && <Alert severity="error" sx={{ textAlign: "left" }}>{message}</Alert>}
        <Button sx={{ mt: 3 }} variant="contained" href="/">Entrar no DentalPos</Button>
      </Paper>
    </Box>
  );
}
