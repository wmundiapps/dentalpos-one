import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Switch, TextField, Typography } from "@mui/material";
import { AcademicApi, type AcademicCourse } from "../../services/AcademicApi";
import { brl, parseMoney } from "./moneyInput";

const CATEGORIES = ["Especialização", "Aperfeiçoamento", "Imersão", "Extensão", "Treinamento", "Manuais", "Artigos"];
const BLANK = { name: "", category: "Especialização", workloadHours: "", price: "", maxInstallments: "12", description: "", isActive: true, publicSale: false, headline: "", bannerUrl: "", checkoutUrl: "", accessUrl: "" };

export default function CoursesPanel() {
  const [rows, setRows] = useState<AcademicCourse[] | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<{ id: string | null; f: typeof BLANK } | null>(null);
  const [busy, setBusy] = useState(false);
  const [seller, setSeller] = useState<{ own: boolean; percent: number; walletId: string; approved: boolean } | null>(null);
  const [wallet, setWallet] = useState("");
  const [walletAck, setWalletAck] = useState(false);
  const [sellerMsg, setSellerMsg] = useState("");
  useEffect(() => { AcademicApi.courseSeller().then((r) => { setSeller(r); setWallet(r.walletId); }).catch(() => undefined); }, []);
  const saveWallet = async () => {
    try { const r = await AcademicApi.saveCourseSeller(wallet.trim()); setSeller(r); setSellerMsg(r.approved ? "Carteira salva." : "Carteira enviada. Assim que o CompletoDonto aprovar o seu cadastro de autor você recebe um e-mail e já pode vender."); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); setSellerMsg(""); }
  };
  const load = useCallback(() => { AcademicApi.courses().then((r) => { setRows(r); setError(""); }).catch((e) => setError(e instanceof Error ? e.message : "Erro ao carregar os cursos.")); }, []);
  useEffect(() => { load(); }, [load]);
  // O botão do topo da página manda ?novo=...: abre o cadastro e limpa o parâmetro.
  const [params, setParams] = useSearchParams();
  const novo = params.get("novo");
  useEffect(() => {
    if (!novo) return;
    setEdit({ id: null, f: { ...BLANK } });
    const next = new URLSearchParams(params); next.delete("novo"); setParams(next, { replace: true });
  }, [novo, params, setParams]);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      await AcademicApi.saveCourse(edit.id, { name: edit.f.name, category: edit.f.category, workloadHours: edit.f.workloadHours ? Number(edit.f.workloadHours) : null, price: parseMoney(edit.f.price) || 0, maxInstallments: Number(edit.f.maxInstallments) || 12, description: edit.f.description, isActive: edit.f.isActive, publicSale: edit.f.publicSale, headline: edit.f.headline, bannerUrl: edit.f.bannerUrl, checkoutUrl: edit.f.checkoutUrl, accessUrl: edit.f.accessUrl });
      setEdit(null); load();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 900 }}>Cursos</Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button variant="outlined" component="a" href="/cursos" target="_blank" rel="noopener">Ver vitrine</Button>
          <Button variant="contained" onClick={() => setEdit({ id: null, f: { ...BLANK } })}>Cadastrar curso</Button>
        </Box>
      </Box>
      {seller && !seller.own && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 3 }}>
          <Typography sx={{ fontWeight: 800 }}>Vender seus cursos</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Você fica com {seller.percent}% do valor líquido (depois das taxas do Asaas) e o CompletoDonto com {100 - seller.percent}%. A divisão é automática, direto na sua conta Asaas. Para isso, cadastre o ID da carteira da sua conta Asaas (no Asaas: Integrações).</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            <TextField size="small" label="ID da carteira Asaas" value={wallet} onChange={(e) => setWallet(e.target.value)} sx={{ minWidth: 320 }} />
            <FormControlLabel control={<Switch checked={walletAck} onChange={(e) => setWalletAck(e.target.checked)} />} label={`Aceito: ${seller.percent}% do valor líquido para mim e ${100 - seller.percent}% para o CompletoDonto`} />
            <Button variant="outlined" disabled={!walletAck || wallet.trim().length < 30} onClick={() => void saveWallet()}>Salvar carteira</Button>
          </Box>
          <Typography variant="caption" color="text.secondary">Situação: {seller.walletId ? (seller.approved ? "autor aprovado" : "aguardando aprovação do CompletoDonto") : "carteira não cadastrada"}.</Typography>
          {sellerMsg && <Alert severity="success" sx={{ mt: 1 }}>{sellerMsg}</Alert>}
        </Paper>
      )}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {rows === null ? <Typography color="text.secondary">Carregando…</Typography> : rows.length === 0 ? <Alert severity="info">Nenhum curso cadastrado. Cadastre o primeiro para poder matricular alunos.</Alert> : rows.map((c) => (
        <Box key={c.id} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "3fr 1fr 1fr 1fr auto" }, gap: 1.5, py: 1.2, borderTop: "1px solid", borderColor: "divider", alignItems: "center", opacity: c.isActive ? 1 : 0.55 }}>
          <Box><Typography sx={{ fontWeight: 800 }}>{c.name}</Typography><Typography variant="caption" color="text.secondary">{c.category}{c.description ? ` • ${c.description}` : ""}</Typography></Box>
          <Typography variant="body2">{c.workloadHours ? `${c.workloadHours} h` : "—"}</Typography>
          <Typography sx={{ fontWeight: 800 }}>{brl(c.price)}</Typography>
          <Typography variant="body2">até {c.maxInstallments}x</Typography>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>{!c.isActive && <Chip size="small" label="Inativo" />}<Button size="small" onClick={() => setEdit({ id: c.id, f: { name: c.name, category: c.category, workloadHours: c.workloadHours ? String(c.workloadHours) : "", price: String(c.price).replace(".", ","), maxInstallments: String(c.maxInstallments), description: c.description || "", isActive: c.isActive, publicSale: Boolean(c.publicSale), headline: c.headline || "", bannerUrl: c.bannerUrl || "", checkoutUrl: c.checkoutUrl || "", accessUrl: c.accessUrl || "" } })}>Editar</Button></Box>
        </Box>
      ))}
      <Dialog open={Boolean(edit)} onClose={() => !busy && setEdit(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 800 }}>{edit?.id ? "Editar curso" : "Cadastrar curso"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px!important" }}>
          {edit && (<>
            <TextField label="Nome do curso" value={edit.f.name} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, name: e.target.value } })} required />
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField select label="Tipo do curso" value={edit.f.category} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, category: e.target.value } })}>{(CATEGORIES.includes(edit.f.category) ? CATEGORIES : [edit.f.category, ...CATEGORIES]).map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</TextField>
              <TextField label="Carga horária (horas)" value={edit.f.workloadHours} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, workloadHours: e.target.value.replace(/\D/g, "") } })} />
              <TextField label="Valor do curso (R$)" value={edit.f.price} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, price: e.target.value.replace(/[^\d.,]/g, "") } })} />
              <TextField label="Máximo de parcelas" value={edit.f.maxInstallments} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, maxInstallments: e.target.value.replace(/\D/g, "") } })} />
            </Box>
            <TextField label="Descrição (opcional)" value={edit.f.description} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, description: e.target.value } })} multiline minRows={2} />
            <FormControlLabel control={<Switch checked={edit.f.publicSale} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, publicSale: e.target.checked } })} />} label="Vender na vitrine pública (/cursos): aparecem só o banner, o que resolve e a descrição" />
            {edit.f.publicSale && (<>
              <TextField label="O que este curso resolve (frase curta)" value={edit.f.headline} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, headline: e.target.value } })} />
              <TextField label="Link da imagem do banner (https://...)" value={edit.f.bannerUrl} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, bannerUrl: e.target.value.trim() } })} />
              <TextField label="Link do conteúdo (enviado por e-mail só depois do pagamento)" value={edit.f.accessUrl} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, accessUrl: e.target.value.trim() } })} />
              <TextField label={seller && !seller.own ? "Checkout externo (indisponível para autores)" : "Checkout externo (opcional: Mercado Pago, Stripe, Hotmart)"} disabled={Boolean(seller && !seller.own)} value={edit.f.checkoutUrl} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, checkoutUrl: e.target.value.trim() } })} helperText="Deixe em branco para cobrar pelo Asaas da WMundi (Pix, boleto e cartão)." />
              {edit.id && <Alert severity="info">Link para as campanhas: https://app.completodonto.com.br/cursos?c={edit.id}&utm_source=meta&utm_campaign=NOME</Alert>}
            </>)}
            <FormControlLabel control={<Switch checked={edit.f.isActive} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, isActive: e.target.checked } })} />} label="Curso ativo (aparece nas matrículas)" />
          </>)}
        </DialogContent>
        <DialogActions><Button disabled={busy} onClick={() => setEdit(null)}>Cancelar</Button><Button variant="contained" disabled={busy || (edit?.f.name.trim().length || 0) < 3} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar"}</Button></DialogActions>
      </Dialog>
    </Paper>
  );
}
