# Classefy

*One Classroom. Everything Connected. Smarter Learning.*

Classefy is an AI-powered smart classroom and academic management platform for colleges, built on free-tier infrastructure (`Vercel Hobby` + `Render Free Web Service` + `Supabase` + `Cloudflare R2` + `OpenRouter :free` + `Groq Whisper` + `Gemini`).

## Monorepo Architecture

```
classefy/
├── apps/
│   ├── web/              # Next.js 16 (App Router) frontend -> Vercel
│   └── api/              # Fastify TypeScript backend -> Render
├── packages/
│   └── shared/           # Shared TypeScript types, Zod schemas, EDL engine
├── supabase/
│   ├── migrations/       # Numbered SQL migrations (0001..0008) with RLS
│   ├── tests/            # RLS audit & negative test matrix
│   └── seed.sql          # Dev seed data
├── render.yaml           # Render blueprint for apps/api
└── .env.example          # Environment variable template
```

## Five Roles

1. **Institution Admin** (`/admin/*`) — Institution, departments, academic years, classrooms, GFM assignment, subjects, rooms, users, timetable, audit logs, reports.
2. **Class Admin / GFM** (`/gfm/*`) — Permission on an existing teacher for one classroom; manages class communication without owning other teachers' content.
3. **Teacher** (`/teacher/*`) — Incoming recordings inbox, AI Video Studio (non-destructive EDL), publishing (classroom/course/both/private), courses, materials, assignments, quizzes, attendance, live sessions.
4. **Peon / Recording Staff** (`/peon/*`) — 5-step resumable R2 multipart upload, authorized teacher routing, schedule, history, room readiness, equipment requests.
5. **Student** (`/student/*`) — Published recordings player (with EDL cuts & resume), classrooms, courses, assignments, server-timed quizzes, attendance, calendar, doubts, grounded AI Study Assistant.

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   - Copy `.env.example` into:
     - `apps/web/.env.local` (ONLY `NEXT_PUBLIC_*` variables — never put secrets here)
     - `apps/api/.env` (all server secrets: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWKS_URL`, R2 keys, AI keys, `ALLOWED_ORIGINS`)

3. **Apply Supabase migrations**
   - Run `supabase/migrations/0001_*.sql` through `0008_*.sql` in order in the Supabase SQL Editor.
   - Verify RLS coverage by running `supabase/tests/rls_test_matrix.sql`.
   - *(Optional dev seed)* Run `supabase/seed.sql`.

4. **Configure Cloudflare R2 CORS**
   - Allow `PUT`, `GET`, `HEAD` from your frontend origin (`http://localhost:3000` and your Vercel domain).
   - Expose header: `ETag` (required for browser multipart upload completion).
   - Add a lifecycle rule to abort incomplete multipart uploads after 1–7 days.

5. **Run locally**
   ```bash
   npm run dev:api   # Fastify API on http://localhost:4000
   npm run dev:web   # Next.js frontend on http://localhost:3000
   ```

## Verification Commands

```bash
npm run build       # Builds @classefy/shared, @classefy/api, and @classefy/web
npm run typecheck   # Strict TypeScript check across all 3 workspaces
npm run test        # Runs API server tests + EDL engine unit tests
```
