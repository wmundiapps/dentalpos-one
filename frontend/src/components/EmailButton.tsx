import { Button, IconButton, Tooltip } from "@mui/material";
import EmailIcon from "@mui/icons-material/Email";

// Atalho de e-mail ao lado do WhatsApp: abre o app de e-mail com o endereço do paciente. Some se não houver e-mail válido.
export default function EmailButton({ email, label, size = "small" }: { email?: string | null; label?: string; size?: "small" | "medium" }) {
  const to = String(email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return null;
  const href = `mailto:${to}`;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  if (label) return <Button variant="outlined" size={size} startIcon={<EmailIcon />} href={href} onClick={stop} sx={{ borderRadius: 99, fontWeight: 800 }}>{label}</Button>;
  return (
    <Tooltip title="Enviar e-mail">
      <IconButton size={size} component="a" href={href} onClick={stop} aria-label="Enviar e-mail" color="primary"><EmailIcon /></IconButton>
    </Tooltip>
  );
}
