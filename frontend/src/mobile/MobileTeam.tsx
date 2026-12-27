import { useEffect, useMemo, useState } from "react";
import { Alert, Avatar, Box, Button, Chip, InputAdornment, List, ListItem, ListItemAvatar, ListItemText, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import { useNavigate } from "react-router-dom";
import { AccessApi, type AccessUser } from "../services/AccessApi";
import { loadTeamMembers, TEAM_ROLE_LABELS, type TeamMember } from "../services/TeamApi";
import { loadBackendDoctors, type BackendDoctor } from "../services/AppointmentApi";
import WhatsAppButton from "../components/WhatsAppButton";
import EmailButton from "../components/EmailButton";

// Equipe no celular: usuários com acesso, dentistas e auxiliares, com busca e contato direto.
type Row = { id: string; name: string; sub: string; email?: string | null; phone?: string | null };
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function MobileTeam() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<AccessUser[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [docs, setDocs] = useState<BackendDoctor[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    AccessApi.users().then(setUsers).catch(() => setUsers([]));
    loadTeamMembers().then(setMembers).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar a equipe."));
    loadBackendDoctors().then(setDocs).catch(() => setDocs([]));
  }, []);

  const sections = useMemo(() => {
    const t = norm(q.trim());
    const f = (r: Row[]) => (t ? r.filter((x) => norm(`${x.name} ${x.email || ""}`).includes(t)) : r);
    const acesso: Row[] = users.map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}`.trim(), sub: `${u.email} • ${u.role}`, email: u.email }));
    const dent: Row[] = docs.map((d: any) => ({ id: d.id, name: `${d.user?.firstName || ""} ${d.user?.lastName || ""}`.trim() || "Dentista", sub: `Dentista${d.cro ? ` • CRO ${d.cro}` : ""}`, email: d.user?.email }));
    const aux: Row[] = members.filter((m) => m.isActive !== false).map((m) => ({ id: m.id, name: m.fullName, sub: TEAM_ROLE_LABELS[m.role] || m.role, email: m.email, phone: m.phone }));
    return [["Usuários com acesso", f(acesso)], ["Dentistas", f(dent)], ["Auxiliares e laboratório", f(aux)]] as Array<[string, Row[]]>;
  }, [q, users, members, docs]);

  return (
    <Box sx={{ display: "grid", gap: 1.2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography sx={{ fontWeight: 900, fontSize: 20 }}>Equipe</Typography>
        <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => navigate("/equipe?editar=1")} sx={{ borderRadius: 99 }}>Adicionar</Button>
      </Box>
      <TextField placeholder="Pesquisar por profissional" value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ input: { endAdornment: <InputAdornment position="end"><SearchIcon /></InputAdornment> } }} />
      {error && <Alert severity="error">{error}</Alert>}
      {sections.map(([title, rows]) => rows.length > 0 && (
        <Box key={title}>
          <Typography sx={{ fontWeight: 800, mt: 1 }}>{title} <Chip size="small" label={rows.length} /></Typography>
          <List disablePadding>
            {rows.map((r) => (
              <ListItem key={r.id} divider disableGutters secondaryAction={<Box sx={{ display: "flex" }}><WhatsAppButton phone={r.phone} /><EmailButton email={r.email} /></Box>}>
                <ListItemAvatar><Avatar sx={{ bgcolor: "primary.main" }}>{initials(r.name)}</Avatar></ListItemAvatar>
                <ListItemText primary={<Typography sx={{ fontWeight: 700 }}>{r.name}</Typography>} secondary={r.sub} slotProps={{ secondary: { noWrap: true } }} sx={{ pr: 9 }} />
              </ListItem>
            ))}
          </List>
        </Box>
      ))}
    </Box>
  );
}
