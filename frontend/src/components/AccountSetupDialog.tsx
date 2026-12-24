import { useEffect, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { completeSetup, getSetupStatus } from "../services/SubscriptionApi";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

// Aparece depois que o cadastro instantâneo abriu o sistema: a pessoa cria login e senha sem perder o que já está usando.
export default function AccountSetupDialog() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ password: "", password2: "", clinica: "", cro: "", uf: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { getSetupStatus().then((r) => setOpen(r.pending)).catch(() => undefined); }, []);
  async function save() {
    if (f.password.length < 10) return setErr("A senha precisa ter pelo menos 10 caracteres.");
    if (f.password !== f.password2) return setErr("As senhas não conferem.");
    setBusy(true); setErr("");
    try { await completeSetup({ password: f.password, cro: f.cro, uf: f.uf, clinica: f.clinica }); setOpen(false); }
    catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
      <DialogTitle>Crie seu login e senha</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="success">Seu sistema já está aberto. O modo de teste <b>não é pago</b>: nada é cobrado. Crie sua senha para poder voltar depois.</Alert>
          <Typography variant="body2" color="text.secondary">Seu login é o e-mail que você informou.</Typography>
          {err && <Alert severity="error">{err}</Alert>}
          <TextField label="Crie uma senha (mínimo 10 caracteres)" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
          <TextField label="Repita a senha" type="password" value={f.password2} onChange={(e) => setF({ ...f, password2: e.target.value })} autoComplete="new-password" />
          <TextField label="Nome do consultório (opcional)" value={f.clinica} onChange={(e) => setF({ ...f, clinica: e.target.value })} />
          <Stack direction="row" spacing={1}>
            <TextField label="CRO (opcional)" value={f.cro} onChange={(e) => setF({ ...f, cro: e.target.value })} fullWidth />
            <TextField select label="UF" value={f.uf} onChange={(e) => setF({ ...f, uf: e.target.value })} sx={{ minWidth: 90 }}>{UFS.map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}</TextField>
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setOpen(false)} color="inherit">Agora não</Button>
        <Button variant="contained" onClick={save} disabled={busy}>Salvar e continuar</Button>
      </DialogActions>
    </Dialog>
  );
}
