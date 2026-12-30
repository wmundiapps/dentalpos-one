import { useEffect, useState } from 'react'
import { Box, Button, Link, Stack, Typography } from '@mui/material'

import { adsEnabled, COOKIE_EVENT, getChoice, setChoice } from '../lib/ads'

// Aviso de cookies: aparece só se a medição de anúncios estiver ligada (VITE_GADS_ID) e a pessoa ainda não escolheu.
// "Recusar" tem o mesmo peso de "Aceitar": consentimento não é decorativo.
// O link da política de privacidade vem de VITE_PRIVACY_URL (o texto legal só entra com aprovação).
const PRIVACY_URL = String(import.meta.env.VITE_PRIVACY_URL || '').trim()

export default function CookieBanner() {
  const [open, setOpen] = useState(() => adsEnabled() && getChoice() === null)
  useEffect(() => {
    const reopen = () => { if (adsEnabled()) setOpen(true) }
    window.addEventListener(COOKIE_EVENT, reopen)
    return () => window.removeEventListener(COOKIE_EVENT, reopen)
  }, [])
  if (!open) return null
  const choose = (c: 'aceito' | 'recusado') => { setChoice(c); setOpen(false) }
  return (
    <Box role="dialog" aria-label="Aviso de cookies" sx={{
      position: 'fixed', left: 16, right: 16, bottom: 16, zIndex: 1400, maxWidth: 640, mx: 'auto',
      bgcolor: '#0B1F33', color: '#fff', borderRadius: 3, p: 2.5, boxShadow: '0 8px 30px rgba(0,0,0,0.25)',
    }}>
      <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Cookies de anúncio</Typography>
      <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.85)', mb: 1.5 }}>
        Com o seu aceite, usamos cookies do Google Ads só para saber se o cadastro veio de um anúncio do DentalPos. Não guardam seu nome, e-mail ou CPF. Os cookies do login funcionam com qualquer escolha.{' '}
        {PRIVACY_URL && <Link href={PRIVACY_URL} target="_blank" rel="noopener" sx={{ color: '#F5C542' }}>Política de privacidade</Link>}
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="contained" onClick={() => choose('aceito')} sx={{ bgcolor: '#F5C542', color: '#0B1F33', '&:hover': { bgcolor: '#f2bb2a' } }}>Aceitar</Button>
        <Button variant="outlined" onClick={() => choose('recusado')} sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.6)' }}>Recusar</Button>
      </Stack>
    </Box>
  )
}
