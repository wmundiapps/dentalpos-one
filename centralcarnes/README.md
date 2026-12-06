# Central Carnes — Pague pelo celular, retire pela senha

Demonstrativo WMundi para acabar com a fila no caixa. O cliente lê um QR Code, paga no celular e retira pela senha. O atendente acompanha tudo num tablet.

**Pasta do produto no monorepo:** `centralcarnes/` (irmã de `espacos/` e `revah/`). Tem servidor Node sem framework, só a dependência `qrcode`, e telas em JavaScript puro, sem etapa de build.

## O que tem

| Tela | Endereço | Quem usa |
|---|---|---|
| Cliente (celular) | `/` e `/?p=ID-DO-PRODUTO` (QR por item) | Cliente: cadastro único (nome, CPF, WhatsApp), cardápio, carrinho, pagamento, senha |
| Tablet | `/tablet` | Atendente (PIN): fila ao vivo, pesagem, comprovantes, confirmação |
| Painel de senhas | `/painel` | TV da loja (só primeiro nome e senha) |
| Administração | `/admin` | Gerente (PIN): produtos, preços, horários, chave Pix, QR Codes, resumo do dia |
| Cartaz para imprimir | `/cartaz` e `/cartaz?p=ID` (`&modo=site` abre o site direto) | Imprimir em A4. O QR abre o WhatsApp da loja |

**Fluxo:** pedido → (se tiver carne por peso: o atendente pesa e o valor sai) → pagamento Pix ou cartão → **só com o pagamento confirmado** nasce a **senha** (`P001` na loja, `O001` online) → "pronto" avisa o cliente no WhatsApp e na TV → entregue.

**Pedido na loja ou online:** online escolhe horário de retirada de 15 em 15 minutos, até o último horário (padrão 13:00), com tempo de preparo. Se a loja já fechou, oferece o dia seguinte.

## Rodar

```bash
cd centralcarnes
npm install
npm start              # http://localhost:3000, modo DEMONSTRAÇÃO
npm test               # 14 testes
npm run qr -- whatsapp                    # QR abre o WhatsApp da loja (recomendado: não precisa de domínio)
npm run qr -- https://ENDERECO-FINAL      # alternativa: QR abre o site direto
```

Na primeira execução o servidor gera PINs aleatórios e **os mostra no console** (e guarda em `data/secrets.json`, que não vai para o Git). Para definir os seus, use `STAFF_PIN` e `ADMIN_PIN`.

## Modos de pagamento (`PAYMENT_MODE`)

| Modo | Como confirma | Use para |
|---|---|---|
| `demo` (padrão) | Botão "Simular pagamento" na tela do cliente | Mostrar o sistema. **Nunca em produção.** |
| `chave` | Pix com a chave da loja (BR Code com valor e identificador do pedido). O vendedor confere no extrato e toca **Caiu na conta**. | Começar já, sem integração |
| `asaas` | Cobrança Pix/cartão no Asaas. O webhook confirma sozinho, e o pedido vira **PAGO** na hora no tablet. | Produção. Veja `docs/INSTRUCOES-ASAAS.md` |

> Em `demo` e `chave` o QR Pix gerado usa a **chave real** do estabelecimento (cadastrada em `/admin`). Quem pagar de verdade paga de verdade.

## Variáveis de ambiente

Todas só no servidor. **Nunca** coloque chaves no código nem no chat.

| Variável | Para quê |
|---|---|
| `PORT` | Porta (padrão 3000) |
| `PUBLIC_URL` | Endereço público com `https://`. Usado nos QR Codes e no cookie seguro |
| `TRUST_PROXY=1` | Atrás de proxy (Railway, Vercel etc.): lê o IP real |
| `DATA_DIR` | Pasta de dados (precisa ser **disco persistente**) |
| `STAFF_PIN`, `ADMIN_PIN`, `SESSION_SECRET` | Acesso do atendente/gerente e assinatura da sessão |
| `PAYMENT_MODE` | `demo`, `chave` ou `asaas` |
| `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, `ASAAS_SANDBOX=1` | Asaas |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_TEMPLATE_SENHA` | WhatsApp Cloud API (Meta) |

## Defesas (Pix agendado e fraude)

