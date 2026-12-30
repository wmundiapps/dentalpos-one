# Antirrobô e itens do playbook do ClubeFaz aplicados no DentalPos

Fonte: `wmundiapps/ifaco`, `docs/PLAYBOOK-reaproveitar.md`.

## Item 13 — antirrobô no cadastro (feito)
Arquivo: `backend/src/lib/signupGuard.ts`. Protege `POST /api/demo/register` (cadastro da demonstração), `POST /api/auth/register`
(já nasce desligado por `ALLOW_PUBLIC_REGISTRATION`) e `POST /api/landing/lead` e `/landing/lead-event` (formulário da landing, que manda e-mail).

- E-mail descartável (lista de ~150 domínios) e domínios do próprio sistema (dentalpos, completodonto, wmundi, revah, spacehour) são recusados.
- O domínio do e-mail precisa ter registro MX (ou A).
- Campo-isca `website`: escondido na tela de demonstração (`DemoLanding.tsx`); preenchido = robô.
- Bilhete assinado do formulário: `GET /api/demo/config` (e `GET /api/demo/form-token`) entrega; vale de 3 s a 2 h. Segredo: `FORM_TOKEN_SECRET` (se faltar, usa `JWT_SECRET`).
- Máximo de 3 demonstrações por IP em 24 h (contadas na auditoria: ações `DEMO_REGISTER` e `USER_REGISTER`). Landing: 5 envios por IP por hora (memória do servidor).
- Pagamento: o cliente no Asaas só nasce quando a clínica contrata (`platformBillingService.ensureCustomer`), nunca no cadastro da demonstração.

Ainda não feito do item 13: limpeza de contas bloqueadas no meio de pagamento (`cleanup.ts`) — no DentalPos o cliente Asaas só existe para quem contratou; avaliar quando houver conta bloqueada com cobrança aberta. CPF/CNPJ e endereço no cadastro exigem texto na política de privacidade (decisão do Robson).

## Outros itens trazidos
- Item 6 (filtro de texto): `backend/src/lib/contentFilter.ts`, ligado ao agendamento público (nome, cidade, procedimento).
- Item 9 (cookies + Google Ads com consentimento): `frontend/src/lib/ads.ts` e `components/CookieBanner.tsx`. Desligado até existir `VITE_GADS_ID`; link da política em `VITE_PRIVACY_URL`; rótulo da conversão em `VITE_GADS_LABEL_DEMO`. Para ligar, é preciso: texto na política de privacidade e liberar `https://www.googletagmanager.com` em `script-src` no `frontend/vercel.json` (mexe em segurança: decisão do Robson).
- Item 10 (SMS): `backend/src/services/smsService.ts` (Comtele, Zenvia ou Twilio; `COMTELE_API_KEY`). Pronto para uso, ainda sem chamada no sistema.

## Não aplicados (e por quê)
- Item 8 (aviso com botão "ir resolver"): o DentalPos não tem um cliente de API central para o servidor devolver `action`; exige refatorar os serviços da tela.
- Item 11 (agenda): o DentalPos já tem agenda própria, mais completa.
- Item 12 (cursos): módulo grande, precisa de texto legal e decisão de negócio (retenção/repasse).
