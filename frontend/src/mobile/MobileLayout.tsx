import { useState, type ReactNode } from "react";
import { Alert, AppBar, BottomNavigation, BottomNavigationAction, Box, Button, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Paper, Toolbar, Typography } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EventIcon from "@mui/icons-material/Event";
import QueueIcon from "@mui/icons-material/HowToReg";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import PaymentsIcon from "@mui/icons-material/Payments";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { navigationGroups } from "../config/navigation";
import { pathAllowed, useMenuAccess } from "../config/menuAccess";
import ToastHost from "../components/ToastHost";
import { setVersao } from "./useDevice";

const TABS = [
  { label: "Agenda", path: "/agenda", icon: <EventIcon /> },
  { label: "Atendimento", path: "/painel-atendimentos", icon: <QueueIcon /> },
  { label: "Pacientes", path: "/pacientes", icon: <PeopleAltIcon /> },
  { label: "Financeiro", path: "/financeiro", icon: <PaymentsIcon /> },
];

// Versão para celular: barra de baixo com o que mais se usa, menu completo em "Mais" e telas próprias.
export default function MobileLayout({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const loc = useLocation();
  const menuAccess = useMenuAccess();
  const [open, setOpen] = useState(false);
  const blocked = !pathAllowed(loc.pathname, menuAccess);
  const current = TABS.findIndex((t) => loc.pathname === t.path || loc.pathname.startsWith(`${t.path}/`));
  const clinic = (() => { try { return JSON.parse(localStorage.getItem("dentalpos.clinic.identity.v1") || "{}").name || "CompletoDonto"; } catch { return "CompletoDonto"; } })();

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default", pb: "76px" }}>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
        <Toolbar sx={{ minHeight: 52, gap: 1 }}>
          <IconButton edge="start" onClick={() => setOpen(true)} aria-label="Menu"><MenuIcon /></IconButton>
          <IconButton onClick={() => { if ((window.history.state?.idx ?? 0) > 0) nav(-1); else nav("/"); }} aria-label="Voltar para a página anterior" sx={{ border: "1px solid", borderColor: "divider" }}><ArrowBackIcon /></IconButton>
          <Typography sx={{ fontWeight: 900, flex: 1 }} noWrap>{clinic}</Typography>
        </Toolbar>
      </AppBar>
      <ToastHost />
      <Box component="main" sx={{ p: 1.5 }}>
        {blocked ? <Alert severity="warning">Seu departamento não tem acesso a esta tela. Peça ao administrador para liberar em Configurações &gt; Permissões.</Alert> : children}
      </Box>

      <Paper elevation={8} sx={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 1200, pb: "env(safe-area-inset-bottom)" }}>
        <BottomNavigation showLabels value={current === -1 ? 4 : current} onChange={(_, v) => { if (v === 4) setOpen(true); else nav(TABS[v].path); }}>
          {TABS.map((t) => <BottomNavigationAction key={t.path} label={t.label} icon={t.icon} sx={{ minWidth: 0, px: 0.5 }} />)}
          <BottomNavigationAction label="Mais" icon={<MoreHorizIcon />} sx={{ minWidth: 0, px: 0.5 }} />
        </BottomNavigation>
      </Paper>

      <Drawer anchor="left" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: "min(86vw, 340px)" } } }}>
        <Box sx={{ p: 2 }}><Typography sx={{ fontWeight: 900, fontSize: 18 }}>{clinic}</Typography></Box>
        <Divider />
        <Box sx={{ overflowY: "auto", flex: 1 }}>
          {navigationGroups.map((g) => {
            const items = g.items.filter((i) => pathAllowed(i.path.split("?")[0], menuAccess));
            if (!items.length) return null;
            return (
              <List key={g.label} dense subheader={<Box sx={{ px: 2, pt: 1.5, pb: 0.5, display: "flex", alignItems: "center", gap: 1 }}>{g.icon}<Typography sx={{ fontSize: 12.5, fontWeight: 900, color: g.color || "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>{g.label}</Typography></Box>}>
                {items.map((i) => (
                  <ListItemButton key={`${g.label}-${i.path}-${i.label}`} onClick={() => { setOpen(false); nav(i.path); }}>
                    <ListItemIcon sx={{ minWidth: 36, color: g.color || "inherit" }}>{i.icon}</ListItemIcon>
                    <ListItemText primary={i.label} />
                  </ListItemButton>
                ))}
              </List>
            );
          })}
        </Box>
        <Divider />
        <Box sx={{ p: 1.5 }}><Button fullWidth variant="outlined" onClick={() => setVersao("computador")}>Usar a versão para computador</Button></Box>
      </Drawer>
    </Box>
  );
}
