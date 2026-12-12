import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { getUser } from '@/lib/services/accounts';
import { feedFor } from '@/lib/services/campaigns';
import { DESTAQUES } from '@/lib/ofertas';
import { dateBR } from '@/lib/format';

export const metadata = { title: 'Ofertas' };

export default async function Ofertas() {
  const { userId } = await requireRole('consumer');
  const user = await getUser(userId);
  const feed = await feedFor(user!.state, user!.city, 30, userId);
  return (
    <div className="stack">
      <h1>Ofertas para você</h1>
      <section className="card">
        <h2>Destaques do Cashbacksmart</h2>
        <div className="list">
          {DESTAQUES.map((d) => (
            <div key={d.titulo} className="card tight">
              <strong>{d.titulo}</strong>
              <p className="muted">{d.texto}</p>
              <Link href={d.href} className="btn coin sm">{d.cta}</Link>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>Das lojas de {user!.city} e das suas lojas</h2>
        {feed.length ? (
          <div className="list">
            {feed.map((o: any) => (
              <div key={o.id} className="card tight">
                <strong>{o.subject}</strong>
                <div className="muted">
                  {o.business}
                  {o.neighborhood ? ` · ${o.neighborhood}` : ''} · {dateBR(o.created_at)}
                </div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{o.body}</p>
                <Link href={`/app/lojas/${o.business_id}`} className="btn sm">Ver a loja</Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Ainda não há ofertas das lojas. Assim que elas publicarem, aparecem aqui.</p>
        )}
      </section>
    </div>
  );
}
