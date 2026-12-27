import { Alert, Box, Chip, Paper, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useCriticalAlerts } from "../hooks/useCriticalAlerts";

// Central de avisos no celular: tudo que precisa de atenção, por área. Avisos e pendências nunca são desligados (regra do sistema).
export default function MobileAlerts() {
  const navigate = useNavigate();
  const { alerts } = useCriticalAlerts();
  const areas = Array.from(new Set(alerts.map((a) => a.area)));
  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <Typography sx={{ fontWeight: 900, fontSize: 20 }}>Notificações</Typography>
      {alerts.length === 0 && <Alert severity="success">Tudo em dia. Nenhum aviso agora.</Alert>}
      {areas.map((area) => (
        <Box key={area}>
          <Typography sx={{ fontWeight: 800, mb: 0.5 }}>{area} <Chip size="small" label={alerts.filter((a) => a.area === area).length} /></Typography>
          {alerts.filter((a) => a.area === area).map((a) => (
            <Paper key={a.id} variant="outlined" onClick={() => a.route && navigate(a.route)} sx={{ p: 1.4, mb: 1, borderRadius: 3, borderLeft: "5px solid", borderLeftColor: a.severity === "error" ? "error.main" : "warning.main", cursor: a.route ? "pointer" : "default" }}>
              <Typography sx={{ fontWeight: 800 }}>{a.title}</Typography>
              <Typography variant="body2" color="text.secondary">{a.description}</Typography>
            </Paper>
          ))}
        </Box>
      ))}
    </Box>
  );
}
