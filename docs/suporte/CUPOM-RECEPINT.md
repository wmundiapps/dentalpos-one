# Cupom RECEPINT (alunos do curso Recepção Inteligente)

**Código:** `RECEPINT` (maiúsculas ou minúsculas, com ou sem hífen: `recepInt` vale).
**Quem pode:** só NOVOS cadastros de alunos do curso. Quem já tem conta não consegue aplicar.

## O que o aluno recebe
1. **30 dias grátis**, sem cartão e sem cobrança.
2. Depois, **50% de desconto por 12 meses** no plano escolhido (Basic, Intermedium ou Plenum); em seguida, valor cheio.
3. **Agenda e Mercado gratuitos por 12 meses** (o Mercado é gratuito para todos; a agenda e os pacientes continuam editáveis no modo Grátis).

## Onde o aluno digita o cupom
- `https://app.completodonto.com.br/cadastro` — campo "Código promocional".
- Portão da landing — campo "Cupom (opcional)".

## Como conferir na conta do aluno
- Flag `SIGNUP_COUPON` da clínica (tabela `TenantFeatureFlag`): guarda código, data, dias de teste, meses de desconto e a data em que os 12 meses grátis terminam.
- Na assinatura (`PlatformSubscription`): `promoCycles = 12` e `promoPrice` = metade do plano.

## Orientação ao suporte
- Aluno não achou o campo: mandar o link `/cadastro` e pedir para digitar `RECEPINT` em "Código promocional".
- Mensagem "Código inválido": conferir se digitou `RECEPINT` (sem espaços extras).
- Aluno já cadastrou sem o cupom: não dá para aplicar depois; levar ao Robson para decidir caso a caso.
- O desconto só aparece de verdade na cobrança, que começa depois dos 30 dias e só se o aluno cadastrar o cartão.
- Nunca pedir senha nem dados de cartão pelo chat; o aluno digita direto na tela.
