# Passo a passo: receber com o Asaas

O **Asaas** é uma conta digital para empresas. Com ele, cada venda gera um **Pix só daquele pedido** (valor e identificação corretos) e o sistema recebe **o aviso do banco na hora**. É o que faz o pedido aparecer como **PAGO** no tablet sem ninguém conferir o extrato. Também permite **cartão** sem maquininha.

> **Importante:** chaves e senhas são digitadas **só nas telas do Asaas e do servidor**. Nunca mande por WhatsApp, e-mail ou chat.

Quem faz: o **dono da empresa** (sócio), com o celular e os documentos à mão. Leva cerca de 20 minutos. A aprovação do Asaas pode levar algumas horas ou dias.

## 1. Criar a conta (empresa)

1. Acesse **asaas.com** e escolha **Criar conta** como **Pessoa Jurídica**.
2. Use os dados da empresa: **EMPORIO CENTRAL CONVENIENCIA LTDA**, CNPJ **56.993.342/0001-04**.
3. Envie o que o Asaas pedir para verificar a conta. Normalmente são o documento do sócio com foto, uma selfie e os dados da empresa. As exigências podem mudar, então siga o que aparecer na tela.
4. Cadastre a **conta bancária para saque**: Itaú Unibanco, em nome da mesma empresa. O dinheiro das vendas fica na conta Asaas e vai para o Itaú quando vocês quiserem transferir.

## 2. Ligar o Pix

1. Dentro do Asaas, abra **Pix** e **crie uma chave Pix** (a chave aleatória é a mais simples).
2. Aguarde a mensagem de que o Pix está ativo. Sem isso o QR Code por pedido não funciona.

## 3. Ligar o cartão (opcional)

No menu de cobranças, ative **Cartão de crédito**. O cliente digita o cartão **na página segura do Asaas**. O cartão nunca passa pelo nosso sistema. Os prazos para o dinheiro cair seguem as regras do Asaas.

## 4. Fazer o teste sem gastar dinheiro (Sandbox)

O Asaas tem um ambiente de testes (**sandbox**), com conta e chave próprias. Faça primeiro o teste lá:

1. Crie a conta de testes no endereço de sandbox indicado na documentação do Asaas.
2. Gere a chave de teste (passo 5).
3. Faça um pedido de ponta a ponta e confirme que ele aparece como **PAGO** sozinho.

Só depois repita com a conta real.

## 5. Gerar a chave de API (a "senha" do sistema)

1. No Asaas, abra o menu da sua conta e entre em **Integrações**, depois em **Chave de API**.
2. Clique em **Gerar nova chave**. Ela é mostrada **uma vez**.
3. Copie e cole **direto** no campo `ASAAS_API_KEY` do servidor (veja `README.md`). Não guarde em papel nem em conversa.

## 6. Avisar o sistema quando o Pix cair (webhook)

Em **Integrações**, depois **Webhooks**, crie um novo webhook:

| Campo | Valor |
|---|---|
| URL | `https://ENDERECO-DO-SISTEMA/api/webhooks/asaas` |
| Token de autenticação | invente um texto longo e aleatório (o mesmo vai no servidor como `ASAAS_WEBHOOK_TOKEN`) |
| Eventos de cobrança | `PAYMENT_RECEIVED` e `PAYMENT_CONFIRMED` |
| Fila de envio | ligada |

## 7. Ligar o modo automático

No servidor, defina `PAYMENT_MODE=asaas`, `ASAAS_API_KEY=...` e `ASAAS_WEBHOOK_TOKEN=...`. Em **Admin → Pagamento e WhatsApp** deve aparecer **"Asaas ligado"**.

## 8. Teste final (R$ 5,00)

1. Faça um pedido de teste de baixo valor e pague com Pix **na hora**.
2. O tablet deve mostrar **✅ CONFIRMADO PELO BANCO** e liberar a senha em segundos.
3. Faça outro teste **agendando** o Pix para amanhã: o sistema **não** deve liberar, e o cliente deve ver o aviso de Pix agendado.

## Custos

O Asaas cobra taxas por Pix recebido e por cartão, conforme a **tabela vigente no site deles**. Confira antes de começar e escolha o plano que fizer sentido para o volume da loja.

## Apple Pay e Google Pay

O Asaas **não** oferece Apple Pay/Google Pay. Para ter essas carteiras seria preciso outro processador, como Stripe ou Mercado Pago. O sistema foi organizado para receber outro meio de pagamento (`server/payments.mjs`), mas essa integração **não está incluída** nesta versão. Pix e cartão cobrem a grande maioria dos clientes.
