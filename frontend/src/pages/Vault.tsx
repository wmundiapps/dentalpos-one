import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, MenuItem, Paper, TextField, Typography } from "@mui/material";
import PageHeader from "../components/PageHeader";

// Cofre do Asaas: saldo e resgate para a conta do gestor. Senha própria do cofre + código por e-mail em cada passo sensível.
const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Status = { configured: boolean; mine: boolean; canSetup: boolean; asaas: boolean };
type Dest = { id: string; label: string; ownerName: string; cpfCnpj: string; bankCode: string; agency: string; account: string; accountType: string; activeFrom: string; active: boolean };
type Transfer = { id: string; amount: number; status: string; error: string | null; createdAt: string };

export default function Vault() {
  const [st, setSt] = useState<Status | null>(null);
  const [token, setToken] = useState("");
  const tokenRef = useRef("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<{ kind: "setup" | "dest" | "transfer"; id: string; sentTo: string } | null>(null);
  const [code, setCode] = useState("");
  const [balance, setBalance] = useState<number | null>(null);
  const [dests, setDests] = useState<Dest[]>([]);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [newDest, setNewDest] = useState({ label: "Minha conta", ownerName: "", cpfCnpj: "", bankCode: "", agency: "", account: "", accountDigit: "", accountType: "CONTA_CORRENTE" });
  const [showDest, setShowDest] = useState(false);
  const [tf, setTf] = useState({ destinationId: "", amount: "", operationType: "PIX" });

  const call = useCallback(async <T,>(path: string, method = "GET", body?: unknown, withVault = false): Promise<T> => {
    const headers: Record<string, string> = { Authorization: `Bearer ${localStorage.getItem("dentalpos.token") || ""}`, "Content-Type": "application/json" };
    const clinic = localStorage.getItem("dentalpos.clinicId"); if (clinic) headers["X-Clinic-ID"] = clinic;
    if (withVault) headers["X-Vault-Token"] = tokenRef.current;
    const r = await fetch(`${API}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && withVault) { tokenRef.current = ""; setToken(""); }
    if (!r.ok) throw new Error(d?.error || `Erro ${r.status}`);
    return d as T;
  }, []);

  const loadStatus = useCallback(() => { call<Status>("/vault/status").then(setSt).catch((e) => setMsg({ ok: false, text: e.message })); }, [call]);
  useEffect(() => { loadStatus(); }, [loadStatus]);

  const loadOpen = useCallback(async () => {
    try {
      const [b, d, h] = await Promise.all([call<{ balance: number }>("/vault/balance", "GET", undefined, true), call<Dest[]>("/vault/destinations", "GET", undefined, true), call<Transfer[]>("/vault/transfers", "GET", undefined, true)]);
      setBalance(b.balance); setDests(d); setHistory(h);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro ao carregar o cofre." }); }
  }, [call]);
  useEffect(() => { if (token) void loadOpen(); }, [token, loadOpen]);

  // Fecha sozinho após 10 minutos (o servidor também expira o acesso).
  useEffect(() => { if (!token) return; const t = window.setTimeout(() => { tokenRef.current = ""; setToken(""); setBalance(null); }, 10 * 60000); return () => window.clearTimeout(t); }, [token]);

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro." }); } finally { setBusy(false); } };

  const setupRequest = () => run(async () => {
    if (pw !== pw2) throw new Error("As senhas não conferem.");
    const r = await call<{ challengeId: string; sentTo: string }>("/vault/setup/request", "POST", { password: pw });
    setChallenge({ kind: "setup", id: r.challengeId, sentTo: r.sentTo }); setCode("");
  });
  const unlock = () => run(async () => {
    const r = await call<{ token: string }>("/vault/unlock", "POST", { password: pw });
    tokenRef.current = r.token; setToken(r.token); setPw("");
  });
  const confirm = () => run(async () => {
    if (!challenge) return;
    if (challenge.kind === "setup") { await call("/vault/setup/confirm", "POST", { challengeId: challenge.id, code }); setChallenge(null); setPw(""); setPw2(""); setMsg({ ok: true, text: "Cofre criado. Agora abra com a sua senha." }); loadStatus(); }
    else if (challenge.kind === "dest") { await call("/vault/destinations/confirm", "POST", { challengeId: challenge.id, code }, true); setChallenge(null); setShowDest(false); setMsg({ ok: true, text: "Conta cadastrada. Ela poderá receber resgates em 24 horas (período de segurança)." }); await loadOpen(); }
    else { const r = await call<{ status: string }>("/vault/transfers/confirm", "POST", { challengeId: challenge.id, code }, true); setChallenge(null); setTf({ ...tf, amount: "" }); setMsg({ ok: true, text: `Resgate solicitado ao Asaas (${r.status}). Você receberá um e-mail de confirmação.` }); await loadOpen(); }
    setCode("");
  });
  const destRequest = () => run(async () => { const r = await call<{ challengeId: string; sentTo: string }>("/vault/destinations/request", "POST", newDest, true); setChallenge({ kind: "dest", id: r.challengeId, sentTo: r.sentTo }); setCode(""); });
  const transferRequest = () => run(async () => { const r = await call<{ challengeId: string; sentTo: string }>("/vault/transfers/request", "POST", tf, true); setChallenge({ kind: "transfer", id: r.challengeId, sentTo: r.sentTo }); setCode(""); });
  const removeDest = (id: string) => run(async () => { if (!window.confirm("Remover esta conta de resgate?")) return; await call(`/vault/destinations/${id}`, "DELETE", undefined, true); await loadOpen(); });

  const codeBox = challenge && (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: "grid", gap: 1.5, borderColor: "primary.main" }}>
      <Typography sx={{ fontWeight: 800 }}>Digite o código enviado para {challenge.sentTo}</Typography>
      <Typography variant="body2" color="text.secondary">O código vale por 10 minutos. Confira o e-mail antes de confirmar.</Typography>
      <TextField label="Código de 6 dígitos" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} slotProps={{ htmlInput: { inputMode: "numeric" } }} autoFocus />
      <Box sx={{ display: "flex", gap: 1 }}><Button variant="contained" disabled={busy || code.length !== 6} onClick={() => void confirm()}>{busy ? "Confirmando…" : "Confirmar"}</Button><Button color="inherit" disabled={busy} onClick={() => setChallenge(null)}>Cancelar</Button></Box>
    </Paper>
  );

  return (
    <Box>
      <PageHeader title="Cofre do Asaas" description="Saldo e resgate para a conta bancária do gestor. Acesso restrito, com senha própria e confirmação por e-mail." />
      {msg && <Alert severity={msg.ok ? "success" : "error"} sx={{ mb: 2 }} onClose={() => setMsg(null)}>{msg.text}</Alert>}
      {!st ? <Typography color="text.secondary">Carregando…</Typography> : !st.asaas ? <Alert severity="warning">A conta Asaas da clínica ainda não está configurada.</Alert>
        : !st.configured ? (
          st.canSetup ? (
            challenge ? codeBox : (
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5, maxWidth: 520 }}>
                <Typography sx={{ fontWeight: 800 }}>Criar o cofre</Typography>
                <Typography variant="body2" color="text.secondary">Crie uma senha só do cofre (diferente da senha do sistema). Mínimo de 10 caracteres, com letras e números. Enviaremos um código para o seu e-mail para confirmar.</Typography>
                <TextField type="password" label="Senha do cofre" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
                <TextField type="password" label="Repita a senha" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
                <Box><Button variant="contained" disabled={busy || pw.length < 10} onClick={() => void setupRequest()}>{busy ? "Enviando código…" : "Criar cofre"}</Button></Box>
              </Paper>
            )
          ) : <Alert severity="info">O cofre ainda não foi criado. Só o administrador pode criá-lo.</Alert>
        ) : !st.mine ? <Alert severity="warning">Acesso restrito ao gestor do cofre.</Alert>
        : !token ? (
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5, maxWidth: 520 }}>
            <Typography sx={{ fontWeight: 800 }}>Abrir o cofre</Typography>
            <TextField type="password" label="Senha do cofre" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" onKeyDown={(e) => { if (e.key === "Enter" && pw) void unlock(); }} />
            <Box><Button variant="contained" disabled={busy || !pw} onClick={() => void unlock()}>{busy ? "Abrindo…" : "Abrir"}</Button></Box>
            <Typography variant="caption" color="text.secondary">Cada abertura gera um aviso no seu e-mail. Depois de 5 senhas erradas o cofre trava por 15 minutos.</Typography>
          </Paper>
        ) : (
          <Box sx={{ display: "grid", gap: 2.5, maxWidth: 780 }}>
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
              <Typography variant="body2" color="text.secondary">Saldo disponível no Asaas</Typography>
              <Typography sx={{ fontSize: 34, fontWeight: 900 }}>{balance === null ? "…" : brl(balance)}</Typography>
              <Box sx={{ display: "flex", gap: 1, mt: 1 }}><Button size="small" onClick={() => void loadOpen()}>Atualizar</Button><Button size="small" color="inherit" onClick={() => { tokenRef.current = ""; setToken(""); setBalance(null); }}>Fechar cofre</Button></Box>
            </Paper>

            {challenge ? codeBox : (
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}>
                <Typography sx={{ fontWeight: 800 }}>Resgatar para minha conta</Typography>
                {dests.filter((d) => d.active).length === 0 && <Alert severity="info">Cadastre uma conta de destino abaixo. Ela só poderá receber resgates 24 horas depois do cadastro.</Alert>}
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" }, gap: 1.5 }}>
                  <TextField select label="Conta de destino" value={tf.destinationId} onChange={(e) => setTf({ ...tf, destinationId: e.target.value })}>
                    {dests.filter((d) => d.active).map((d) => <MenuItem key={d.id} value={d.id}>{d.label} — banco {d.bankCode}, ag. {d.agency}, c/c {d.account}</MenuItem>)}
                  </TextField>
                  <TextField label="Valor (R$)" value={tf.amount} onChange={(e) => setTf({ ...tf, amount: e.target.value.replace(/[^\d.,]/g, "") })} />
                  <TextField select label="Tipo" value={tf.operationType} onChange={(e) => setTf({ ...tf, operationType: e.target.value })}><MenuItem value="PIX">PIX</MenuItem><MenuItem value="TED">TED</MenuItem></TextField>
                </Box>
                <Box><Button variant="contained" disabled={busy || !tf.destinationId || !tf.amount} onClick={() => void transferRequest()}>{busy ? "Enviando código…" : "Resgatar"}</Button></Box>
              </Paper>
            )}

            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><Typography sx={{ fontWeight: 800 }}>Contas de destino</Typography><Button size="small" onClick={() => setShowDest(!showDest)}>{showDest ? "Fechar" : "Cadastrar conta"}</Button></Box>
              {dests.map((d) => (
                <Box key={d.id} sx={{ display: "flex", justifyContent: "space-between", gap: 1, py: 0.6, borderTop: "1px solid", borderColor: "divider", flexWrap: "wrap" }}>
                  <Box><Typography sx={{ fontWeight: 700 }}>{d.label} <Chip size="small" color={d.active ? "success" : "warning"} label={d.active ? "Ativa" : `Libera em ${new Date(d.activeFrom).toLocaleString("pt-BR")}`} /></Typography><Typography variant="body2" color="text.secondary">{d.ownerName} • CPF/CNPJ {d.cpfCnpj} • banco {d.bankCode} • ag. {d.agency} • conta {d.account}</Typography></Box>
                  <Button size="small" color="error" onClick={() => void removeDest(d.id)}>Remover</Button>
                </Box>
              ))}
              {showDest && !challenge && (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 1.5, mt: 1 }}>
                  <TextField label="Apelido" value={newDest.label} onChange={(e) => setNewDest({ ...newDest, label: e.target.value })} />
                  <TextField label="Titular" value={newDest.ownerName} onChange={(e) => setNewDest({ ...newDest, ownerName: e.target.value })} />
                  <TextField label="CPF/CNPJ do titular" value={newDest.cpfCnpj} onChange={(e) => setNewDest({ ...newDest, cpfCnpj: e.target.value })} />
                  <TextField label="Banco (código, ex.: 001)" value={newDest.bankCode} onChange={(e) => setNewDest({ ...newDest, bankCode: e.target.value })} />
                  <TextField label="Agência" value={newDest.agency} onChange={(e) => setNewDest({ ...newDest, agency: e.target.value })} />
                  <TextField label="Conta (sem dígito)" value={newDest.account} onChange={(e) => setNewDest({ ...newDest, account: e.target.value })} />
                  <TextField label="Dígito" value={newDest.accountDigit} onChange={(e) => setNewDest({ ...newDest, accountDigit: e.target.value })} />
                  <TextField select label="Tipo de conta" value={newDest.accountType} onChange={(e) => setNewDest({ ...newDest, accountType: e.target.value })}><MenuItem value="CONTA_CORRENTE">Corrente</MenuItem><MenuItem value="CONTA_POUPANCA">Poupança</MenuItem></TextField>
                  <Box sx={{ gridColumn: "1 / -1" }}><Button variant="contained" disabled={busy} onClick={() => void destRequest()}>{busy ? "Enviando código…" : "Enviar código por e-mail"}</Button></Box>
                </Box>
              )}
            </Paper>

            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
              <Typography sx={{ fontWeight: 800, mb: 1 }}>Últimos resgates</Typography>
              {history.length === 0 ? <Typography variant="body2" color="text.secondary">Nenhum resgate ainda.</Typography> : history.map((h) => (
                <Box key={h.id} sx={{ display: "flex", justifyContent: "space-between", gap: 1, py: 0.5, borderTop: "1px solid", borderColor: "divider", flexWrap: "wrap" }}>
                  <Typography>{new Date(h.createdAt).toLocaleString("pt-BR")} — {brl(h.amount)}</Typography>
                  <Chip size="small" color={h.status === "FALHOU" ? "error" : "default"} label={h.status === "FALHOU" ? `Recusado${h.error ? `: ${h.error}` : ""}` : h.status} />
                </Box>
              ))}
            </Paper>
          </Box>
        )}
    </Box>
  );
}
