import { useEffect, useState } from "react";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import { adsPage, getChoice, setChoice, startAds, type CookieChoice } from "../lib/ads";

// Aparece só nas telas de venda, com a medição configurada, para quem ainda não escolheu. "Recusar" pesa igual a "Aceitar".
export default function CookieBanner() {
  const [open, setOpen] = useState(() => adsPage() && getChoice() === null);
  useEffect(() => { startAds(); }, []);
  if (!open) return null;
  const choose = (choice: CookieChoice) => { setChoice(choice); setOpen(false); };
  return (
    <Box role="dialog" aria-label="Aviso de cookies" sx={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 1400, maxWidth: 640, mx: "auto" }}>
      <Paper elevation={8} sx={{ p: 2.5, borderRadius: 3 }}>
        <Typography variant="body2" sx={{ mb: 1.5 }}>
          Com o seu aceite, usamos cookies do Google Ads só para saber se o cadastro veio de um anúncio.{" "}
          <a href="/privacidade" target="_blank" rel="noreferrer">Política de privacidade</a>
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={() => choose("aceito")}>Aceitar</Button>
          <Button variant="outlined" onClick={() => choose("recusado")}>Recusar</Button>
        </Stack>
      </Paper>
    </Box>
  );
}