1. **A senha nunca sai por comprovante.** Foto ou PDF só move o pedido para "a conferir". A senha nasce quando o **banco** confirma (webhook ou consulta ao Asaas) ou quando o vendedor confirma digitando o **valor visto no extrato**, tendo marcado que não é agendado (modo `chave`).
2. **Pix agendado:**
   - O aplicativo avisa em destaque, antes de pagar, que Pix agendado não vale.
   - O Pix gerado tem **uso único, valor e identificador do pedido**, e vale por `payWindowMinutes` (padrão 10).
   - No modo `asaas`, o agendado só dispara o webhook na data marcada, então **não libera nada hoje**.
   - Se o comprovante diz "agendado/programado/futuro", o pedido recebe o alerta **POSSÍVEL PIX AGENDADO** e o cliente recebe aviso por WhatsApp.
   - Se o cliente enviou comprovante e o banco não confirmou em 90 s, o aplicativo explica o que fazer e oferece um novo Pix.
3. **Comprovante repetido** (mesmo arquivo em outro pedido) é sinalizado. **Valor recebido diferente** do pedido não confirma. **Pagamento duplicado ou depois do cancelamento** gera alerta para devolver.
4. **Pendências nunca somem:** pedido sem comprovante expira, mas **com comprovante fica na tela** até alguém resolver. Pagamento que chega depois do prazo ainda é aceito e marcado "pagou depois do prazo".
5. **Valor calculado no servidor**, nunca pelo celular. O cliente só paga o valor final que vê depois da pesagem.
6. Webhooks: **Asaas** por token (comparação em tempo constante), **WhatsApp** por assinatura HMAC (`X-Hub-Signature-256`). Sem o segredo configurado, tudo é recusado.
7. Segurança geral:
   - Cookies HttpOnly/SameSite, limite de tentativas, CSP sem scripts inline, anexos só JPG/PNG/WebP/PDF até 8 MB.
   - O cartão **nunca** passa pelo sistema, pois é digitado na página do Asaas.
   - CPF mascarado no tablet e a TV mostra só o primeiro nome.

## Dados pessoais (LGPD)

O sistema guarda nome, CPF e WhatsApp (com aceite no cadastro) para identificar pedidos. O texto do aceite em `web/js/cliente.js` e a retenção dos dados são **rascunho**: **precisam de aprovação do Robson e revisão da Dra. Roberta** antes do uso real (regra do repositório para texto legal). Uma política de privacidade própria da loja também precisa ser publicada.

## Limites desta versão (o que não está incluído)

- **Apple Pay / Google Pay:** não existem no Asaas. É preciso Stripe/Mercado Pago/Pagar.me. O ponto de encaixe é `server/payments.mjs`.
- **Armazenamento em arquivo JSON** (`data/db.json`): serve para **uma loja e uma instância**, com disco persistente. Para várias lojas, migrar para Postgres/Supabase com tabelas novas (RLS ligado, sem acesso `anon`/`authenticated`, em `backend/prisma/manual-migrations/`). Isso mexe em banco, então vira PR para o Robson decidir.
- **Detecção de "agendado" no comprovante** é por texto (legenda/mensagem). Ler a imagem exigiria OCR. A proteção real é a confirmação pelo banco.
- **Nota fiscal** não é emitida por este sistema.
- Preços e produtos do cardápio são **exemplos**, para a loja ajustar em `/admin`.

## Publicação

Este produto **não foi publicado**. Pela regra do repositório, só se publica quando o Robson pedir, na conversa. Precisa de hospedagem com **disco persistente** (por exemplo Railway com volume) e HTTPS. O `Dockerfile` está pronto. Os QR definitivos (`npm run qr -- whatsapp`) **não dependem do endereço do sistema**: abrem o WhatsApp da loja, e o robô responde com o link (`PUBLIC_URL`). Por isso já podem ser impressos, desde que o WhatsApp esteja ligado (`docs/INSTRUCOES-WHATSAPP.md`).

## Arquivos

```
server/   index.mjs (rotas) · domain.mjs (regras) · payments.mjs (Pix/Asaas) · whatsapp.mjs · pix.mjs · auth.mjs · store.mjs
web/      index.html (cliente) · tablet.html · admin.html · painel.html · js/ · app.css · assets/logo.png
tools/    gerar-qr.mjs
test/     pix.test.mjs · fluxo.test.mjs
docs/     PROPOSTA-CENTRAL-CARNES.md · INSTRUCOES-ASAAS.md · INSTRUCOES-WHATSAPP.md · GUIA-RAPIDO-ATENDENTE.md
entregaveis/  documentos/*.pdf (para enviar) · qr/ (QR e cartazes A4 do WhatsApp)
```
