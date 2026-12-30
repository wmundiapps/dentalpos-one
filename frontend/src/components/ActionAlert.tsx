import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, Snackbar } from "@mui/material";

interface Detail { message: string; to: string; label: string }

// Aviso com botão "ir resolver" (playbook do ClubeFaz, item 8). A API devolve o erro com
// action: { to: "/configuracoes#minha-assinatura", label: "Cadastrar cartão" } e main.tsx dispara o evento.
// Também rola até a âncora (#...) depois de navegar.
export default function ActionAlert() {
  const [detail, setDetail] = useState<Detail | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onAlert = (e: Event) => setDetail((e as CustomEvent<Detail>).detail);
    window.addEventListener("dentalpos:action-alert", onAlert);
    return () => window.removeEventListener("dentalpos:action-alert", onAlert);
  }, []);

  // ScrollToHash: a página pode carregar depois (lazy), então tenta algumas vezes.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!id) return;
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); clearInterval(timer); }
      else if (++tries > 20) clearInterval(timer);
    }, 150);
    return () => clearInterval(timer);
  }, [location.pathname, location.hash]);

  // Só rotas internas (começam com "/" e não "//").
  const safe = detail && /^\/(?!\/)/.test(detail.to);
  return (
    <Snackbar open={Boolean(detail && safe)} onClose={() => setDetail(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
      <Alert severity="warning" variant="filled" onClose={() => setDetail(null)}
        action={detail ? <Button color="inherit" size="small" sx={{ fontWeight: 800 }} onClick={() => { navigate(detail.to); setDetail(null); }}>{detail.label}</Button> : undefined}>
        {detail?.message}
      </Alert>
    </Snackbar>
  );
}
