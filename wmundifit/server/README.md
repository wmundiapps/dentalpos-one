# Servidor WMundi Fit (profissionais e avaliações)

Servidor Express independente, com armazenamento em arquivo JSON.

```bash
cd wmundifit/server
npm install
ADMIN_KEY=defina-uma-chave DATA_FILE=./data.json PORT=3333 npm start
```

- `POST /professionals` cadastra (status inicial `pendente`)
- `GET /professionals?city=&kind=&mode=` lista só aprovados, sem e-mail
- `POST /evaluations` aluno pede a primeira avaliação
- `POST /admin/professionals/:id/approve` com header `x-admin-key` (sem `ADMIN_KEY` responde 503)

No app, defina `EXPO_PUBLIC_API_URL` com o endereço do servidor.
