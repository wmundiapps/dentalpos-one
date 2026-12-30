# Antirrobô no cadastro (item 13 do playbook do ClubeFaz)

Motivo (ClubeFaz, 21/12/2026): um robô criou 22 contas do mesmo IP, com e-mail descartável e e-mails falsos da própria empresa, tentou assinaturas e gerou cliente e cobranças no Asaas.

## O que existe no DentalPos
`backend/src/lib/signupGuard.ts`, chamado em `POST /billing/signup` (cadastro `/cadastro`, teste de 30 dias):
- **E-mail recusado:** descartável (lista de ~150 domínios) e domínios do próprio sistema (`dentalpos.com.br`, `dentalpos.com`, `wmundi.com`, `wmundi.com.br`). Para liberar um endereço de teste: `SIGNUP_ALLOW_DOMAINS=wmundi.com`.
- **Domínio que recebe e-mail:** precisa ter registro MX (ou A).
- **Campo-isca:** `website`, escondido na tela; preenchido = robô.
- **Bilhete do formulário:** `GET /billing/form-token` (assinado com `JWT_SECRET`); o cadastro só vale de 3 s a 2 h depois de a tela abrir. A tela pede outro bilhete após qualquer erro.
- **Limite por IP:** 3 cadastros em 24 h, contados na auditoria (`AuditLog`, ação `trial.signup`, com o IP). Soma-se ao limite de 10 tentativas em 10 min que já existia.
- **Nada vai ao Asaas antes de a pessoa entrar no sistema:** o cadastro não aceita mais cartão (o campo do cartão já não existia na tela). O cartão é cadastrado logada, em Configurações > Minha assinatura. Para reabrir o cartão no cadastro: `SIGNUP_ALLOW_CARD=1`.

## Limpeza (conta falsa)
- `blockFraudClinic` (`services/signupCleanupService.ts`): desativa a clínica e os usuários e marca a assinatura como `BLOQUEADA`. Recusa quem já pagou mensalidade.
- `runBlockedCleanup`, na rotina horária `/api/cron/reminders`: cancela a assinatura no Asaas, remove as cobranças não pagas (PENDING/OVERDUE) e apaga o cliente. A clínica **não** é apagada do banco: a auditoria com o IP fica como prova.
- Script para um ataque como o de 21/12:
  ```
  cd backend
  npm run signup:block-bots -- --ip 203.0.113.9            # só lista
  npm run signup:block-bots -- --ip 203.0.113.9 --apply    # bloqueia
  ```
- Não há mudança de banco: nenhum SQL para rodar.

## Ainda não feito (decisão do Robson)
- Confirmação de e-mail antes de liberar o acesso (hoje a pessoa entra direto após o cadastro).
- CPF/CNPJ e endereço já são exigidos no cadastro do DentalPos.
