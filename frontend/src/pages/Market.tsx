import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Checkbox, MenuItem, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { MarketApi, type Listing, type Opening, type Overview, type Profile } from "../services/MarketApi";

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ROLE: Record<string, string> = { AUXILIAR: "Auxiliar", DENTISTA: "Dentista", PROTETICO: "Protético", MARKETING: "Marketing", ADMINISTRACAO: "Administração", CONTABILIDADE: "Contabilidade" };
const UNIT: Record<string, string> = { DIA: "dia", HORA: "hora", MES: "mês" };
const money = (v: string) => v.replace(/[^\d,]/g, "");

// Classificados de consultório (venda e locação) e banco de empregos, por assinatura. Sem marketplace.
export default function Market() {
  const [ov, setOv] = useState<Overview | null>(null);
  const [tab, setTab] = useState(0);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [doc, setDoc] = useState("");
  const loadOv = useCallback(() => { MarketApi.overview().then(setOv).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { loadOv(); }, [loadOv]);
  const note = useCallback((m: string) => { setMsg(m); setErr(""); loadOv(); }, [loadOv]);
  const fail = useCallback((e: unknown) => { setErr(e instanceof Error ? e.message : "Erro."); setMsg(""); }, []);
  const pay = async (plan: "SEMESTRAL" | "ANUAL") => {
    try { const r = await MarketApi.checkout(plan, doc); window.open(r.url, "_blank", "noopener"); note("Link de pagamento aberto (Pix, boleto ou cartão). O acesso é liberado assim que o pagamento for confirmado, e enviamos um e-mail."); }
    catch (e) { fail(e); }
  };
  if (!ov) return <Box sx={{ p: 2 }}>{err ? <Alert severity="error">{err}</Alert> : "Carregando..."}</Box>;
  const until = ov.plan.until ? new Date(ov.plan.until).toLocaleDateString("pt-BR") : "";
  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Mercado CompletoDonto" description="Classificados de consultório (venda e locação) e banco de empregos." />
      {err && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setErr("")}>{err}</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 1 }} onClose={() => setMsg("")}>{msg}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3 }}>
        {ov.plan.active ? (
          <Typography>{ov.plan.plan === "GRATIS" ? <>Mercado <b>gratuito</b> para quem usa o CompletoDonto.</> : <>Plano {ov.plan.plan === "ANUAL" ? "anual" : "semestral"} ativo até <b>{until}</b>.</>} Neste mês: {ov.usage.ads} de {ov.usage.adsLimit} anúncios e {ov.usage.jobs} de {ov.usage.jobsLimit} vagas usados.</Typography>
        ) : (
          <Box>
            <Typography sx={{ fontWeight: 800 }}>Assine para publicar anúncios e vagas e ver currículos</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Em cada mês: até {ov.usage.adsLimit} anúncios de consultório e {ov.usage.jobsLimit} vagas. Ver os anúncios e as vagas é grátis. {ov.prices.subscriberDiscount ? "Você é assinante do CompletoDonto: 50% de desconto já aplicado." : "Assinante do CompletoDonto paga 50%."}</Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
              <TextField size="small" label="CPF ou CNPJ de quem paga" value={doc} onChange={(e) => setDoc(e.target.value)} />
              <Button variant="contained" onClick={() => void pay("SEMESTRAL")}>Semestral {ov.prices.SEMESTRAL.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</Button>
              <Button variant="outlined" onClick={() => void pay("ANUAL")}>Anual {ov.prices.ANUAL.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (uma vez só)</Button>
            </Box>
            <Typography variant="caption" color="text.secondary">O CPF/CNPJ só é pedido se a conta ainda não tiver. Pagamento por Pix, boleto ou cartão.</Typography>
          </Box>
        )}
      </Paper>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 2 }}>
        <Tab label="Classificados" /><Tab label="Empregos" />
      </Tabs>
      {tab === 0 && <Listings ov={ov} note={note} fail={fail} />}
      {tab === 1 && <Jobs ov={ov} note={note} fail={fail} />}
    </Box>
  );
}

type P = { ov: Overview; note: (m: string) => void; fail: (e: unknown) => void };

