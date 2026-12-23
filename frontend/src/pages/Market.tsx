import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Checkbox, MenuItem, Paper, Tab, Tabs, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";
import { MarketApi, type Listing, type Opening, type Order, type Overview, type Profile } from "../services/MarketApi";

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ROLE: Record<string, string> = { AUXILIAR: "Auxiliar", DENTISTA: "Dentista", PROTETICO: "Protético", MARKETING: "Marketing", ADMINISTRACAO: "Administração", CONTABILIDADE: "Contabilidade" };
const STATUS: Record<string, string> = { AGUARDANDO_ACEITE: "Aguardando aceite dos termos", AGUARDANDO_PAGAMENTO: "Aguardando pagamento", PAGO_RETIDO: "Pago e retido", ENVIADO: "Enviado", ENTREGA_CONFIRMADA: "Entrega confirmada", LIBERADO: "Valor liberado ao vendedor", DISPUTA: "Em disputa", CANCELADO: "Cancelado", REEMBOLSADO: "Devolvido ao comprador" };
const UNIT: Record<string, string> = { DIA: "dia", HORA: "hora", MES: "mês" };
const money = (v: string) => v.replace(/[^\d,]/g, "");

// Classificados, compra e venda de materiais com pagamento retido e banco de empregos.
export default function Market() {
  const [ov, setOv] = useState<Overview | null>(null);
  const [tab, setTab] = useState(0);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { MarketApi.overview().then(setOv).catch((e) => setErr(e.message)); }, []);
  const note = (m: string) => { setMsg(m); setErr(""); };
  const fail = (e: unknown) => { setErr(e instanceof Error ? e.message : "Erro."); setMsg(""); };

  if (!ov) return <Box sx={{ p: 2 }}>{err ? <Alert severity="error">{err}</Alert> : "Carregando..."}</Box>;
  if (!ov.access.allowed) return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Mercado CompletoDonto" description="Classificados, compra e venda de materiais e empregos para quem trabalha com odontologia." />
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, maxWidth: 640 }}>
        <Typography variant="h6" sx={{ fontWeight: 800 }}>Acesso do Mercado</Typography>
        <Typography sx={{ mt: 1 }}>Quem assina o CompletoDonto já tem o Mercado liberado. Para usar só o Mercado, a assinatura avulsa é de {ov.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} por mês, com permanência mínima de {ov.minDays} dias.</Typography>
        <Alert severity="info" sx={{ mt: 2 }}>A assinatura avulsa está sendo liberada. Fale com a equipe pelo WhatsApp (44) 99946-6451 para entrar na lista.</Alert>
      </Paper>
    </Box>
  );
  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      <PageHeader title="Mercado CompletoDonto" description="Classificados, materiais com pagamento retido e banco de empregos." />
      {err && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setErr("")}>{err}</Alert>}
      {msg && <Alert severity="success" sx={{ mb: 1 }} onClose={() => setMsg("")}>{msg}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 2 }}>
        <Tab label="Classificados" /><Tab label="Materiais" /><Tab label="Empregos" /><Tab label="Meus pedidos" />{ov.admin && <Tab label="Administração" />}
      </Tabs>
      {tab === 0 && <Listings kinds={["CONSULTORIO_VENDA", "CONSULTORIO_LOCACAO"]} ov={ov} note={note} fail={fail} />}
      {tab === 1 && <Listings kinds={["MATERIAL"]} ov={ov} note={note} fail={fail} />}
      {tab === 2 && <Jobs ov={ov} note={note} fail={fail} />}
      {tab === 3 && <Orders note={note} fail={fail} admin={false} />}
      {tab === 4 && ov.admin && <Orders note={note} fail={fail} admin />}
    </Box>
  );
}

type P = { ov: Overview; note: (m: string) => void; fail: (e: unknown) => void };

