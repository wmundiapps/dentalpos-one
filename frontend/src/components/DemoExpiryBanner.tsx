import { useEffect, useState } from "react";
import { Box, Button } from "@mui/material";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const WHATSAPP_CONTRATAR = "https://wa.me/5544999466451?text=" + encodeURIComponent("Olá! Testei o EduMaster Pro e quero contratar.");

/**
 * Faixa discreta de demonstração: sempre visível no modo EduMaster, com um botão para contratar.
 * Mostra também o prazo (quando o servidor define DEMO_EXPIRES_AT), mas o botão de contratar
 * aparece mesmo sem prazo configurado — cada instituição que está testando pode querer fechar a
 * qualquer momento, não só perto do fim do prazo.
 */
export default function DemoExpiryBanner() {
  const [info, setInfo] = useState<{ expiresAt: string | null; expired: boolean; daysLeft: number | null } | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch(`${API}/demo-info`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo) setInfo(j); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  const data = info?.expiresAt ? new Date(info.expiresAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
  const texto = !data
    ? "Você está em um ambiente de demonstração do EduMaster Pro."
    : info?.expired
      ? `Demonstração encerrada em ${data}.`
      : `Ambiente de demonstração disponível até ${data} (${info?.daysLeft} ${info?.daysLeft === 1 ? "dia restante" : "dias restantes"}).`;
  return (
    <Box
      className="no-print"
      sx={{
        bgcolor: "primary.main",
        color: "primary.contrastText",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 1,
        fontSize: 13,
        fontWeight: 600,
        py: 0.5,
        px: 1.5,
      }}
    >
      <span>{texto}</span>
      <Button
        size="small"
        variant="contained"
        color="secondary"
        onClick={() => window.open(WHATSAPP_CONTRATAR, "_blank", "noopener,noreferrer")}
        sx={{ fontWeight: 800, py: 0.25 }}
      >
        Quero contratar
      </Button>
    </Box>
  );
}
