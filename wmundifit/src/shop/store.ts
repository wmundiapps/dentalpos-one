import { useCallback, useEffect, useState } from 'react';
import { getKv, setKv } from '../db';
import { seedShop, ShopData } from './catalog';

export * from './catalog';

export async function loadShop(): Promise<ShopData> {
  const d = await getKv<ShopData | null>('shop', null);
  if (d) return d;
  const s = seedShop();
  await setKv('shop', s);
  return s;
}

export function useShop() {
  const [data, setData] = useState<ShopData | null>(null);
  useEffect(() => { loadShop().then(setData); }, []);
  const save = useCallback(async (fn: (d: ShopData) => ShopData) => {
    const next = fn(await loadShop());
    await setKv('shop', next);
    setData(next);
  }, []);
  return { data, save };
}

