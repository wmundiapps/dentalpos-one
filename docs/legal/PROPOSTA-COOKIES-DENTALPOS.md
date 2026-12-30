# PROPOSTA — aviso de cookies e medição do Google Ads (DentalPos)

**Situação: proposta, não aprovada.** Texto legal só entra no ar com aprovação do Robson e revisão da Dra. Roberta.
O aviso só aparece (e o Google só carrega) se existir a variável pública `VITE_GADS_ID` na Vercel. Sem ela, nada muda.

## Texto do aviso (tela)
> **Cookies de anúncio.** Com o seu aceite, usamos cookies do Google Ads só para saber se o cadastro veio de um anúncio do DentalPos. Eles não guardam seu nome, e-mail ou CPF. Os cookies necessários para o sistema funcionar valem com qualquer escolha. Política de privacidade.
> [Aceitar] [Recusar]  (os dois botões têm o mesmo peso)

## Parágrafo sugerido para a Política de Privacidade (nova versão, hoje `2026-10-31`)
> **Cookies de medição de anúncios.** Se você aceitar no aviso de cookies, o site do DentalPos carrega a etiqueta do Google Ads, que grava cookies (como `_gcl_*`) e guarda o endereço de chegada do anúncio para medir se o cadastro veio de uma campanha. Não enviamos nome, e-mail, CPF nem dados de saúde ao Google. Você pode recusar, ou mudar de ideia depois, pelo link "Cookies" do rodapé; ao revogar, apagamos esses cookies. Cookies estritamente necessários (login e segurança) não dependem de consentimento.

## Para ligar (depois da aprovação)
1. Vercel (projeto do frontend): `VITE_GADS_ID` = `AW-…` e `VITE_GADS_LABEL_CADASTRO` = rótulo da conversão "cadastro com teste grátis".
2. Publicar o app (pedido do Robson, conforme regra de publicação).
3. A CSP (`frontend/vercel.json`) já libera `https://www.googletagmanager.com`.
