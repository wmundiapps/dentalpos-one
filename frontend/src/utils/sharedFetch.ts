// Junta chamadas iguais feitas ao mesmo tempo (vários componentes pedem o mesmo aviso ao abrir a tela) e guarda a resposta por alguns segundos.
// O servidor usa 1 conexão por instância: pedir 4 vezes a mesma coisa de uma vez estourava o limite e dava "erro interno do servidor".
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

export function sharedFetch<T>(key: string, load: () => Promise<T>, ttlMs = 15000): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.promise as Promise<T>;
  const promise = load().catch((error) => { cache.delete(key); throw error; });
  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function clearSharedFetch(prefix = "") {
  for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k);
}
