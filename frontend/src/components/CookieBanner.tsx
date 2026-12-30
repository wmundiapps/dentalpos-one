import { useEffect, useState } from "react";
import { Box, Button, Link, Stack, Typography } from "@mui/material";

import { adsEnabled, COOKIE_EVENT, getChoice, setChoice, type CookieChoice } from "../utils/ads";

// Aviso de cookies: só aparece com a medição de anúncios ligada. "Recusar" tem o mesmo peso de "Aceitar".
export default function CookieBanner() {
  const [open, setOpen] = useState(() => adsEnabled() && getChoice() === null);
  useEffect(() => {
    const reopen = () => { if (adsEnabled()) setOpen(true); };
    window.addEventListener(COOKIE_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_EVENT, reopen);
  }, []);
  if (!open) return null;
  const choose = (c: CookieChoice) => { setChoice(c); setOpen(false); };
  return (
    <Box role="dialog" aria-label="Aviso de cookies" className="no-print" sx={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 1400, maxWidth: 640, mx: "auto", bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 3, p: 2.5, boxShadow: 8 }}>
      <Typography sx={{ fontWeight: 800, mb: 0.5 }}>Cookies de anúncio</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Com o seu aceite, usamos cookies do Google Ads para saber se o cadastro veio de um anúncio. O login funciona com qualquer escolha.{" "}
        <Link href="/privacidade" target="_blank" rel="noopener">Política de privacidade</Link>
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="contained" onClick={() => choose("aceito")}>Aceitar</Button>
        <Button variant="contained" onClick={() => choose("recusado")}>Recusar</Button>
      </Stack>
    </Box>
  );
}