function Listings({ ov, note, fail }: P) {
  const [rows, setRows] = useState<Listing[]>([]);
  const [mine, setMine] = useState<Listing[]>([]);
  const [f, setF] = useState({ kind: "", state: "", city: "", q: "" });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    MarketApi.listings(f).then(setRows).catch(fail);
    MarketApi.myListings().then(setMine).catch(() => undefined);
  }, [f, fail]);
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    try { await MarketApi.createListing({ ...form, kind: form.kind || "CONSULTORIO_VENDA" }); setOpen(false); setForm({}); note("Anúncio publicado. Enviamos a confirmação por e-mail."); load(); } catch (e) { fail(e); }
  };
  const full = ov.usage.ads >= ov.usage.adsLimit;
  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        <TextField size="small" select label="Tipo" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} sx={{ minWidth: 190 }}><MenuItem value="">Todos</MenuItem><MenuItem value="CONSULTORIO_VENDA">Compra e venda de consultório</MenuItem><MenuItem value="CONSULTORIO_LOCACAO">Locação de consultório</MenuItem></TextField>
        <TextField size="small" label="UF" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase().slice(0, 2) })} sx={{ width: 80 }} />
        <TextField size="small" label="Cidade" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        <TextField size="small" label="Buscar" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Button variant="contained" disabled={!ov.plan.active || full} onClick={() => { setForm({ kind: "CONSULTORIO_VENDA" }); setOpen(true); }}>{full ? "Limite do mês atingido" : "Anunciar"}</Button>
      </Box>
      {rows.length === 0 && <Alert severity="info">Nenhum anúncio com esses filtros ainda.</Alert>}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {rows.map((l) => (
          <Paper key={l.id} variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 0.5 }}>
              <Chip size="small" label={l.kind === "CONSULTORIO_VENDA" ? "Venda de consultório" : `Locação por ${UNIT[l.rentUnit || ""] || ""}`} />
              <Chip size="small" variant="outlined" label={`${l.city}/${l.state}`} />
            </Box>
            <Typography sx={{ fontWeight: 800 }}>{l.title}</Typography>
            <Typography variant="h6" color="primary">{brl(l.priceCents)}{l.kind === "CONSULTORIO_LOCACAO" ? ` / ${UNIT[l.rentUnit || ""] || ""}` : ""}</Typography>
            <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{l.description}</Typography>
            <Typography variant="body2">{l.mine ? "Seu anúncio" : `Contato: ${l.contactName}${l.contactPhone ? ` • ${l.contactPhone}` : ""}`}</Typography>
          </Paper>))}
      </Box>
      {mine.length > 0 && <><Typography sx={{ fontWeight: 800, mt: 3, mb: 1 }}>Meus anúncios</Typography>
        {mine.map((l) => <Paper key={l.id} variant="outlined" sx={{ p: 1.5, mb: 1, display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}><Typography sx={{ flex: 1, minWidth: 200 }}>{l.title} • {brl(l.priceCents)} • {l.status}</Typography>
          <Button size="small" onClick={() => MarketApi.listingStatus(l.id, l.status === "ATIVO" ? "PAUSADO" : "ATIVO").then(load).catch(fail)}>{l.status === "ATIVO" ? "Pausar" : "Reativar"}</Button>
          <Button size="small" onClick={() => MarketApi.listingStatus(l.id, "VENDIDO").then(load).catch(fail)}>Marcar fechado</Button>
          <Button size="small" color="inherit" onClick={() => MarketApi.listingStatus(l.id, "REMOVIDO").then(load).catch(fail)}>Remover</Button></Paper>)}</>}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Novo anúncio de consultório</DialogTitle>
        <DialogContent><Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          <TextField select label="Tipo" value={form.kind || "CONSULTORIO_VENDA"} onChange={(e) => setForm({ ...form, kind: e.target.value })}><MenuItem value="CONSULTORIO_VENDA">Compra e venda de consultório</MenuItem><MenuItem value="CONSULTORIO_LOCACAO">Locação de consultório</MenuItem></TextField>
          <TextField label="Título" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <TextField label="Descrição" multiline minRows={3} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 80px 1fr", gap: 1.5 }}>
            <TextField label="Cidade" value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <TextField label="UF" value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase().slice(0, 2) })} />
            <TextField label="Valor (R$)" value={form.price || ""} onChange={(e) => setForm({ ...form, price: money(e.target.value) })} />
          </Box>
          {form.kind === "CONSULTORIO_LOCACAO" && <TextField select label="Locação por" value={form.rentUnit || ""} onChange={(e) => setForm({ ...form, rentUnit: e.target.value })}><MenuItem value="DIA">Dia</MenuItem><MenuItem value="HORA">Hora</MenuItem><MenuItem value="MES">Mês</MenuItem></TextField>}
          <TextField label="Telefone para contato" value={form.contactPhone || ""} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
          <Alert severity="info">Os interessados falam direto com você. O CompletoDonto não participa da negociação.</Alert>
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="contained" onClick={() => void save()}>Publicar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

