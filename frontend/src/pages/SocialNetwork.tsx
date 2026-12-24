import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Avatar, Badge, Box, Button, Card, CardContent, IconButton, Menu, MenuItem, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubble";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PageHeader from "../components/PageHeader";
import { SocialApi, type SChat, type SComment, type SInvite, type SMsg, type SPost, type SProfile } from "../services/SocialApi";

const when = (d: string) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const ini = (n: string) => n.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();
const PERSON = (p: SProfile) => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
    <Avatar sx={{ bgcolor: "#6366F1" }}>{ini(p.displayName)}</Avatar>
    <Box><Typography sx={{ fontWeight: 700, lineHeight: 1.2 }}>{p.displayName}</Typography><Typography variant="caption" color="text.secondary">@{p.handle}{p.headline ? ` · ${p.headline}` : ""}</Typography></Box>
  </Stack>
);

export default function SocialNetwork() {
  const [tab, setTab] = useState(0);
  const [cnt, setCnt] = useState({ unread: 0, invites: 0 });
  const [err, setErr] = useState("");
  const [chatWith, setChatWith] = useState<SProfile | null>(null);
  const refresh = useCallback(() => { SocialApi.counters().then(setCnt).catch(() => undefined); }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 30000); return () => clearInterval(t); }, [refresh]);
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Erro");
  return (
    <Box>
      <PageHeader title="Rede acadêmica" />
      {err && <Alert severity="error" onClose={() => setErr("")} sx={{ mb: 2 }}>{err}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 2 }}>
        <Tab label="Feed" />
        <Tab label="Buscar pessoas" />
        <Tab label={<Badge color="error" badgeContent={cnt.invites}>Convites&nbsp;&nbsp;</Badge>} />
        <Tab label="Conexões" />
        <Tab label={<Badge color="error" badgeContent={cnt.unread}>Mensagens&nbsp;&nbsp;</Badge>} />
        <Tab label="Meu perfil" />
      </Tabs>
      {tab === 0 && <Feed fail={fail} />}
      {tab === 1 && <Search fail={fail} onChat={(p) => { setChatWith(p); setTab(4); }} />}
      {tab === 2 && <Invites fail={fail} onDone={refresh} />}
      {tab === 3 && <Friends fail={fail} onChat={(p) => { setChatWith(p); setTab(4); }} />}
      {tab === 4 && <Chats fail={fail} open={chatWith} onDone={refresh} />}
      {tab === 5 && <MyProfile fail={fail} />}
    </Box>
  );
}

