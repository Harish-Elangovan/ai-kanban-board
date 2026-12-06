# Taskflow — AI Kanban Board

A full-stack, real-time Kanban board with AI assistance.

**Live demo:** <https://ai-kanban-board-nu.vercel.app> (API: <https://taskflow-api-1d3f.onrender.com/api/health>). The free Render plan sleeps when idle, so the first request can take about a minute. Demo login: `demo@taskflow.dev` / `demo1234` (also `priya@` and `sam@`). Restore the demo data on Neon with `cd server; node --env-file=../.env.local scripts/seed.js`.

- **Boards, columns and tasks** with drag-and-drop ordering, priorities, due dates and assignees
- **Sharing** with owner / admin / member roles, and an activity log for every board
- **Real-time collaboration**: changes appear for everyone on the board instantly, with live presence
- **AI (Google Gemini)**: generate tasks from a goal, break a task into subtasks, and write a sprint summary
- **Dashboard, My tasks, Calendar and Team** views

| Part | Stack |
| --- | --- |
| `client/` | React 19, Vite, Tailwind CSS v4, dnd-kit, Socket.IO client |
| `server/` | Node.js, Express 5, PostgreSQL (`pg`), Socket.IO, zod, JWT (`jose`), `@google/genai` |

## Getting started

Requires Node.js 20+.

### One-time setup

From the repository root, install the client and server dependencies:

```sh
npm run setup
```

If you don't already have `server/.env`, copy `server/.env.example` to `server/.env`.
Set `DATABASE_URL` and `JWT_SECRET`. You can generate a secret with
`node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | e.g. `postgres://postgres:postgres@localhost:5433/taskflow`; for Neon append `?sslmode=require` |
| `JWT_SECRET` | yes | long random string (16+ characters) |
| `CLIENT_URL` | no | comma-separated allowed browser origins (default `http://localhost:5173`) |
| `GEMINI_API_KEY` | no | enables AI features; get one at <https://aistudio.google.com/apikey>. Without it the AI endpoints return 503 |
| `GEMINI_MODEL` | no | default `gemini-3.1-flash-lite` (answers in 1–2 s) |
| `GEMINI_FALLBACK_MODEL` | no | used when the primary model is overloaded, out of quota or times out; default `gemini-3.5-flash`, empty disables |
| `GEMINI_TIMEOUT_MS` | no | time limit per model attempt, default `20000` |
| `GEMINI_BASE_URL` | no | send Gemini calls through a relay, e.g. `https://<app>.vercel.app/api/gemini` (see [`client/api/gemini.js`](client/api/gemini.js)). Needed when the server's region is blocked by Gemini, as Render Singapore is |

### Start the full stack

From the repository root:

```sh
npm run dev
```

Open <http://localhost:5173>. The command starts embedded PostgreSQL for the default local
`taskflow` database on port 5433, verifies the configured connection, and starts the API and
Vite. If `DATABASE_URL` points elsewhere, that database must already be running.
The API applies migrations on startup. Vite proxies `/api` and `/socket.io` to the
configured API port (5000 by default). Press `Ctrl+C` to stop the stack.

Register a new account, or load demo data from a second terminal at the repository root
while the stack is running:

```sh
npm --prefix server run db:seed
```

After seeding, sign in as `demo@taskflow.dev`, `priya@taskflow.dev` or `sam@taskflow.dev`
(password `demo1234`). Re-running the seed replaces existing demo accounts and their data.
For a separately hosted API, see `client/.env.example` for the frontend configuration.

### Use Neon Postgres

The repository is linked to a Neon project (`neon.ts`, plus the git-ignored `.neon`).
`neon init` / `neon env pull` writes the Neon connection strings (`DATABASE_URL`,
`DATABASE_URL_UNPOOLED`) to the git-ignored root `.env.local`. To run against Neon instead of
the embedded database:

```sh
npm run db:migrate:neon   # optional: the API also migrates on startup
npm run dev:neon
```

Both load `.env.local` with Node's `--env-file`. Its values take precedence over
`server/.env`, which still provides `JWT_SECRET` and `GEMINI_API_KEY`. `npm run dev` keeps
using the local embedded database. Avoid `db:seed` on a shared Neon branch: it creates
accounts with a public demo password.

## Scripts

| Where | Command | Purpose |
| --- | --- | --- |
| root | `npm run setup` | Install client and server dependencies |
| root | `npm run dev` | Start the full development stack |
| root | `npm run dev:neon` / `db:migrate:neon` | Same stack / migrations against Neon (`.env.local`) |
| client | `npm run dev` / `build` | Dev server / production build |
| client | `npm test` | Unit tests (Vitest) |
| server | `npm run dev` / `start` | API with file watching / production start |
| server | `npm run db:local` | Embedded Postgres for local development |
| server | `npm run db:migrate` / `db:seed` | Apply schema / load demo data |
| server | `npm test` | Integration tests (each file gets its own throwaway Postgres) |
| both | `npm run lint` | ESLint |

## API overview

All routes are under `/api` and, except auth and health, need `Authorization: Bearer <jwt>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Boards | `GET/POST /boards`, `GET/PATCH/DELETE /boards/:id`, `GET /boards/:id/activity` |
| Members | `POST /boards/:id/members`, `PATCH/DELETE /boards/:id/members/:userId` |
| Columns | `POST /boards/:id/columns`, `PUT /boards/:id/columns/order`, `PATCH/DELETE /boards/:id/columns/:columnId` |
| Tasks | `POST /boards/:id/tasks`, `POST /boards/:id/tasks/bulk`, `PATCH/DELETE /boards/:id/tasks/:taskId`, `PATCH /boards/:id/tasks/:taskId/move`, `GET /tasks/mine` |
| AI | `POST /boards/:id/ai/generate`, `POST /boards/:id/ai/breakdown`, `POST /boards/:id/ai/summary` |
| Other | `GET /users/search?q=`, `GET /users/team`, `PATCH /users/me`, `GET /dashboard`, `GET /health` |

Realtime (Socket.IO, authenticated with the same JWT): clients emit `board:join` / `board:leave`
and receive `board:changed`, `board:presence` and `boards:changed`.

## Deployment

The API deploys to Render from [`render.yaml`](render.yaml) (a Render Blueprint): a Node web
service with root directory `server`, `npm ci --omit=dev`, `npm start` and a `/api/health`
health check. Render generates `JWT_SECRET`. Enter these values in the Render dashboard; never
commit them:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string (host contains `-pooler`, keep `?sslmode=require`) |
| `CLIENT_URL` | Frontend origin(s), comma-separated (the Vercel URL once deployed) |
| `GEMINI_API_KEY` | Google Gemini API key (optional; AI routes return 503 without it) |

The API applies migrations on startup. Do not run `db:seed` against the production database.

The frontend deploys to Vercel: import the repository with root directory `client` (Vite
preset, build `npm run build`, output `dist`) and set `VITE_API_URL=https://<api-host>/api`
and `VITE_SOCKET_URL=https://<api-host>`. These are compiled into the bundle, so redeploy after
changing them. [`client/vercel.json`](client/vercel.json) rewrites client-side routes to
`index.html`. Finally, set the API's `CLIENT_URL` to the Vercel origin.

## Acknowledgements

Feature set inspired by the
[Full-Stack AI Kanban Board tutorial](https://www.youtube.com/watch?v=GZa9vo9I2WM)
by Time To Program. All code in this repository is written independently.
