import { useEffect, useState } from "react";

// Versão do aparelho: celular (tela estreita) ou computador. O usuário pode forçar uma delas (guardado no navegador)
// e a escolha vale até ele trocar. ?versao=celular / ?versao=computador também funciona.
const KEY = "dentalpos.versao";
export type Versao = "celular" | "computador";

const stored = (): Versao | null => { try { const v = localStorage.getItem(KEY); return v === "celular" || v === "computador" ? v : null; } catch { return null; } };
const fromUrl = (): Versao | null => { try { const v = new URLSearchParams(window.location.search).get("versao"); return v === "celular" || v === "computador" ? v : null; } catch { return null; } };
const automatic = (): Versao => (window.matchMedia("(max-width: 820px)").matches ? "celular" : "computador");

export function setVersao(v: Versao | null) {
  try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* sem armazenamento */ }
  window.dispatchEvent(new Event("dentalpos-versao"));
}

export function useVersao(): Versao {
  const [v, setV] = useState<Versao>(() => { const u = fromUrl(); if (u) { try { localStorage.setItem(KEY, u); } catch { /* ok */ } return u; } return stored() || automatic(); });
  useEffect(() => {
    const update = () => setV(stored() || automatic());
    const mq = window.matchMedia("(max-width: 820px)");
    mq.addEventListener("change", update);
    window.addEventListener("dentalpos-versao", update);
    return () => { mq.removeEventListener("change", update); window.removeEventListener("dentalpos-versao", update); };
  }, []);
  return v;
}
