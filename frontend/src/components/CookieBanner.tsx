import { useEffect, useState } from "react";
import { Box, Button, Paper, Typography } from "@mui/material";
import { GADS_ID, enableAds, readChoice, saveChoice } from "../lib/ads";

// Só aparece quando a medição de anúncios está configurada (VITE_GADS_ID). Aceitar e recusar têm o mesmo destaque.
export default function CookieBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!GADS_ID) return;
    if (readChoice() === null) setOpen(true);
    else enableAds();
  }, []);
  if (!GADS_ID || !open) return null;
  const choose = (c: "granted" | "denied") => { saveChoice(c); setOpen(false); };
  return (
    <Paper elevation={6} role="dialog" aria-label="Cookies" sx={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 1600, p: 2, maxWidth: 720, mx: "auto" }}>
      <Typography variant="body2" sx={{ mb: 1.5 }}>
        Usamos cookies essenciais para o sistema funcionar. Com o seu aceite, usamos também cookies de medição de anúncios (Google Ads) para saber quais campanhas trazem cadastros. Você pode recusar sem perder nenhuma função. Detalhes na <a href="/privacidade">Política de Privacidade</a>.
      </Typography>
      <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <Button variant="outlined" onClick={() => choose("denied")}>Recusar</Button>
        <Button variant="outlined" onClick={() => choose("granted")}>Aceitar</Button>
      </Box>
    </Paper>
  );
}
