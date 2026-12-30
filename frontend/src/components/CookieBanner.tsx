import { useEffect, useState } from "react";
import { Box, Button, Link, Stack, Typography } from "@mui/material";
import { adsEnabled, getChoice, loadAds, setChoice } from "../services/ads";

// Só aparece na página de cadastro, com medição configurada e sem escolha feita. "Recusar" tem o mesmo peso de "Aceitar".
export default function CookieBanner() {
  const publicPage = window.location.pathname.replace(/\/$/, "").endsWith("/cadastro");
  const [open, setOpen] = useState(() => publicPage && adsEnabled() && getChoice() === null);
  useEffect(() => { if (publicPage) loadAds(); }, [publicPage]);
  if (!open) return null;
  const choose = (c: "aceito" | "recusado") => { setChoice(c); setOpen(false); };
  return (
    <Box role="dialog" aria-label="Aviso de cookies" sx={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 1500, maxWidth: 640, mx: "auto", bgcolor: "background.paper", color: "text.primary", border: 1, borderColor: "divider", borderRadius: 3, p: 2.5, boxShadow: 6 }}>
      <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Cookies de anúncio</Typography>
      <Typography variant="body2" sx={{ mb: 1.5 }}>
        Com o seu aceite, usamos cookies do Google Ads só para saber se o cadastro veio de um anúncio. O acesso ao sistema funciona com qualquer escolha.{" "}
        <Link href="/privacidade" target="_blank" rel="noopener">Política de privacidade</Link>
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="contained" onClick={() => choose("aceito")}>Aceitar</Button>
        <Button variant="outlined" onClick={() => choose("recusado")}>Recusar</Button>
      </Stack>
    </Box>
  );
}
