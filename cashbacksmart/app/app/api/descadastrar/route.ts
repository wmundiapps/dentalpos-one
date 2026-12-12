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
      ? `<img src="/mascote.png" alt="" width="120" height="120" style="border-radius:24px">
         <p style="font-size:20px;margin:0 0 8px"><strong>${first}, antes de ir embora...</strong></p>
         <p>A gente se esforça tanto! Só manda o que vale a pena, e as ofertas das lojas do seu bairro <strong>só chegam para quem está na lista</strong>. Sem elas, o cashback em dobro passa e você nem fica sabendo. 😢</p>
         <p>O seu cashback está aqui, olhando pela janela, esperando você voltar. Vai mesmo deixar ele sozinho?</p>
         <p style="color:#6B7280;font-size:14px">Prometemos não encher. Palavra de Cashbacksmart. 🤞</p>`
      : `<img src="/mascote.png" alt="" width="120" height="120" style="border-radius:24px">
         <p style="font-size:20px;margin:0 0 8px"><strong>${first}, a sua loja e a gente somos um time!</strong></p>
         <p>Cada aviso ajuda o cliente a lembrar de você e voltar ao caixa. Sem eles, quem vai cuidar disso? A gente ficaria sentindo a sua falta. 😢</p>
         <p>Se o problema é o volume, é só falar: a gente fala menos, mas continua do seu lado.</p>`;
  return shell(`${texto}
    <a href="/app" style="${btn('#12A150', '#fff')}">Ai, fico! Continuar recebendo 💚</a>
    <form method="post" action="/api/descadastrar?t=${encodeURIComponent(token)}" style="margin:0">
      <button style="${btn('transparent', '#6B7280')};font-weight:normal;font-size:14px;text-decoration:underline">Mesmo assim, descadastrar (😭)</button>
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
  return shell(`<img src="/mascote.png" alt="" width="96" height="96" style="border-radius:20px;filter:grayscale(.6)">
    <p style="font-size:20px"><strong>Tudo bem... a gente entendeu. Snif.</strong></p>
    <p>Você não vai mais receber ofertas por e-mail. As ofertas e o seu saldo continuam no app, e a porta fica aberta: quando sentir saudade, é só ativar de novo em <em>Conta</em>. A gente vai estar aqui. 💚</p>
    <a href="/app" style="${btn('#12A150', '#fff')}">Abrir o Cashbacksmart</a>`);
}