function Feed({ fail }: { fail: (e: unknown) => void }) {
  const [posts, setPosts] = useState<SPost[]>([]);
  const [text, setText] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => SocialApi.feed().then(setPosts).catch(fail), [fail]);
  useEffect(() => { load(); }, [load]);
  const more = () => posts.length && SocialApi.feed(posts[posts.length - 1].createdAt).then((r) => setPosts((p) => [...p, ...r])).catch(fail);
  return (
    <Stack spacing={2} sx={{ mx: "auto", maxWidth: 640 }}>
      <Card><CardContent>
        <TextField fullWidth multiline minRows={2} placeholder="Compartilhe algo com a rede..." value={text} onChange={(e) => setText(e.target.value)} slotProps={{ htmlInput: { maxLength: 1500 } }} />
        <Box sx={{ mt: 1, textAlign: "right" }}><Button variant="contained" disabled={text.trim().length < 2} onClick={() => SocialApi.post(text).then(() => { setText(""); load(); }).catch(fail)}>Publicar</Button></Box>
      </CardContent></Card>
      {posts.map((p) => (
        <Card key={p.id}><CardContent>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}>{PERSON(p.author)}<Typography variant="caption" color="text.secondary">{when(p.createdAt)}</Typography></Stack>
          <Typography sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}>{p.body}</Typography>
          <Stack direction="row" sx={{ alignItems: "center", mt: 1 }}>
            <IconButton onClick={() => SocialApi.like(p.id).then((r) => setPosts((a) => a.map((x) => x.id === p.id ? { ...x, liked: r.liked, likes: x.likes + (r.liked ? 1 : -1) } : x))).catch(fail)}>{p.liked ? <FavoriteIcon color="error" /> : <FavoriteBorderIcon />}</IconButton><Typography variant="body2">{p.likes}</Typography>
            <IconButton onClick={() => setOpen(open === p.id ? null : p.id)}><ChatBubbleOutlineIcon /></IconButton><Typography variant="body2">{p.comments}</Typography>
            {p.mine && <Button size="small" color="inherit" sx={{ ml: "auto" }} onClick={() => SocialApi.delPost(p.id).then(load).catch(fail)}>Remover</Button>}
          </Stack>
          {open === p.id && <Comments id={p.id} fail={fail} onAdd={load} />}
        </CardContent></Card>
      ))}
      {!posts.length && <Typography color="text.secondary" sx={{ textAlign: "center" }}>Ainda não há publicações. Seja o primeiro!</Typography>}
      {posts.length >= 20 && <Button onClick={more}>Ver mais</Button>}
    </Stack>
  );
}
function Comments({ id, fail, onAdd }: { id: string; fail: (e: unknown) => void; onAdd: () => void }) {
  const [rows, setRows] = useState<SComment[]>([]);
  const [t, setT] = useState("");
  const load = useCallback(() => SocialApi.comments(id).then(setRows).catch(fail), [id, fail]);
  useEffect(() => { load(); }, [load]);
  return (
    <Box sx={{ mt: 1 }}>
      {rows.map((c) => <Typography key={c.id} variant="body2" sx={{ mb: 0.5 }}><b>{c.author.displayName}</b> {c.body}</Typography>)}
      <Stack direction="row" spacing={1} sx={{ mt: 1 }}><TextField size="small" fullWidth placeholder="Comentar..." value={t} onChange={(e) => setT(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
        <Button disabled={!t.trim()} onClick={() => SocialApi.comment(id, t).then(() => { setT(""); load(); onAdd(); }).catch(fail)}>Enviar</Button></Stack>
    </Box>
  );
}

function Search({ fail, onChat }: { fail: (e: unknown) => void; onChat: (p: SProfile) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<SProfile[]>([]);
  const [anchor, setAnchor] = useState<{ el: HTMLElement; p: SProfile } | null>(null);
  useEffect(() => { if (q.trim().length < 2) { setRows([]); return; } const t = setTimeout(() => SocialApi.search(q).then(setRows).catch(fail), 350); return () => clearTimeout(t); }, [q, fail]);
  const set = (id: string, state: SProfile["state"]) => setRows((a) => a.map((x) => x.userId === id ? { ...x, state } : x));
  return (
    <Stack spacing={1.5} sx={{ mx: "auto", maxWidth: 640 }}>
      <TextField label="Buscar por nome ou @usuário" value={q} onChange={(e) => setQ(e.target.value)} />
      {rows.map((p) => (
        <Card key={p.userId}><CardContent><Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>{PERSON(p)}
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            {p.state === "NONE" && <Button variant="contained" onClick={() => SocialApi.invite(p.userId).then(() => set(p.userId, "SENT")).catch(fail)}>Convidar</Button>}
            {p.state === "SENT" && <Button disabled>Convite enviado</Button>}
            {p.state === "RECEIVED" && <Button variant="contained" onClick={() => SocialApi.invite(p.userId).then(() => set(p.userId, "FRIEND")).catch(fail)}>Aceitar</Button>}
            {p.state === "FRIEND" && <Button onClick={() => onChat(p)}>Mensagem</Button>}
            <IconButton onClick={(e) => setAnchor({ el: e.currentTarget, p })}><MoreVertIcon /></IconButton>
          </Stack></Stack></CardContent></Card>
      ))}
      <Menu open={Boolean(anchor)} anchorEl={anchor?.el} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { const p = anchor!.p; setAnchor(null); if (window.confirm(`Bloquear ${p.displayName}? A pessoa não será avisada.`)) SocialApi.block(p.userId).then(() => setRows((a) => a.filter((x) => x.userId !== p.userId))).catch(fail); }}>Bloquear</MenuItem>
      </Menu>
    </Stack>
  );
}

function Invites({ fail, onDone }: { fail: (e: unknown) => void; onDone: () => void }) {
  const [rows, setRows] = useState<SInvite[]>([]);
  const load = useCallback(() => SocialApi.invites().then(setRows).catch(fail), [fail]);
  useEffect(() => { load(); }, [load]);
  const act = (p: Promise<unknown>) => p.then(() => { load(); onDone(); }).catch(fail);
  return (
    <Stack spacing={1.5} sx={{ mx: "auto", maxWidth: 640 }}>
      {rows.map((i) => (
        <Card key={i.id}><CardContent><Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>{PERSON(i.from)}
          <Stack direction="row" spacing={1}><Button variant="contained" onClick={() => act(SocialApi.accept(i.id))}>Aceitar</Button><Button onClick={() => act(SocialApi.decline(i.id))}>Recusar</Button>
            <Button color="error" onClick={() => window.confirm("Bloquear? A pessoa não será avisada.") && act(SocialApi.block(i.from.userId))}>Bloquear</Button></Stack></Stack></CardContent></Card>
      ))}
      {!rows.length && <Typography color="text.secondary" sx={{ textAlign: "center" }}>Nenhum convite pendente.</Typography>}
    </Stack>
  );
}

function Friends({ fail, onChat }: { fail: (e: unknown) => void; onChat: (p: SProfile) => void }) {
  const [rows, setRows] = useState<SProfile[]>([]);
  const [blocked, setBlocked] = useState<SProfile[]>([]);
  const load = useCallback(() => { SocialApi.friends().then(setRows).catch(fail); SocialApi.blocked().then(setBlocked).catch(fail); }, [fail]);
  useEffect(() => { load(); }, [load]);
  return (
    <Stack spacing={1.5} sx={{ mx: "auto", maxWidth: 640 }}>
      {rows.map((p) => (<Card key={p.userId}><CardContent><Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>{PERSON(p)}
        <Stack direction="row" spacing={1}><Button onClick={() => onChat(p)}>Mensagem</Button><Button color="inherit" onClick={() => window.confirm("Desfazer conexão?") && SocialApi.removeFriend(p.userId).then(load).catch(fail)}>Desfazer</Button></Stack></Stack></CardContent></Card>))}
      {!rows.length && <Typography color="text.secondary" sx={{ textAlign: "center" }}>Você ainda não tem conexões. Use "Buscar pessoas".</Typography>}
      {blocked.length > 0 && <Typography variant="subtitle2" sx={{ mt: 2 }}>Bloqueados (só você vê esta lista)</Typography>}
      {blocked.map((p) => (<Card key={p.userId}><CardContent><Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>{PERSON(p)}<Button onClick={() => SocialApi.unblock(p.userId).then(load).catch(fail)}>Desbloquear</Button></Stack></CardContent></Card>))}
    </Stack>
  );
}

function Chats({ fail, open, onDone }: { fail: (e: unknown) => void; open: SProfile | null; onDone: () => void }) {
  const [list, setList] = useState<SChat[]>([]);
  const [cur, setCur] = useState<SProfile | null>(open);
  const [msgs, setMsgs] = useState<SMsg[]>([]);
  const [t, setT] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const loadList = useCallback(() => SocialApi.chats().then(setList).catch(fail), [fail]);
  const loadThread = useCallback(() => { if (cur) SocialApi.thread(cur.userId).then((m) => { setMsgs(m); onDone(); }).catch(fail); }, [cur, fail, onDone]);
  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => { loadThread(); if (!cur) return; const i = setInterval(loadThread, 8000); return () => clearInterval(i); }, [cur, loadThread]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "280px 1fr" }, gap: 2 }}>
      <Stack spacing={1}>
        {list.map((c) => (<Card key={c.userId} onClick={() => setCur(c.user)} sx={{ cursor: "pointer", border: cur?.userId === c.userId ? "2px solid #6366F1" : undefined }}><CardContent sx={{ py: 1.5 }}>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography sx={{ fontWeight: 700 }}>{c.user.displayName}</Typography>{c.unread > 0 && <Badge color="error" badgeContent={c.unread} />}</Stack>
          <Typography variant="body2" color="text.secondary" noWrap>{c.last}</Typography></CardContent></Card>))}
        {!list.length && <Typography color="text.secondary">Nenhuma conversa ainda. Converse com uma conexão aceita.</Typography>}
      </Stack>
      <Card sx={{ minHeight: 360 }}><CardContent>
        {!cur ? <Typography color="text.secondary">Escolha uma conversa.</Typography> : (<>
          <Typography sx={{ mb: 1, fontWeight: 800 }}>{cur.displayName}</Typography>
          <Box sx={{ height: 300, overflowY: "auto", display: "flex", flexDirection: "column", gap: 0.75 }}>
            {msgs.map((m) => (<Box key={m.id} sx={{ alignSelf: m.mine ? "flex-end" : "flex-start", bgcolor: m.mine ? "#6366F1" : "#eef", color: m.mine ? "#fff" : "inherit", px: 1.5, py: 0.75, borderRadius: 2, maxWidth: "80%" }}>
              <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{m.body}</Typography><Typography variant="caption" sx={{ opacity: 0.7 }}>{when(m.createdAt)}</Typography></Box>))}
            <div ref={end} />
          </Box>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}><TextField size="small" fullWidth placeholder="Mensagem..." value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && t.trim()) { SocialApi.send(cur.userId, t).then((m) => { setMsgs((a) => [...a, m]); setT(""); loadList(); }).catch(fail); } }} slotProps={{ htmlInput: { maxLength: 1000 } }} />
            <Button variant="contained" disabled={!t.trim()} onClick={() => SocialApi.send(cur.userId, t).then((m) => { setMsgs((a) => [...a, m]); setT(""); loadList(); }).catch(fail)}>Enviar</Button></Stack>
        </>)}
      </CardContent></Card>
    </Box>
  );
}

function MyProfile({ fail }: { fail: (e: unknown) => void }) {
  const [f, setF] = useState({ displayName: "", headline: "", bio: "", handle: "" });
  const [ok, setOk] = useState(false);
  useEffect(() => { SocialApi.me().then((p) => setF({ displayName: p.displayName, headline: p.headline || "", bio: p.bio || "", handle: p.handle })).catch(fail); }, [fail]);
  return (
    <Stack spacing={2} sx={{ mx: "auto", maxWidth: 520 }}>
      <Typography color="text.secondary">Seu usuário: @{f.handle}</Typography>
      <TextField label="Nome exibido" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
      <TextField label="Apresentação (ex.: Aluno de Odontologia, Professor de Endodontia)" value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} />
      <TextField label="Sobre mim" multiline minRows={3} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
      <Button variant="contained" onClick={() => SocialApi.saveMe(f).then(() => setOk(true)).catch(fail)}>Salvar</Button>
      {ok && <Alert severity="success">Perfil salvo.</Alert>}
    </Stack>
  );
}
