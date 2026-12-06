# Passo a passo: ligar o WhatsApp da loja

**Para que serve:** quando o cliente envia o comprovante pelo WhatsApp da loja, ele **aparece sozinho no tablet**, ligado ao pedido certo. Depois do pagamento confirmado, o sistema **devolve a senha no WhatsApp do cliente**.

## Por que o WhatsApp é o "endereço" do QR Code

A Central Carnes não precisa de site nem de domínio no cartaz. O QR Code da entrada abre o **WhatsApp da loja** com a mensagem *"Quero fazer meu pedido"* já escrita:

1. O cliente aponta a câmera e toca em **Enviar**.
2. O sistema **responde na hora** com o link da tela de pedido. O QR de um item (ex.: frango assado) responde com o link direto daquele item.
3. O cliente toca no link, paga e recebe a senha, tudo no próprio celular.

**Para essa resposta automática funcionar, a ligação abaixo é necessária.** Sem ela, o QR abre a conversa, mas ninguém responde sozinho.

> **Importante:** tokens e chaves são digitados **só nas telas da Meta e do servidor**. Nunca por chat ou e-mail.

## Escolha como usar o número

Hoje a loja usa o **+55 44 99757-9061** no aplicativo **WhatsApp Business**. Os QR Codes impressos apontam para o número cadastrado no sistema (em **Admin → Pagamento e WhatsApp**). Se escolher um número novo (opção A), troque o número lá e gere os cartazes de novo. Há três caminhos:

| Opção | Como é | Recomendação |
|---|---|---|
| **A. Número novo só para pedidos** | Um chip novo, só para o sistema. O número antigo continua como está. | ✅ **Mais simples e sem risco.** Comece por aqui. |
| **B. Coexistência** | O mesmo número no app Business **e** no sistema ao mesmo tempo, usando a opção "conectar o app WhatsApp Business" no cadastro da Meta. | Boa, se estiver disponível para a conta. Há regras da Meta, então confira na hora do cadastro. |
| **C. Migrar o número** | O número passa para o sistema e **deixa de funcionar no aplicativo**. | ⚠️ Só se a loja aceitar perder o app naquele número. |

## Passos (para qualquer opção)

1. **Meta Business**: acesse **business.facebook.com** e crie (ou use) a conta da empresa. Peça a **verificação da empresa** com o CNPJ **56.993.342/0001-04**.
2. **Criar o aplicativo**: em **developers.facebook.com**, crie um app do tipo **Business** e adicione o produto **WhatsApp**.
3. **Adicionar o número**: em **WhatsApp → Configuração da API → Adicionar número**, siga o assistente (opção A, B ou C). Anote o **ID do número de telefone** (*Phone number ID*).
4. **Token permanente**: em **Configurações do negócio → Usuários → Usuários do sistema**, crie um usuário do sistema, atribua o app e gere um token com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`. Cole o token **direto** no servidor como `WHATSAPP_TOKEN`.
5. **Segredo do app**: em **Configurações do app → Básico**, copie o **Segredo do app** para `WHATSAPP_APP_SECRET`. É ele que garante que as mensagens vêm mesmo da Meta.
6. **Webhook**: em **WhatsApp → Configuração → Webhook**, informe:

   | Campo | Valor |
   |---|---|
   | URL de retorno | `https://ENDERECO-DO-SISTEMA/api/webhooks/whatsapp` (veja a nota abaixo sobre o endereço) |
   | Token de verificação | um texto que você inventa (o mesmo vai em `WHATSAPP_VERIFY_TOKEN`) |
   | Campo assinado | **messages** |

7. **Modelo de mensagem (a senha)**: o WhatsApp só deixa responder com texto livre até 24 horas depois de o cliente escrever. Para clientes que pagam sem mandar mensagem, como no Pix automático do Asaas, crie um **modelo** em **Gerenciador do WhatsApp → Modelos de mensagem**:
   - Nome: `senha_pedido` · Categoria: **Utilidade** · Idioma: **Português (Brasil)**
   - Texto: `Olá {{1}}, seu pagamento foi confirmado! Sua senha é {{2}}. Retire seu pedido no balcão.`
   - Depois de aprovado, defina `WHATSAPP_TEMPLATE_SENHA=senha_pedido` no servidor.
8. Defina também `WHATSAPP_PHONE_NUMBER_ID` e, em **Admin → Loja**, confira o número da loja.
9. Defina `PUBLIC_URL` no servidor com o endereço do sistema (é o link que o robô envia ao cliente).
10. **Teste**: aponte a câmera para o QR do cartaz, envie a mensagem e confira se o link chega. Depois faça um pedido, pague e mande uma foto qualquer para o número da loja, com o código do pedido na legenda. Ela deve aparecer no tablet em poucos segundos.

## Como o sistema liga o comprovante ao pedido

1. Pelo **código do pedido** na mensagem (por exemplo `#4821`). O botão "Enviar comprovante pelo WhatsApp" do aplicativo já escreve esse código.
2. Se não houver código, pelo **número do WhatsApp** do cliente.
3. Se não achar, a mensagem vai para **"Mensagens do WhatsApp sem pedido"** no tablet, e o atendente liga ao pedido certo.

## Custos

A Meta cobra pelas conversas conforme a **tabela vigente**. Respostas dentro de 24 horas depois de o cliente escrever costumam ter condição diferente das mensagens iniciadas pela empresa. Confira a tabela atual no painel da Meta.

## Nota: o sistema ainda precisa de um endereço, mas o cliente nunca o digita

O sistema fica hospedado em algum endereço, e o cliente só o vê quando o robô o envia no WhatsApp. **Pode ser o endereço gratuito que a própria hospedagem fornece**, sem comprar domínio. A Meta só exige um endereço `https://` para o webhook.
