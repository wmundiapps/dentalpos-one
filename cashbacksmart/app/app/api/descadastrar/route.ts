import { NextRequest, NextResponse } from 'next/server';
import { verifyUnsubscribeToken } from '@/lib/services/campaigns';
import { setEmailOptin } from '@/lib/services/accounts';
import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';

const shell = (inner: string) =>
  new NextResponse(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cashbacksmart</title>
<body style="font-family:Arial,sans-serif;background:#F6F8FE;color:#1B2A6B;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px">
<div style="background:#fff;border-radius:16px;padding:28px;max-width:460px;text-align:center;line-height:1.5">${inner}</div></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );

const btn = (bg: string, color: string) => `display:block;width:100%;box-sizing:border-box;margin:10px 0 0;padding:14px;border-radius:999px;border:0;background:${bg};color:${color};font-size:16px;font-weight:bold;text-decoration:none;cursor:pointer`;

function appeal(token: string, name: string, role: string) {
  const first = name.split(' ')[0] || 'amigo';
  const texto =
    role === 'consumer'
      ? `<p style="font-size:20px;margin:0 0 8px"><strong>${first}, antes de ir embora...</strong></p>
         <p>Cada oferta que chega aqui é dinheiro que volta para o seu bolso: cashback de lojas do seu bairro que <strong>só quem está na lista fica sabendo</strong>. Quando você sai, as promoções, os dias de cashback em dobro e os avisos do seu saldo passam sem você ver.</p>
         <p>Pode ser que a gente esteja mandando demais. Então fica com a gente: continuamos, <strong>sem encher</strong>, só o que vale a pena.</p>`
      : `<p style="font-size:20px;margin:0 0 8px"><strong>${first}, a sua loja está crescendo com a gente.</strong></p>
         <p>São clientes que voltam, vendas que não vão para o concorrente e avisos que mantêm a sua loja na cabeça de quem já comprou. Sem essas mensagens você perde o que estava ganhando.</p>
         <p>Se o problema é o volume, fique: a gente reduz, mas não deixa a sua loja sem acompanhar os clientes.</p>`;
  return shell(`${texto}
    <a href="/app" style="${btn('#12A150', '#fff')}">Quero continuar recebendo</a>
    <form method="post" action="/api/descadastrar?t=${encodeURIComponent(token)}" style="margin:0">
      <button style="${btn('transparent', '#6B7280')};font-weight:normal;font-size:14px;text-decoration:underline">Mesmo assim, descadastrar</button>
    </form>`);
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('t') || '';
  const id = verifyUnsubscribeToken(token);
  if (!id) return shell('<p>Link inválido ou expirado.</p>');
  const u = await one<{ name: string; role: string }>('select name, role from users where id=$1', [id]);
  return appeal(token, u?.name || '', u?.role || 'consumer');
}

// Descadastro com um clique (exigência dos provedores de e-mail) e confirmação da página acima
export async function POST(req: NextRequest) {
  const id = verifyUnsubscribeToken(req.nextUrl.searchParams.get('t') || '');
  if (!id) return shell('<p>Link inválido ou expirado.</p>');
  await setEmailOptin(id, false);
  return shell(`<p style="font-size:20px"><strong>Tudo bem, a gente entendeu.</strong></p>
    <p>Você não vai mais receber ofertas por e-mail. As ofertas e o seu saldo continuam no app, e a porta fica aberta: se sentir falta, é só voltar a ativar em <em>Conta</em>.</p>
    <a href="/app" style="${btn('#12A150', '#fff')}">Abrir o Cashbacksmart</a>`);
}
