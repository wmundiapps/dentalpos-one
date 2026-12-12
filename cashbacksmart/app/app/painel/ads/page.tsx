import { requireBusiness } from '@/lib/auth';
import { adsCampaigns, adsStatus } from '@/lib/services/ads';
import { brl, dateTimeBR } from '@/lib/format';
import { config } from '@/lib/config';
import { ActionForm, Submit } from '@/components/ui';
import { adsApproveAction, adsCancelAction, adsCreateAction, adsTopupAction } from '@/app/actions';

export const metadata = { title: 'Cashbacksmart Ads' };

const ST: Record<string, string> = { review: 'Aguardando sua aprovação', queued: 'Aprovada, na fila', sending: 'Enviando', sent: 'Enviada', failed: 'Falhou', canceled: 'Cancelada', draft: 'Rascunho' };

export default async function Ads() {
  const { business, isOwner } = await requireBusiness();
  const [st, list] = await Promise.all([adsStatus(business.id), adsCampaigns(business.id)]);
  const pct = Math.min(100, Math.round((st.base / st.minAudience) * 100));
  return (
    <div className="stack">
      <h1>Cashbacksmart Ads</h1>
      <p className="muted">Divulgue ofertas para os clientes que já compraram na sua loja. Você paga só por mensagem enviada, com saldo pré-pago, programa a campanha, ela passa por revisão e você aprova antes de sair.</p>

      <div className="grid-2">
        <div className="card tight stat">
          <div className="v">{st.base.toLocaleString('pt-BR')} / {st.minAudience.toLocaleString('pt-BR')}</div>
          <div className="l">clientes na sua base (precisa de {st.minAudience} para liberar o Ads){!st.eligible ? ` · ${pct}%` : ' · liberado'}</div>
        </div>
        <div className="card tight stat">
          <div className="v">{brl(st.balanceCents)}</div>
          <div className="l">saldo pré-pago · {brl(st.pricePerMessageCents)} por mensagem enviada</div>
        </div>
      </div>

      {!st.eligible && (
        <section className="card">
          <h2>Ainda faltam {(st.minAudience - st.base).toLocaleString('pt-BR')} clientes</h2>
          <p className="muted">Peça o cadastro no caixa e use o QR da sua loja. Ao chegar em {st.minAudience} clientes na base, o Ads libera sozinho.</p>
        </section>
      )}

      {isOwner && st.eligible && (
        <>
          <section className="card">
            <h2>Nova campanha</h2>
            {st.firstFree && <p className="notice ok">Sua primeira divulgação para toda a base é grátis.</p>}
            <ActionForm action={adsCreateAction} resetOnOk>
              <div className="field">
                <label htmlFor="a-subject">Assunto</label>
                <input id="a-subject" name="subject" maxLength={120} placeholder="ex.: Sexta tem 15% de volta no açaí" required />
              </div>
              <div className="field">
                <label htmlFor="a-body">Mensagem</label>
                <textarea id="a-body" name="body" maxLength={4000} required placeholder="Conte a oferta, o prazo e onde fica a loja." />
              </div>
              <div className="field">
                <label htmlFor="a-when">Enviar em (opcional, horário de Brasília)</label>
                <input id="a-when" name="scheduledAt" type="datetime-local" />
                <small className="muted">Em branco = envia assim que você aprovar.</small>
              </div>
              <Submit pendingText="Revisando…">Programar e enviar para revisão</Submit>
            </ActionForm>
          </section>

          <section className="card">
            <h2>Recarregar saldo</h2>
            <ActionForm action={adsTopupAction}>
              <div className="field">
                <label htmlFor="a-amount">Valor (mínimo {brl(config.adsMinTopupCents)})</label>
                <input id="a-amount" name="amount" inputMode="decimal" placeholder="100,00" required />
              </div>
              <Submit className="btn coin sm">Gerar cobrança (Pix, boleto ou cartão)</Submit>
            </ActionForm>
          </section>
        </>
      )}

      <section className="card">
        <h2>Suas campanhas</h2>
        {list.length ? (
          <div className="stack">
            {list.map((c: any) => (
              <div key={c.id} className="card tight">
                <strong>{c.subject}</strong>
                <div className="muted">
                  {dateTimeBR(c.created_at)} · {Number(c.recipients).toLocaleString('pt-BR')} clientes · {c.free_first ? 'grátis' : brl(c.cost_cents)} · {ST[c.status]}
                  {c.scheduled_at ? ` · agendada para ${dateTimeBR(c.scheduled_at)}` : ''}
                </div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{c.body}</p>
                {isOwner && c.status === 'review' && (
                  <div className="row">
                    <ActionForm action={adsApproveAction}>
                      <input type="hidden" name="campaignId" value={c.id} />
                      <Submit pendingText="Aprovando…">Aprovar envio</Submit>
                    </ActionForm>
                    <ActionForm action={adsCancelAction}>
                      <input type="hidden" name="campaignId" value={c.id} />
                      <Submit className="btn ghost sm">Cancelar</Submit>
                    </ActionForm>
                  </div>
                )}
                {isOwner && c.status === 'queued' && (
                  <ActionForm action={adsCancelAction}>
                    <input type="hidden" name="campaignId" value={c.id} />
                    <Submit className="btn ghost sm">Cancelar envio</Submit>
                  </ActionForm>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Nenhuma campanha ainda.</p>
        )}
      </section>
    </div>
  );
}
