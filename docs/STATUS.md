# CLASSEFY — LIVE STATUS TRACKER

The agent updates this file after every checklist item and every session. It is the single source of truth for progress.

**Status vocabulary:** `NOT STARTED` · `IN PROGRESS` · `BLOCKED (reason)` · `PARTIAL (what is missing)` · `DONE (verified how)`

Last updated: 2026-11-25
Current phase: **0 — Project setup**
Overall: **0% (0 / 14 phases)**

---

## 1. CURRENT STATE OF THE REPO
_Updated 2026-11-25 during Step A inspection._

- **Framework & versions:** Next.js 16.4.6 (App Router), React 19.3.0, TypeScript 5, Tailwind CSS 4.3.3, shadcn/ui 4.23.0, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.119.2, `@aws-sdk/client-s3` 3.1176.0, `zod` 4.6.7, Node v24.14.0.
- **Existing routes:** Placeholder route groups at root `app/`: `(auth)/sign-in`, `(admin)/dashboard`, `(gfm)/dashboard`, `(teacher)/dashboard`, `(peon)/dashboard`, `(student)/dashboard`.
- **Existing files:** `lib/env.ts`, `lib/utils.ts`, `types/index.ts`, `components/ui/button.tsx`, `.env.example`, `AGENTS.md`. Directories `features/`, `lib/{ai,nav,permissions,r2,supabase}/`, and `supabase/migrations/` contain only `.gitkeep`.
- **Supabase / Backend / Env:** No `.env.local`, no SQL migrations, no RLS policies, no `apps/api` Fastify service, and no `packages/shared` package yet.
- **Git status:** Branch `master` with 3 commits; uncommitted doc updates in `docs/`.
- **Gaps vs. docs:** Repo is currently a single root Next.js app rather than the `apps/web` + `apps/api` + `packages/shared` monorepo specified in `AGENT_PROMPT.md` §3.14 & `ARCHITECTURE (1).md`. `docs/ARCHITECTURE.md` was out of sync with `docs/ARCHITECTURE (1).md`.

---

## 2. PHASE SUMMARY

| Phase | Name | Status | Started | Finished | Notes |
|---|---|---|---|---|---|
| 0 | Project setup | NOT STARTED | | | |
| 1 | Design system and app shell | NOT STARTED | | | |
| 2 | Auth, tenancy, roles, RLS | NOT STARTED | | | |
| 3 | Institution admin | NOT STARTED | | | |
| 4 | Classrooms, GFM, announcements | NOT STARTED | | | |
| 5 | Peon upload and routing | NOT STARTED | | | |
| 6 | Teacher incoming inbox | NOT STARTED | | | |
| 7 | AI Video Studio and publishing | NOT STARTED | | | |
| 8 | Courses and materials | NOT STARTED | | | |
| 9 | Assignments, quizzes, exams | NOT STARTED | | | |
| 10 | Attendance | NOT STARTED | | | |
| 11 | Live, timetable, calendar | NOT STARTED | | | |
| 12 | Discussions, notifications, peon ops | NOT STARTED | | | |
| 13 | AI assistant and analytics | NOT STARTED | | | |
| 14 | Hardening and release | NOT STARTED | | | |

**MVP milestone** = Phases 0–7 complete and the golden-path QA script passes.

---

## 3. ITEM TRACKER

One row per checklist item. Add rows as the agent expands items.