function Listings({ kinds, ov, note, fail }: P & { kinds: string[] }) {
  const material = kinds[0] === "MATERIAL";
  const [rows, setRows] = useState<Listing[]>([]);
  const [mine, setMine] = useState<Listing[]>([]);
  const [f, setF] = useState({ kind: material ? "MATERIAL" : "", state: "", city: "", q: "" });
  const [open, setOpen] = useState(false);
  const [buy, setBuy] = useState<Listing | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [bf, setBf] = useState({ quantity: "1", doc: "", ok: false });
  const load = useCallback(() => {
    MarketApi.listings(f.kind ? f : { ...f, kind: "" }).then((r) => setRows(r.filter((x) => kinds.includes(x.kind)))).catch(fail);
    MarketApi.myListings().then((r) => setMine(r.filter((x) => kinds.includes(x.kind)))).catch(() => undefined);
  }, [f, kinds, fail]);
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    try { await MarketApi.createListing({ ...form, kind: material ? "MATERIAL" : form.kind || "CONSULTORIO_VENDA" }); setOpen(false); setForm({}); note("Anúncio publicado. Enviamos a confirmação por e-mail."); load(); } catch (e) { fail(e); }
  };
  const order = async () => {
    if (!buy) return;
    try { await MarketApi.createOrder({ listingId: buy.id, quantity: Number(bf.quantity) || 1, buyerDoc: bf.doc, acceptTerms: bf.ok }); setBuy(null); note("Pedido criado. Acompanhe em Meus pedidos: o pagamento só abre depois que as duas partes aceitarem os termos."); } catch (e) { fail(e); }
  };
  return (
    <Box>
      {material && <Alert severity={ov.termsApproved ? "info" : "warning"} sx={{ mb: 2 }}>{ov.termsApproved ? `Compra segura: o pagamento fica retido e só é liberado ao vendedor depois da confirmação da entrega. Taxa de intermediação de ${ov.feePct}% sobre a venda. O CompletoDonto não emite a nota fiscal da compra e venda (é do vendedor) e não é responsável por ela.` : "As compras de materiais estão sendo liberadas: os termos ainda aguardam aprovação. Você já pode anunciar."}</Alert>}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
        {!material && <TextField size="small" select label="Tipo" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} sx={{ minWidth: 190 }}><MenuItem value="">Todos</MenuItem><MenuItem value="CONSULTORIO_VENDA">Compra e venda de consultório</MenuItem><MenuItem value="CONSULTORIO_LOCACAO">Locação de consultório</MenuItem></TextField>}
        <TextField size="small" label="UF" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value.toUpperCase().slice(0, 2) })} sx={{ width: 80 }} />
        <TextField size="small" label="Cidade" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        <TextField size="small" label="Buscar" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Button variant="contained" onClick={() => { setForm({ kind: material ? "MATERIAL" : "CONSULTORIO_VENDA" }); setOpen(true); }}>Anunciar</Button>
      </Box>
      {rows.length === 0 && <Alert severity="info">Nenhum anúncio com esses filtros ainda. Seja o primeiro a anunciar.</Alert>}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {rows.map((l) => (
          <Paper key={l.id} variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mb: 0.5 }}>
              <Chip size="small" label={l.kind === "CONSULTORIO_VENDA" ? "Venda de consultório" : l.kind === "CONSULTORIO_LOCACAO" ? `Locação por ${UNIT[l.rentUnit || ""] || ""}` : `Material ${l.condition === "USADO" ? "usado" : "novo"}`} />
              <Chip size="small" variant="outlined" label={`${l.city}/${l.state}`} />
            </Box>
            <Typography sx={{ fontWeight: 800 }}>{l.title}</Typography>
            <Typography variant="h6" color="primary">{brl(l.priceCents)}{l.kind === "CONSULTORIO_LOCACAO" ? ` / ${UNIT[l.rentUnit || ""] || ""}` : ""}{material ? ` • ${l.quantity} un.` : ""}</Typography>
            <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{l.description}</Typography>
            {material ? (l.mine ? <Chip size="small" label="Seu anúncio" /> : <Button variant="contained" size="small" onClick={() => { setBf({ quantity: "1", doc: "", ok: false }); setBuy(l); }}>Comprar com pagamento retido</Button>)
              : <Typography variant="body2">{l.mine ? "Seu anúncio" : `Contato: ${l.contactName}${l.contactPhone ? ` • ${l.contactPhone}` : ""}`}</Typography>}
          </Paper>))}
      </Box>
      {mine.length > 0 && <><Typography sx={{ fontWeight: 800, mt: 3, mb: 1 }}>Meus anúncios</Typography>
        {mine.map((l) => <Paper key={l.id} variant="outlined" sx={{ p: 1.5, mb: 1, display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}><Typography sx={{ flex: 1, minWidth: 200 }}>{l.title} • {brl(l.priceCents)} • {l.status}</Typography>
          <Button size="small" onClick={() => MarketApi.listingStatus(l.id, l.status === "ATIVO" ? "PAUSADO" : "ATIVO").then(load).catch(fail)}>{l.status === "ATIVO" ? "Pausar" : "Reativar"}</Button>
          <Button size="small" onClick={() => MarketApi.listingStatus(l.id, "VENDIDO").then(load).catch(fail)}>Marcar vendido</Button>
          <Button size="small" color="inherit" onClick={() => MarketApi.listingStatus(l.id, "REMOVIDO").then(load).catch(fail)}>Remover</Button></Paper>)}</>}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Novo anúncio</DialogTitle>
        <DialogContent><Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          {!material && <TextField select label="Tipo" value={form.kind || "CONSULTORIO_VENDA"} onChange={(e) => setForm({ ...form, kind: e.target.value })}><MenuItem value="CONSULTORIO_VENDA">Compra e venda de consultório</MenuItem><MenuItem value="CONSULTORIO_LOCACAO">Locação de consultório</MenuItem></TextField>}
          <TextField label="Título" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <TextField label="Descrição" multiline minRows={3} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} helperText={material ? "Não coloque telefone, e-mail, link ou pix: a negociação é feita pelo CompletoDonto." : ""} />
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 80px 1fr", gap: 1.5 }}>
            <TextField label="Cidade" value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <TextField label="UF" value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase().slice(0, 2) })} />
            <TextField label="Valor (R$)" value={form.price || ""} onChange={(e) => setForm({ ...form, price: money(e.target.value) })} />
          </Box>
          {!material && form.kind === "CONSULTORIO_LOCACAO" && <TextField select label="Locação por" value={form.rentUnit || ""} onChange={(e) => setForm({ ...form, rentUnit: e.target.value })}><MenuItem value="DIA">Dia</MenuItem><MenuItem value="HORA">Hora</MenuItem><MenuItem value="MES">Mês</MenuItem></TextField>}
          {!material && <TextField label="Telefone para contato" value={form.contactPhone || ""} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />}
          {material && <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}><TextField select label="Estado" value={form.condition || "NOVO"} onChange={(e) => setForm({ ...form, condition: e.target.value })}><MenuItem value="NOVO">Novo</MenuItem><MenuItem value="USADO">Usado</MenuItem></TextField><TextField label="Quantidade" value={form.quantity || "1"} onChange={(e) => setForm({ ...form, quantity: e.target.value.replace(/\D/g, "") })} /></Box>}
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button><Button variant="contained" onClick={() => void save()}>Publicar</Button></DialogActions>
      </Dialog>
      <Dialog open={Boolean(buy)} onClose={() => setBuy(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Comprar: {buy?.title}</DialogTitle>
        <DialogContent><Box sx={{ display: "grid", gap: 1.5, pt: 1 }}>
          <TextField label="Quantidade" value={bf.quantity} onChange={(e) => setBf({ ...bf, quantity: e.target.value.replace(/\D/g, "") })} helperText={`Disponível: ${buy?.quantity || 0}`} />
          <TextField label="Seu CPF ou CNPJ (obrigatório)" value={bf.doc} onChange={(e) => setBf({ ...bf, doc: e.target.value })} />
          <Alert severity="info">Total: {buy ? brl(buy.priceCents * (Number(bf.quantity) || 1)) : ""}. O dinheiro fica retido até você confirmar o recebimento.</Alert>
          <Typography variant="caption" sx={{ whiteSpace: "pre-wrap" }}>{ov.termsText}</Typography>
          <FormControlLabel control={<Checkbox checked={bf.ok} onChange={(e) => setBf({ ...bf, ok: e.target.checked })} />} label="Li e aceito os termos do Mercado" />
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setBuy(null)}>Cancelar</Button><Button variant="contained" disabled={!bf.ok} onClick={() => void order()}>Criar pedido</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

function Orders({ note, fail, admin }: Pick<P, "note" | "fail"> & { admin: boolean }) {
  const [rows, setRows] = useState<Order[]>([]);
  const load = useCallback(() => { (admin ? MarketApi.adminOrders() : MarketApi.orders()).then(setRows).catch(fail); }, [admin, fail]);
  useEffect(() => { load(); }, [load]);
  const act = async (p: Promise<unknown>, m: string) => { try { await p; note(m); load(); } catch (e) { fail(e); } };
  return (
    <Box>
      {rows.length === 0 && <Alert severity="info">{admin ? "Nenhum pedido com valor retido ou em análise." : "Você ainda não tem pedidos."}</Alert>}
      {rows.map((o) => (
        <Paper key={o.id} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 3 }}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}><Typography sx={{ fontWeight: 800, flex: 1 }}>{o.title} (x{o.quantity})</Typography><Chip size="small" color={o.status === "DISPUTA" ? "error" : o.status === "LIBERADO" ? "success" : "default"} label={STATUS[o.status] || o.status} /></Box>
          <Typography variant="body2">{brl(o.amountCents)} • taxa {brl(o.feeCents)} • líquido ao vendedor {brl(o.sellerNetCents)}</Typography>
          <Typography variant="body2" color="text.secondary">{admin ? `${o.buyerName} (doc ${o.buyerDoc || "-"}) ← ${o.sellerName} (doc ${o.sellerDoc || "-"})` : `Você é ${o.role === "BUYER" ? "o comprador" : "o vendedor"} • ${o.role === "BUYER" ? o.sellerName : o.buyerName}`}{o.trackingCode ? ` • rastreio ${o.trackingCode}` : ""}</Typography>
          {o.disputeNote && <Alert severity="warning" sx={{ mt: 1 }}>Disputa: {o.disputeNote}</Alert>}
          <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}>
            {!admin && o.status === "AGUARDANDO_ACEITE" && ((o.role === "BUYER" && !o.buyerAcceptedAt) || (o.role === "SELLER" && !o.sellerAcceptedAt)) && <Button size="small" variant="contained" onClick={() => void act(MarketApi.orderAction(o.id, "accept"), "Termos aceitos.")}>Aceitar os termos</Button>}
            {!admin && o.status === "AGUARDANDO_PAGAMENTO" && o.role === "BUYER" && (o.paymentUrl ? <Button size="small" variant="contained" href={o.paymentUrl} target="_blank" rel="noopener">Pagar (Mercado Pago)</Button> : <Chip size="small" label="Link de pagamento em preparação" />)}
            {!admin && o.status === "PAGO_RETIDO" && o.role === "SELLER" && <Button size="small" variant="contained" onClick={() => { const c = window.prompt("Código de rastreio do envio:"); if (c) void act(MarketApi.orderAction(o.id, "ship", { trackingCode: c }), "Envio informado."); }}>Informar envio</Button>}
            {!admin && o.status === "ENVIADO" && o.role === "BUYER" && <Button size="small" variant="contained" onClick={() => void act(MarketApi.orderAction(o.id, "confirm"), "Recebimento confirmado.")}>Recebi a mercadoria</Button>}
            {!admin && ["PAGO_RETIDO", "ENVIADO", "ENTREGA_CONFIRMADA"].includes(o.status) && <Button size="small" color="warning" onClick={() => { const n = window.prompt("Explique o problema:"); if (n) void act(MarketApi.orderAction(o.id, "dispute", { note: n }), "Disputa aberta. O valor continua retido."); }}>Abrir disputa</Button>}
            {!admin && ["AGUARDANDO_ACEITE", "AGUARDANDO_PAGAMENTO"].includes(o.status) && <Button size="small" color="inherit" onClick={() => void act(MarketApi.orderAction(o.id, "cancel"), "Pedido cancelado.")}>Cancelar</Button>}
            {admin && o.status === "ENTREGA_CONFIRMADA" && <Button size="small" variant="contained" onClick={() => { if (window.confirm(`Confirma liberar ${brl(o.sellerNetCents)} ao vendedor ${o.sellerName}? Faça o repasse e só então confirme.`)) void act(MarketApi.release(o.id), "Valor liberado ao vendedor."); }}>Liberar ao vendedor</Button>}
            {admin && o.status === "DISPUTA" && <Button size="small" color="warning" onClick={() => { if (window.confirm("Devolver o valor ao comprador?")) void act(MarketApi.refund(o.id), "Pedido marcado como devolvido."); }}>Devolver ao comprador</Button>}
          </Box>
        </Paper>))}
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
    MarketApi.profiles(f).then(setProfiles).catch(fail);
    MarketApi.myProfile().then(setMe).catch(() => undefined);
  }, [f, fail]);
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
        <Button onClick={() => { setOf({}); setOOpen(true); }}>Publicar vaga</Button>
      </Box>
      {view === 0 && (openings.length === 0 ? <Alert severity="info">Nenhuma vaga com esses filtros.</Alert> : openings.map((o) => (
        <Paper key={o.id} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 3 }}>
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}><Chip size="small" label={ROLE[o.role] || o.role} /><Chip size="small" variant="outlined" label={`${o.city}/${o.state}`} />{o.contract && <Chip size="small" variant="outlined" label={o.contract} />}</Box>
          <Typography sx={{ fontWeight: 800, mt: 0.5 }}>{o.title}</Typography><Typography variant="body2" color="text.secondary">{o.contactName}</Typography>
          <Typography variant="body2" sx={{ my: 1, whiteSpace: "pre-wrap" }}>{o.description}</Typography>
          {!o.mine && <Button size="small" variant="contained" onClick={() => MarketApi.apply(o.id).then(() => note("Candidatura enviada. A clínica foi avisada por e-mail.")).catch(fail)}>Candidatar-me</Button>}
        </Paper>)))}
      {view === 1 && (profiles.length === 0 ? <Alert severity="info">Nenhum currículo com esses filtros.</Alert> : profiles.map((p) => (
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
