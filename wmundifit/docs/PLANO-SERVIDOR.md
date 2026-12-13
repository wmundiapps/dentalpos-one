# WMundi Fit — plano do servidor (login, senha, chat, fotos, loja)

Hoje tudo fica só no aparelho (demonstração). Este plano leva para o servidor de verdade.
**Decisões que são do Robson estão marcadas com ⚠.** Banco, cobrança, segredo e segurança viram PR para ele decidir.

## 1. O que precisa existir
| Parte | Hoje (demo) | Servidor |
|---|---|---|
| Login e senha | não tem | e-mail + senha, recuperar senha por e-mail, sessão com token |
| Perfis | só local | aluno, professor, outro profissional, administrador |
| Contratação | simulada | registro no banco + pagamento real |
| Chat | só neste aparelho | mensagens em tempo real entre aluno e profissional |
| Videochamada | Jitsi público | sala privada com link único (provedor pago) |
| Fotos antes/depois | só neste aparelho | arquivo privado no servidor, link que expira |
| Loja e anúncios | local | catálogo, pedidos e anúncios no banco |

## 2. Tecnologia sugerida (reaproveita o que o DentalPos já usa)
- **Banco e login:** Supabase (Postgres + Auth + Realtime + Storage), em um **projeto novo** "WMundi Fit" (⚠ não misturar com o DentalPos One).
- **API:** funções do Supabase (Edge Functions) ou backend Express no mesmo padrão do DentalPos.
- **Chat em tempo real:** Supabase Realtime (assina a tabela de mensagens).
- **Fotos:** Supabase Storage em balde **privado**; o app pede um link assinado que vale 60 segundos.
- **Pagamento:** Asaas (já usado no DentalPos): Pix, cartão e boleto; recorrente para planos mensais. ⚠ repasse ao profissional (split) e taxa da WMundi.
- **Vídeo:** Daily.co, Whereby ou Jitsi hospedado (⚠ custo por minuto).
- **Aplicativo:** EAS Build (iOS e Android) e publicação nas lojas (⚠ contas Apple/Google).

## 3. Tabelas (todas com RLS ligado; nada aberto para `anon`)
- `profiles` (id do login, nome, papel, foto, nascimento)
- `professionals` (profile_id, profissão, registro CREF/CRM/CRN/CREFITO/CRP, bio, verificado)
- `services` (professional_id, nome, preço, único/mensal, inclui vídeo, ativo)
- `subscriptions` (aluno, serviço, status, próxima cobrança, id no Asaas)
- `rooms` (aluno, profissional, subscription_id)
- `messages` (room_id, autor, texto, criado_em, lida)
- `photos` (aluno, profissional, caminho no Storage, data, tipo antes/depois)
- `photo_consents` (photo_id, texto aceito, versão, data, revogada_em)
- `products`, `orders`, `order_items`, `ads` (loja e publicidade)
- `audit_log` (quem viu qual foto e quando)

## 4. Regras de acesso (RLS)
- Aluno vê só o que é dele. Profissional vê só alunos que contrataram **ele** e com assinatura ativa.
- Mensagens: só quem está na sala lê e escreve.
- Foto privada: só o aluno e o profissional contratado, por link que expira. Cada abertura vai para `audit_log`.
- Foto de divulgação: só aparece se existir consentimento ativo e não revogado; menor de idade bloqueado.
- Loja e anúncios: leitura pública; escrita só de administrador/profissional dono.

## 5. Segurança e LGPD ⚠
- Foto de corpo e dado de saúde são **dados sensíveis**: precisam de consentimento específico, política de privacidade e prazo de guarda aprovados pelo Robson e revisados pela Dra. Roberta (o texto atual é rascunho).
- Senha só com hash (feito pelo Supabase Auth); nada de senha no app ou no chat.
- Bloqueio de print só funciona no aplicativo nativo; no navegador é apenas dissuasão.
- Backup diário e exclusão de conta (apaga fotos e mensagens a pedido).
- Menores de 18: autorização do responsável.

## 6. Etapas (uma de cada vez)
1. **Projeto novo no Supabase** + tabelas e RLS (SQL colado pelo Robson no editor; o ambiente só lê).
2. **Login e senha** no app (cadastro, entrar, esqueci a senha) e papéis.
3. **Perfis e serviços** dos profissionais no servidor (painel do César passa a gravar de verdade).
4. **Chat em tempo real** + aviso de nova mensagem.
5. **Fotos privadas** com link que expira e registro de acesso.
6. **Pagamento** (Asaas) para contratar serviços e planos; liberar chat/vídeo ao pagar.
7. **Videochamada** com sala privada.
8. **Loja:** pedidos de verdade, frete e pagamento.
9. **Aplicativo nas lojas** (Apple e Google) e testes em aparelho.

## 7. O que preciso do Robson
- ⚠ Criar o projeto "WMundi Fit" no Supabase (ou autorizar que eu proponha o SQL).
- ⚠ Escolher forma de pagamento e quanto a WMundi fica de cada contratação/venda.
- ⚠ Aprovar texto de consentimento de imagem e política de privacidade (com a Dra. Roberta).
- ⚠ Escolher o serviço de vídeo.
