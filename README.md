# Taskflow — AI Kanban Board

A full-stack, real-time Kanban board with AI assistance.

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

### 1. Database

Use any PostgreSQL 14+ database (for example a free [Neon](https://neon.tech) project), **or** run a
throwaway local one with no install needed:

```bash
cd server
npm install
npm run db:local     # embedded Postgres on localhost:5433, keep this running
```

### 2. API server

```bash
cd server
cp .env.example .env # then fill in DATABASE_URL and JWT_SECRET
npm run db:seed      # optional: demo users and boards
npm run dev          # http://localhost:5000 (migrations run automatically)
```

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | e.g. `postgres://postgres:postgres@localhost:5433/taskflow`; for Neon append `?sslmode=require` |
| `JWT_SECRET` | yes | long random string (16+ characters) |
| `CLIENT_URL` | no | comma-separated allowed browser origins (default `http://localhost:5173`) |
| `GEMINI_API_KEY` | no | enables AI features; get one at <https://aistudio.google.com/apikey>. Without it the AI endpoints return 503 |
| `GEMINI_MODEL` | no | default `gemini-2.5-flash` |

### 3. Client

```bash
cd client
npm install
npm run dev          # http://localhost:5173
```

In development Vite proxies `/api` and `/socket.io` to `http://localhost:5000`, so no client
configuration is needed. For a separately hosted API set `VITE_API_URL` and `VITE_SOCKET_URL`
(see `client/.env.example`).

After seeding, sign in as `demo@taskflow.dev`, `priya@taskflow.dev` or `sam@taskflow.dev`
(password `demo1234`). Open the same board as two users in two browsers to see live updates.

## Scripts

| Where | Command | Purpose |
| --- | --- | --- |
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

## Acknowledgements

Feature set inspired by the
[Full-Stack AI Kanban Board tutorial](https://www.youtube.com/watch?v=GZa9vo9I2WM)
by Time To Program. All code in this repository is written independently.
