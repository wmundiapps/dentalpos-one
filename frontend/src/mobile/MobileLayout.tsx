import { useState, type ReactNode } from "react";
import { Alert, AppBar, Badge, BottomNavigation, BottomNavigationAction, Box, Button, Collapse, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Paper, Toolbar, Typography } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import EventIcon from "@mui/icons-material/Event";
import QueueIcon from "@mui/icons-material/HowToReg";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import PaymentsIcon from "@mui/icons-material/Payments";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { navigationGroups } from "../config/navigation";
import { pathAllowed, useMenuAccess } from "../config/menuAccess";
import ToastHost from "../components/ToastHost";
import UnbilledCheckHost from "../components/UnbilledCheckHost";
import MobileVoiceNote from "./MobileVoiceNote";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import { useCriticalAlerts } from "../hooks/useCriticalAlerts";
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
  const { alerts } = useCriticalAlerts();
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState("");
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
          <IconButton onClick={() => nav("/avisos")} aria-label="Notificações"><Badge color="error" badgeContent={alerts.length} max={99}><NotificationsNoneIcon /></Badge></IconButton>
        </Toolbar>
      </AppBar>
      <ToastHost />
      <MobileVoiceNote />
      <UnbilledCheckHost />
      <Box component="main" sx={{ p: 1.5 }}>
        {blocked ? <Alert severity="warning">Seu departamento não tem acesso a esta tela. Peça ao administrador para liberar em Configurações &gt; Permissões.</Alert> : children}
      </Box>

      <Paper elevation={8} sx={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 1200, pb: "env(safe-area-inset-bottom)" }}>
        <BottomNavigation showLabels value={current === -1 ? 4 : current} onChange={(_, v) => { if (v === 4) setOpen(true); else nav(TABS[v].path); }}>
          {TABS.map((t) => <BottomNavigationAction key={t.path} label={t.label} icon={t.icon} sx={{ minWidth: 0, px: 0.5 }} />)}
          <BottomNavigationAction label="Mais" icon={<MoreHorizIcon />} sx={{ minWidth: 0, px: 0.5 }} />
        </BottomNavigation>
      </Paper>

      <Drawer anchor="left" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: "min(88vw, 360px)", bgcolor: "#0B1226", color: "#fff" } } }}>
        <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 1 }}><Typography sx={{ fontWeight: 900, fontSize: 17, flex: 1 }}>{clinic}</Typography></Box>
        <Divider sx={{ borderColor: "#24304F" }} />
        <Box sx={{ overflowY: "auto", flex: 1, p: 1 }}>
          {navigationGroups.map((g) => {
            const items = g.items.filter((i) => pathAllowed(i.path.split("?")[0], menuAccess));
            if (!items.length) return null;
            const isOpen = openGroup === g.label;
            return (
              <Box key={g.label}>
                <ListItemButton onClick={() => setOpenGroup(isOpen ? "" : g.label)} sx={{ borderRadius: 3, minHeight: 56, my: 0.3, color: "#fff", bgcolor: isOpen ? "rgba(59,130,246,.18)" : "transparent" }}>
                  <ListItemIcon sx={{ minWidth: 52, color: "inherit" }}>{g.icon}</ListItemIcon>
                  <ListItemText primary={<Typography component="span" sx={{ fontWeight: 800, fontSize: 16 }}>{g.label}</Typography>} />
                  {isOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </ListItemButton>
                <Collapse in={isOpen} timeout="auto" unmountOnExit>
                  <List dense disablePadding sx={{ pl: 1, pb: 0.5 }}>
                    {items.map((i) => (
                      <ListItemButton key={`${g.label}-${i.path}-${i.label}`} onClick={() => { setOpen(false); nav(i.path); }} sx={{ borderRadius: 2.5, minHeight: 44, color: "#CBD5E9" }}>
                        <ListItemIcon sx={{ minWidth: 38, color: g.color || "inherit" }}>{i.icon}</ListItemIcon>
                        <ListItemText primary={<Typography component="span" sx={{ fontSize: 14.5, fontWeight: 600 }}>{i.label}</Typography>} />
                      </ListItemButton>
                    ))}
                  </List>
                </Collapse>
              </Box>
            );
          })}
        </Box>
        <Divider sx={{ borderColor: "#24304F" }} />
        <Box sx={{ p: 1.5 }}><Button fullWidth variant="outlined" sx={{ color: "#fff", borderColor: "#3A4A73" }} onClick={() => setVersao("computador")}>Usar a versão para computador</Button></Box>
      </Drawer>
    </Box>
  );
}
