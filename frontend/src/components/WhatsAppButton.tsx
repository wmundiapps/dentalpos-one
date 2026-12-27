import { IconButton, Tooltip, Button } from "@mui/material";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { whatsappUrl } from "../utils/whatsapp";

// Atalho de WhatsApp: ícone (padrão) ou botão com texto ("Conversar"). Não aparece se o paciente não tem telefone válido.
export default function WhatsAppButton({ phone, text, label, size = "small" }: { phone?: string | null; text?: string; label?: string; size?: "small" | "medium" }) {
  const url = whatsappUrl(phone, text);
  if (!url) return null;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  if (label) {
    return <Button variant="contained" color="success" size={size} startIcon={<WhatsAppIcon />} href={url} target="_blank" rel="noopener noreferrer" onClick={stop} sx={{ borderRadius: 99, fontWeight: 800, bgcolor: "#25D366", "&:hover": { bgcolor: "#1ebe5b" } }}>{label}</Button>;
  }
  return (
    <Tooltip title="Conversar no WhatsApp">
      <IconButton size={size} component="a" href={url} target="_blank" rel="noopener noreferrer" onClick={stop} aria-label="Conversar no WhatsApp" sx={{ color: "#25D366" }}>
        <WhatsAppIcon />
      </IconButton>
    </Tooltip>
  );
}
