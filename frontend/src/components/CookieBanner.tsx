import { useEffect, useState } from "react";
import { Box, Button, Link, Stack, Typography } from "@mui/material";

import { adsEnabled, COOKIE_EVENT, getChoice, setChoice } from "../lib/ads";

// Aviso de cookies: aparece só se houver medição de anúncios ligada (VITE_GADS_ID) e a pessoa ainda não escolheu.
// "Recusar" tem o mesmo peso de "Aceitar": consentimento não é decorativo.
// O texto abaixo é PROPOSTA (docs/legal/PROPOSTA-COOKIES-DENTALPOS.md) e só entra no ar com aprovação do Robson e da Dra. Roberta.
export default function CookieBanner() {
  const [open, setOpen] = useState(() => adsEnabled() && getChoice() === null);
  useEffect(() => {
    const reopen = () => { if (adsEnabled()) setOpen(true); };
    window.addEventListener(COOKIE_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_EVENT, reopen);
  }, []);
  if (!open) return null;
  const choose = (c: "aceito" | "recusado") => { setChoice(c); setOpen(false); };
  return (
    <Box role="dialog" aria-label="Aviso de cookies" sx={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 1400, maxWidth: 640, mx: "auto", bgcolor: "grey.900", color: "common.white", borderRadius: 3, p: 2.5, boxShadow: "0 8px 30px rgba(0,0,0,0.25)" }}>
      <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Cookies de anúncio</Typography>
      <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.85)", mb: 1.5 }}>
        Com o seu aceite, usamos cookies do Google Ads só para saber se o cadastro veio de um anúncio do DentalPos. Eles não guardam seu nome, e-mail ou CPF. Os cookies necessários para o sistema funcionar valem com qualquer escolha.{" "}
        <Link href="/privacidade" target="_blank" rel="noopener" sx={{ color: "warning.light" }}>Política de privacidade</Link>
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="contained" color="warning" onClick={() => choose("aceito")}>Aceitar</Button>
        <Button variant="outlined" onClick={() => choose("recusado")} sx={{ color: "common.white", borderColor: "rgba(255,255,255,0.6)" }}>Recusar</Button>
      </Stack>
    </Box>
  );
}
