import { useEffect, useMemo, useState } from "react";

import { Alert, Box, Button, InputAdornment, Paper, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";
import { loadBackendPatients, type BackendPatient } from "../services/PatientApi";

// Busca de pacientes no celular: nome, telefone ou CPF; ligar e WhatsApp com um toque.
const digits = (v?: string | null) => String(v || "").replace(/\D/g, "");
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function MobilePatients() {
  const navigate = useNavigate();
  const [all, setAll] = useState<BackendPatient[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { loadBackendPatients().then(setAll).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar os pacientes.")); }, []);

  const rows = useMemo(() => {
    if (!all) return [];
    const t = norm(q.trim()); const d = digits(q);
    if (t.length < 2 && d.length < 3) return all.slice(0, 30);
    return all.filter((p) => norm(p.fullName).includes(t) || (d.length >= 3 && (digits(p.phone).includes(d) || digits(p.cpf).includes(d)))).slice(0, 50);
  }, [all, q]);

  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <TextField autoFocus placeholder="Nome, telefone ou CPF" value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
      {error && <Alert severity="error">{error}</Alert>}
      {all === null && !error && <Typography color="text.secondary">Carregando…</Typography>}
      {all && rows.length === 0 && <Alert severity="info">Nenhum paciente encontrado.</Alert>}
      {rows.map((p) => {
        const phone = digits(p.phone);
        return (
          <Paper key={p.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3, display: "grid", gap: 1 }}>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{p.fullName}</Typography>
              <Typography variant="body2" color="text.secondary">{[p.phone, p.status].filter(Boolean).join(" • ")}</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {phone && <Button variant="outlined" href={`tel:+55${phone}`}>Ligar</Button>}
              {phone && <Button variant="outlined" color="success" href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer">WhatsApp</Button>}
              {p.email && <Button variant="outlined" href={`mailto:${p.email}`}>E-mail</Button>}
              <Button variant="contained" onClick={() => navigate(`/ficha-paciente?patientId=${encodeURIComponent(p.id)}`)}>Abrir ficha</Button>
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}