| ID | Item | Status | Verified how | Files changed | Notes / deferred |
|---|---|---|---|---|---|
| 0.1 | Inspect repo | DONE (inspected tree, package.json, git, docs) | `Get-ChildItem`, `git status`, read docs | docs/STATUS.md, docs/ARCHITECTURE.md | Consolidated ARCHITECTURE (1).md into ARCHITECTURE.md |
| 0.2 | Scaffold monorepo | DONE (npm workspaces build + typecheck pass) | `npm run build`, `npm run typecheck` | package.json, apps/web, apps/api, packages/shared | |
| 0.3 | Folder structure | DONE | `apps/web`, `apps/api`, `packages/shared` | | |
| 0.3a | Backend foundation | PARTIAL (built locally; Render deploy pending keys) | `tsc`, `apps/api/src/server.ts` | apps/api/src/*, render.yaml | JWKS auth, CORS, rate-limit, /health, /me |
| 0.4 | Env handling | DONE | zod validation in `apps/api/src/env.ts` & `apps/web/lib/env.ts` | .env.example, apps/*/env.ts | |
| 1.1–1.5 | Design system & app shell | DONE (verified via `next build`) | `npm run build --workspace=@classefy/web` | apps/web/app/globals.css, apps/web/components/shared/*, apps/web/lib/nav/*, apps/web/app/dev/components/page.tsx | |
| 0.5 | Supabase project + CLI | NOT STARTED | | | |
| 0.6 | Cloudflare R2 bucket | NOT STARTED | | | |
| 0.7 | Verify free-tier limits | NOT STARTED | | | |
| 0.8 | Git hygiene | NOT STARTED | | | |
| 0.9 | CI | NOT STARTED | | | |
| 1.1 | Design tokens | NOT STARTED | | | |
| 1.2 | Core components | NOT STARTED | | | |
| 1.3 | Role nav configs | NOT STARTED | | | |
| 1.4 | Shared layout shell | NOT STARTED | | | |
| 1.5 | Mobile navigation | NOT STARTED | | | |
| 2.1 | Core identity migration | NOT STARTED | | | |
| 2.2 | Classroom tables migration | NOT STARTED | | | |
| 2.3 | RLS helper functions | NOT STARTED | | | |
| 2.4 | RLS policies + tests | NOT STARTED | | | |
| 2.5 | Auth flows | NOT STARTED | | | |
| 2.6 | Profile bootstrap | NOT STARTED | | | |
| 2.7 | Route protection | NOT STARTED | | | |
| 2.8 | Audit log | NOT STARTED | | | |
| 2.9 | Seed script | NOT STARTED | | | |
| 2.10 | Permission helper | NOT STARTED | | | |
| 3.x | Institution admin (3.1–3.10) | NOT STARTED | | | |
| 4.x | Classrooms, GFM, announcements (4.1–4.7) | NOT STARTED | | | |
| 5.x | Peon recording upload (5.1–5.10) | NOT STARTED | | | |
| 6.x | Teacher inbox (6.1–6.6) | NOT STARTED | | | |
| 7.x | Studio and publishing (7.1–7.11) | NOT STARTED | | | |
| 8.x | Courses and materials (8.1–8.6) | NOT STARTED | | | |
| 9.x | Assignments, quizzes, exams (9.1–9.6) | NOT STARTED | | | |
| 10.x | Attendance (10.1–10.6) | NOT STARTED | | | |
| 11.x | Live, timetable, calendar (11.1–11.6) | NOT STARTED | | | |
| 12.x | Discussions, notifications, ops (12.1–12.3) | NOT STARTED | | | |
| 13.x | AI assistant, analytics (13.1–13.5) | NOT STARTED | | | |
| 14.x | Hardening, release (14.1–14.8) | NOT STARTED | | | |

_Expand the grouped `x` rows into individual rows when the phase starts._

---

## 4. DECISION LOG

Record every decision that deviates from or refines the docs. Format: date · decision · reason · impact.

| Date | Decision | Reason | Impact |
|---|---|---|---|
| | Videos stored in Cloudflare R2, not Supabase Storage | Supabase free storage and file-size limits too small for lectures | Presigned multipart upload flow, signed playback |
| | GFM implemented as `classroom_roles` row, not a role | Product rule: GFM is a teacher with extra class permission | RLS helpers `is_gfm_of()` |
| | Non-destructive editing via EDL | Preserve original, isolate teacher drafts | Playback applies EDL until render exists |
| 2026-11-24 | Frontend and backend separated: Next.js on Vercel (`apps/web`), Fastify API on Render (`apps/api`), shared package, Supabase for DB/Auth/Realtime | Owner requirement; keeps secrets off the frontend | Monorepo; JWT verified by backend; reads/realtime stay direct to Supabase under RLS to avoid Render cold starts |
| 2026-11-25 | Consolidated `ARCHITECTURE (1).md` into `ARCHITECTURE.md` and standardized role enum to `admin \| teacher \| peon \| student` | `ARCHITECTURE.md` was stale (single-app); `types/index.ts` already used `admin` | Single source of truth for monorepo & RLS |
| 2026-11-25 | Standardized env var names (`R2_ACCOUNT_ID`, `R2_BUCKET`, `NEXT_PUBLIC_API_URL`, `ALLOWED_ORIGINS`, `SUPABASE_JWKS_URL`, `OPENROUTER_MODELS`) | Align `.env.example` and `lib/env.ts` with monorepo split | Clean separation of Vercel public vars vs Render server secrets |
| | Open: ownership rule when several teachers publish the same recording | Needs final choice (first-publisher-owns vs. owner/GFM approval) | Affects 7.9 |

### Verified free-tier limits
_Agent fills in with date and source link._

| Service | Limit checked | Value | Date | Source |
|---|---|---|---|---|
| Supabase | DB size, storage, file size, MAU, realtime | | | |
| Cloudflare R2 | Storage, operations, egress | | | |
| OpenRouter | Free model rate limits | | | |
| Groq | Whisper file size and rate limits | | | |
| Gemini | Free quotas | | | |
| LiveKit | Free minutes/participants | | | |
| Vercel Hobby | Function duration, body size, commercial-use terms | | | |
| Render free web service | Sleep/wake behavior, monthly hours, memory, bandwidth | | | |

---

## 5. BLOCKERS AND QUESTIONS FOR THE OWNER

| # | Date | Blocker / question | Needed from owner | Status |
|---|---|---|---|---|
| 1 | | Provide env values listed in ARCHITECTURE §12 | Supabase, R2, OpenRouter, Groq/Gemini keys | OPEN |

---

## 6. ENVIRONMENT CHECKLIST

- [ ] Supabase URL / anon key / service role key
- [ ] R2 account id / access key / secret / bucket / CORS configured
- [ ] OpenRouter key and chosen free model list
- [ ] Groq key (and/or Gemini key)
- [ ] LiveKit keys (Phase 11)
- [ ] Vercel project linked
- [ ] GitHub repo and Actions enabled

---

## 7. TEST EVIDENCE

| Date | Phase/Item | Test | Result | Notes |
|---|---|---|---|---|
| | | | | |

Required evidence by milestone:
- Phase 2: RLS allow/deny matrix passes for all roles.
- Phase 5: interrupted large upload recovers; peon cannot route to unrelated teacher.
- Phase 6: multi-teacher independent statuses; unauthorized signed-URL access denied.
- Phase 7: golden-path QA script passes end to end.

---

## 8. SESSION LOG

Newest first. One entry per working session.

### Session template
- **Date:**
- **Goal:**
- **Items worked:** (IDs)
- **Done:** (IDs verified)
- **Partial / blocked:** (IDs + reason)
- **Commits:**
- **Next session starts with:**

---

## 9. KNOWN ISSUES AND TECH DEBT

| # | Issue | Severity | Item | Plan |
|---|---|---|---|---|
| | | | | |

---

## 10. DEFERRED / OUT OF SCOPE

Items intentionally postponed, with reason and the phase they return in.

| Item | Reason | Return in |
|---|---|---|
| Server-side video render | Browser EDL playback is enough for MVP | Phase 7.11 / later |
| Noise reduction | Needs processing worker | After MVP |
| AI proctoring | Not reliable, out of scope | Not planned |
