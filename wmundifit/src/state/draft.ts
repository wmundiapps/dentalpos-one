import { useCallback, useEffect, useRef, useState } from 'react';
import { getKv, setKv } from '../db';

/** Rascunho salvo a cada alteração: sair da tela ou fechar o app não perde o preenchimento. */
export function useDraft<T extends object>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const init = useRef(initial);
  useEffect(() => {
    getKv<T | null>('draft:' + key, null).then((d) => { if (d) setV({ ...init.current, ...d }); setReady(true); });
  }, [key]);
  const set = useCallback((n: T | ((p: T) => T)) => setV((p) => {
    const nv = typeof n === 'function' ? (n as (p: T) => T)(p) : n;
    setKv('draft:' + key, nv);
    return nv;
  }), [key]);
  return [v, set, ready] as const;
}

export async function getAccepted(): Promise<Record<string, string>> { return getKv<Record<string, string>>('accepted', {}); }
export async function setAccepted(docId: string, version: string | null) {
  const cur = await getAccepted();
  if (version) cur[docId] = version; else delete cur[docId];
  await setKv('accepted', cur);
}
