# Deploy — Backend (Railway)

Backend NestJS + Prisma 7 (Postgres no **Neon**) + Redis (no **Railway**).
Deploy automático por push na branch `main` (repo `JouberthAndrade/pokeweb_backend`).

## 1. Neon (Postgres)

1. No projeto Neon, copie duas connection strings do banco `pokeweb`:
   - **Pooled** (host com `-pooler`) → será a `DATABASE_URL` (usada pela app em runtime via adapter `pg`).
   - **Direct** (host sem `-pooler`) → será a `DIRECT_URL` (usada por `prisma migrate deploy`).
2. Garanta `?sslmode=require` no fim de ambas.

## 2. Railway — serviço do backend

1. **New Project → Deploy from GitHub repo** → selecione `pokeweb_backend`.
   - Como o repo é só do backend, a raiz já é a correta (não precisa de "root directory").
   - O build usa `railway.json`: build `npm run build`; pré-deploy `npx prisma migrate deploy`; start `node dist/main`.
2. **Add → Database → Redis** no mesmo projeto. Isso cria a variável de referência do Redis.

## 3. Variáveis de ambiente (Railway → service → Variables)

| Variável | Valor |
|----------|-------|
| `DATABASE_URL` | connection string **pooled** do Neon |
| `DIRECT_URL` | connection string **direct** do Neon |
| `REDIS_URL` | `${{ Redis.REDIS_URL }}` (referência ao serviço Redis do projeto) |
| `SEED_TTL_SECONDS` | `300` |
| `FRONTEND_URL` | URL do frontend no Vercel (ex.: `https://pokeweb.vercel.app`) — aceita lista separada por vírgula |
| `NODE_ENV` | `production` |

> `PORT` é injetada automaticamente pela Railway — `main.ts` já lê `process.env.PORT`.

## 4. Primeiro deploy

- Ao subir, o pré-deploy roda `prisma migrate deploy` (aplica `prisma/migrations` no Neon) e o serviço sobe em `https://<api>.up.railway.app`.
- Confira os logs: deve aparecer o Nest inicializando sem erros de conexão.

## 5. (Opcional) Aquecer cache de moves

Uma vez, para pré-popular `PokemonBattleMoves` a partir da PokéAPI:

```bash
# Railway → service → Settings → "Run command" (one-off) ou via CLI:
npm run warm:moves
```

O app também gera os moves sob demanda, então este passo é opcional.

## Notas

- **CORS**: liberado apenas para as origens em `FRONTEND_URL`. Atualize ao trocar o domínio do Vercel.
- **Prisma 7**: as URLs de migration ficam em `prisma.config.ts` (`DIRECT_URL ?? DATABASE_URL`), não no `schema.prisma`.