function Jobs({ ov, note, fail }: P) {
  const [view, setView] = useState(0);
  const [f, setF] = useState({ role: "", state: "", city: "" });
  const [openings, setOpenings] = useState<Opening[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const [pf, setPf] = useState<Record<string, any>>({});
  const [pOpen, setPOpen] = useState(false);
  const [oOpen, setOOpen] = useState(false);
  const [of, setOf] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    MarketApi.openings(f).then(setOpenings).catch(fail);
    if (ov.plan.active) MarketApi.profiles(f).then(setProfiles).catch(fail);
    MarketApi.myProfile().then(setMe).catch(() => undefined);
  }, [f, fail, ov.plan.active]);
  useEffect(() => { load(); }, [load]);
  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        <TextField size="small" select label="Cargo" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} sx={{ minWidth: 170 }}><MenuItem value="">Todos</MenuItem>{ov.roles.map((r) => <MenuItem key={r} value={r}>{ROLE[r] || r}</MenuItem>)}</TextField>
        <TextField size="small" label="UF" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase().slice(0, 2) })} sx={{ width: 80 }} />
        <TextField size="small" label="Cidade" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        <Button variant={view === 0 ? "contained" : "outlined"} onClick={() => setView(0)}>Vagas</Button>
        <Button variant={view === 1 ? "contained" : "outlined"} onClick={() => setView(1)}>Currículos</Button>
        <Button onClick={() => { setPf(me ? { ...me, consent: true } : { consent: false, visible: true }); setPOpen(true); }}>{me ? "Editar meu currículo" : "Criar meu currículo"}</Button>
        <Button disabled={!ov.plan.active || ov.usage.jobs >= ov.usage.jobsLimit} onClick={() => { setOf({}); setOOpen(true); }}>{ov.usage.jobs >= ov.usage.jobsLimit && ov.plan.active ? "Limite de vagas do mês" : "Publicar vaga"}</Button>
      </Box>
      {view === 0 && (openings.length === 0 ? <Alert severity="info">Nenhuma vaga com esses filtros.</Alert> : openings.map((o) => (
        <Paper key={o.id} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 3 }}>
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}><Chip size="small" label={ROLE[o.role] || o.role} /><Chip size="small" variant="outlined" label={`${o.city}/${o.state}`} />{o.contract && <Chip size="small" variant="outlined" label={o.contract} />}</Box>
          <Typography sx={{ fontWeight: 800, mt: 0.5 }}>{o.title}</Typography><Typography variant="body2" color="text.secondary">{o.contactName}</Typography>
          <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{o.description}</Typography>
          {!o.mine && <Button size="small" variant="contained" onClick={() => MarketApi.apply(o.id).then(() => note("Candidatura enviada. A clínica foi avisada por e-mail.")).catch(fail)}>Candidatar-me</Button>}
        </Paper>)))}
      {view === 1 && (!ov.plan.active ? <Alert severity="info">Assine o plano do Mercado para ver currículos e abrir contatos.</Alert> : profiles.length === 0 ? <Alert severity="info">Nenhum currículo com esses filtros.</Alert> : profiles.map((p) => (
        <Paper key={p.id} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 3 }}>
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}><Chip size="small" label={ROLE[p.role] || p.role} /><Chip size="small" variant="outlined" label={`${p.city}/${p.state}`} /><Chip size="small" variant="outlined" label={`${p.years} ano(s)`} />{p.council && <Chip size="small" variant="outlined" label={p.council} />}</Box>
          <Typography sx={{ fontWeight: 800, mt: 0.5 }}>{p.firstName}</Typography>
          {p.availability && <Typography variant="body2">Disponibilidade: {p.availability}</Typography>}
          <Typography variant="body2" sx={{ my: 1 }}>{p.experience}</Typography>
          <Button size="small" variant="contained" onClick={() => MarketApi.profileContact(p.id).then((c) => window.alert(`${c.name}\nWhatsApp: ${c.whatsapp}\nE-mail: ${c.email}\n\nO candidato foi avisado por e-mail.`)).catch(fail)}>Ver contato</Button>
        </Paper>)))}
      <Dialog open={pOpen} onClose={() => setPOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Currículo simplificado</DialogTitle>
        <DialogContent><Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          <TextField label="Nome completo" value={pf.name || ""} onChange={(e) => setPf({ ...pf, name: e.target.value })} />
          <TextField select label="Cargo pretendido" value={pf.role || ""} onChange={(e) => setPf({ ...pf, role: e.target.value })}>{ov.roles.map((r) => <MenuItem key={r} value={r}>{ROLE[r] || r}</MenuItem>)}</TextField>
          <TextField label="E-mail" value={pf.email || ""} onChange={(e) => setPf({ ...pf, email: e.target.value })} />
          <TextField label="WhatsApp com DDD" value={pf.whatsapp || ""} onChange={(e) => setPf({ ...pf, whatsapp: e.target.value })} />
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 80px 100px", gap: 1.5 }}>
            <TextField label="Cidade" value={pf.city || ""} onChange={(e) => setPf({ ...pf, city: e.target.value })} />
            <TextField label="UF" value={pf.state || ""} onChange={(e) => setPf({ ...pf, state: e.target.value.toUpperCase().slice(0, 2) })} />
            <TextField label="Anos exp." value={pf.years ?? ""} onChange={(e) => setPf({ ...pf, years: e.target.value.replace(/\D/g, "") })} />
          </Box>
          <TextField label="Conselho (CRO/CRT, opcional)" value={pf.council || ""} onChange={(e) => setPf({ ...pf, council: e.target.value })} />
          <TextField label="Disponibilidade (ex.: manhã, integral)" value={pf.availability || ""} onChange={(e) => setPf({ ...pf, availability: e.target.value })} />
          <TextField label="Resumo da experiência" multiline minRows={3} value={pf.experience || ""} onChange={(e) => setPf({ ...pf, experience: e.target.value })} />
          <FormControlLabel control={<Checkbox checked={pf.visible !== false} onChange={(e) => setPf({ ...pf, visible: e.target.checked })} />} label="Deixar meu currículo visível para clínicas" />
          <FormControlLabel control={<Checkbox checked={Boolean(pf.consent)} onChange={(e) => setPf({ ...pf, consent: e.target.checked })} />} label="Autorizo mostrar meu currículo a clínicas. Meu contato só aparece quando elas pedirem, e eu serei avisado." />
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setPOpen(false)}>Cancelar</Button><Button variant="contained" onClick={() => MarketApi.saveProfile({ ...pf, years: Number(pf.years) || 0 }).then(() => { setPOpen(false); note("Currículo salvo."); load(); }).catch(fail)}>Salvar</Button></DialogActions>
      </Dialog>
      <Dialog open={oOpen} onClose={() => setOOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Publicar vaga</DialogTitle>
        <DialogContent><Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          <TextField select label="Cargo" value={of.role || ""} onChange={(e) => setOf({ ...of, role: e.target.value })}>{ov.roles.map((r) => <MenuItem key={r} value={r}>{ROLE[r] || r}</MenuItem>)}</TextField>
          <TextField label="Título da vaga" value={of.title || ""} onChange={(e) => setOf({ ...of, title: e.target.value })} />
          <TextField label="Descrição" multiline minRows={3} value={of.description || ""} onChange={(e) => setOf({ ...of, description: e.target.value })} />
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 80px 1fr", gap: 1.5 }}>
            <TextField label="Cidade" value={of.city || ""} onChange={(e) => setOf({ ...of, city: e.target.value })} />
            <TextField label="UF" value={of.state || ""} onChange={(e) => setOf({ ...of, state: e.target.value.toUpperCase().slice(0, 2) })} />
            <TextField select label="Contrato" value={of.contract || ""} onChange={(e) => setOf({ ...of, contract: e.target.value })}><MenuItem value="CLT">CLT</MenuItem><MenuItem value="PJ">PJ</MenuItem><MenuItem value="TEMPORARIO">Temporário</MenuItem><MenuItem value="ESTAGIO">Estágio</MenuItem></TextField>
          </Box>
          <TextField label="E-mail que recebe as candidaturas" value={of.contactEmail || ""} onChange={(e) => setOf({ ...of, contactEmail: e.target.value })} />
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setOOpen(false)}>Cancelar</Button><Button variant="contained" onClick={() => MarketApi.createOpening(of).then(() => { setOOpen(false); note("Vaga publicada."); load(); }).catch(fail)}>Publicar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
