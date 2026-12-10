# AGENTS.md

## Repo layout
- `backend/` — NestJS (TypeScript) API + Prisma/PostgreSQL. All routes are prefixed with `/api` (`backend/src/main.ts`).
- `frontend/` — React + Vite + Tailwind SPA. API calls use hardcoded `/api/...` paths via `frontend/src/api/client.ts` (JWT stored as `pam_token` in localStorage).
- `docker-compose.yml` runs `db` (Postgres 16), `backend`, `frontend` (nginx). Nginx proxies `/api/` to the backend (`frontend/nginx.conf`).

## Commands (run from the package directory)
Backend (`backend/`):
- `npm install`
- `npx prisma generate` (required before build/start when client is missing)
- `npx prisma migrate deploy` (apply existing migrations) | `npm run prisma:migrate:dev` (create/apply in dev)
- `npm run prisma:seed` (creates initial admin if missing; idempotent). Other seeds: `npm run prisma:seed:sample`, `npm run prisma:seed:asesora`
- `npm run start:dev` (watch) | `npm run build` then `npm start` (`node dist/src/main.js`)

Frontend (`frontend/`):
- `npm install`
- `npm run dev` (Vite, port 5173; proxies `/api` -> `http://localhost:3000` per `frontend/vite.config.ts`)
- `npm run build` (`tsc -b && vite build`) | `npm run preview`

Full stack (Docker): `docker compose up --build` from repo root (frontend :5173, API :3000/api, db :5432).

## Environment / local-dev gotchas
- Copy `.env.example` to `.env` for Docker. For local (non-Docker) backend, create `backend/.env` with `DATABASE_URL` pointing at `localhost` (compose uses host `db`). Config is loaded by `@nestjs/config` from the backend process cwd.
- Backend Docker entrypoint runs `prisma migrate deploy && node dist/prisma/seed.js && node dist/src/main.js` (see `backend/Dockerfile`); seed depends on `ADMIN_*` env vars.
- No test/lint scripts are configured in either package; there are no automated tests in the repo.

## Domain / codebase notes
- Auth: JWT, roles `ADMIN` / `ASESORA` enforced by backend guards. Admin seed sets `mustChangePassword=true`; default seed creds come from `.env.example` (`admin` / `Admin123*`).
- Excel import (`backend/src/imports/imports.service.ts`): column mapping is alias-based and intentionally adjustable (`COLUMN_ALIASES`) because the real Excel layout is not fixed. Import upserts beneficiaries by document and upserts proxies by (beneficiary, document); it never deletes payments/history. Duplicates within a file and invalid rows are reported, not stored.
- Payment uniqueness is enforced at DB/service level by (`beneficiaryId`, `paymentPeriod`) — keep this in mind when changing payment/period logic.
- Reports and report export are admin-only (backend guards + UI).
- Reference docs/screenshots: `docs/CHECKLIST-PRUEBAS.md`, `docs/capturas/`.
