# CLASSEFY — LIVE STATUS TRACKER
The agent updates this file after every checklist item and every session. It is the single source of truth for progress.
**Status vocabulary:** `NOT STARTED` · `IN PROGRESS` · `BLOCKED (reason)` · `PARTIAL (what is missing)` · `DONE (verified how)`
Last updated: 2026-11-24
Current phase: **0 — Project setup (IN PROGRESS)**
Overall: **0% (0 / 14 phases complete)**

---

## 1. CURRENT STATE OF THE REPO
- Repo state: Scaffolded. Next.js 16.4.6 App Router + TypeScript strict + Tailwind 4.3.3 + shadcn/ui 4.23.0 + ESLint 9. Two commits.
- Key deps: `@supabase/supabase-js` 2.x, `@supabase/ssr` 0.12.x, `zod` 4.6.7, `@aws-sdk/client-s3` 3.x, `@aws-sdk/s3-request-presigner` 3.x.
- Existing routes: `(auth)/sign-in`, `(admin)/dashboard`, `(teacher)/dashboard`, `(peon)/dashboard`, `(student)/dashboard`, `(gfm)/dashboard` — all placeholders.
- Existing migrations: none.
- Git: 2 commits on master. `.gitignore` in place. `next-env.d.ts` excluded from git (intentional; Next.js regenerates it).
- What works: `npx tsc --noEmit` passes (exit 0). App scaffold is clean.
- What is missing: Supabase project, R2 bucket, env keys, all feature code.
- ARCHITECTURE.md: created this session (was missing from repo).
- Next.js 16 breaking changes noted: `params`/`searchParams` are Promises (must be awaited); `LayoutProps<"/">` / `PageProps<"/">` are global helpers; `cookies()` / `headers()` are async; Route Handlers use `RouteContext<'/path/[id]'>` for typed params; `cacheComponents: true` is enabled in `next.config.ts`.
- Vercel Hobby body size limit: **4.5 MB** per function request — confirmed. Large video files must go directly to R2 via presigned URLs (never through a Vercel function). This design is already correct.

---

## 2. PHASE SUMMARY

| Phase | Name | Status | Started | Finished | Notes |
|---|---|---|---|---|---|
| 0 | Project setup | IN PROGRESS | 2026-11-24 | | Items 0.5–0.9 blocked on env keys; 0.1–0.4, 0.7, 0.8 done |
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

| ID | Item | Status | Verified how | Files changed | Notes / deferred |
|---|---|---|---|---|---|
| 0.1 | Inspect repo | DONE (2026-11-24) | Repo inspected; found only .agents, .vscode, docs/ — no app | docs/STATUS.md | — |
| 0.1b | Create ARCHITECTURE.md | DONE (2026-11-24) | File exists at docs/ARCHITECTURE.md, committed | docs/ARCHITECTURE.md | Extracted from other docs; was missing |
| 0.2 | Scaffold app | DONE (2026-11-24) | `npx tsc --noEmit` exits 0; scaffold committed | package.json, app/, next.config.ts, tsconfig.json, etc. | Scaffolded via classefy-tmp subdir workaround (npm rejects capital letters in dir name) |
| 0.3 | Folder structure | DONE (2026-11-24) | All 6 route groups + feature dirs + lib dirs present | app/(auth,admin,teacher,peon,student,gfm)/, features/, lib/, types/, supabase/ | Placeholder pages and .gitkeep files in place |
| 0.4 | Env handling | DONE (2026-11-24) | .env.example has all var names; lib/env.ts validates with zod 4; tsc passes | lib/env.ts, .env.example | App will refuse to start without NEXT_PUBLIC_SUPABASE_URL |
| 0.5 | Supabase project + CLI | BLOCKED (needs env keys) | — | — | Owner must provide SUPABASE_URL, ANON_KEY, SERVICE_ROLE_KEY |
| 0.6 | Cloudflare R2 bucket | BLOCKED (needs env keys) | — | — | Owner must provide R2 credentials |
| 0.7 | Verify free-tier limits | DONE (2026-11-24) | Limits verified from official sources — see Decision Log below | docs/STATUS.md | Key risk: Vercel 4.5 MB body limit — handled by presigned R2 URLs; Supabase project pauses after 7 days inactivity |
| 0.8 | Git hygiene | DONE (2026-11-24) | .gitignore committed; 2 commits on master | .gitignore | Conventional commit format in use |
| 0.9 | CI | NOT STARTED | — | — | Blocked on GitHub repo setup |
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

---

## 4. DECISION LOG

| Date | Decision | Reason | Impact |
|---|---|---|---|
| — | Videos stored in Cloudflare R2, not Supabase Storage | Supabase free storage and file-size limits too small for lectures | Presigned multipart upload flow, signed playback |
| — | GFM implemented as `classroom_roles` row, not a role | Product rule: GFM is a teacher with extra class permission | RLS helpers `is_gfm_of()` |
| — | Non-destructive editing via EDL | Preserve original, isolate teacher drafts | Playback applies EDL until render exists |
| — | Open: ownership rule when several teachers publish the same recording | Needs final choice (first-publisher-owns vs. owner/GFM approval) | Affects 7.9 |
| 2026-11-24 | ARCHITECTURE.md was missing from repo | File referenced throughout docs but never created | Created docs/ARCHITECTURE.md this session |
| 2026-11-24 | Scaffolded into classefy-tmp subdir, then moved to root | npm/create-next-app rejects capital letters in dir name ("Class") | All scaffold files live at workspace root |
| 2026-11-24 | Large video uploads bypass Vercel function body limit (4.5 MB) via presigned R2 URLs | Vercel Hobby serverless function body limit is 4.5 MB; lecture videos can be GB-scale | Presigned multipart design in Phase 5 is confirmed correct and required |
| 2026-11-24 | Supabase free project pauses after 7 days inactivity | Free tier behavior — project must be "unpaused" or pinged to stay live | Dev: use `supabase db push` to keep project alive; prod: upgrade or use a keepalive cron |

### Verified free-tier limits (2026-11-24)

| Service | Limit | Value | Source |
|---|---|---|---|
| Supabase | DB size per project | 500 MB | supabase.com/pricing |
| Supabase | File storage | 1 GB | supabase.com/pricing |
| Supabase | Monthly active users | 50,000 | supabase.com/pricing |
| Supabase | Egress | 5 GB / month | supabase.com/pricing |
| Supabase | Realtime messages | 2 million / month | supabase.com/docs/guides/realtime/pricing |
| Supabase | Realtime peak connections | 200 | supabase.com/docs/guides/realtime/pricing |
| Supabase | Project inactivity pause | 7 days | supabase.com/pricing |
| Cloudflare R2 | Storage | 10 GB-month / month | developers.cloudflare.com/r2/pricing |
| Cloudflare R2 | Class A operations | 1 million / month | developers.cloudflare.com/r2/pricing |
| Cloudflare R2 | Class B operations | 10 million / month | developers.cloudflare.com/r2/pricing |
| Cloudflare R2 | Egress | Free (no charge) | developers.cloudflare.com/r2/pricing |
| OpenRouter | Free `:free` model requests | 50/day (200 RPD after $10 credit purchase); 20 RPM | openrouter.zendesk.com/hc/en-us/articles/39501163636379 |
| Groq | Whisper max file size (free) | 25 MB per request | console.groq.com/docs/speech-to-text |
| Groq | Whisper rate limit (free) | 20 RPM, 2,000 RPD, 7,200 audio-seconds/hour, 28,800 audio-seconds/day | dev.to/unicodefawn (Oct 2026) |
| Vercel Hobby | Function max duration | 300 seconds | vercel.com/docs/functions/limitations |
| Vercel Hobby | Function body size | **4.5 MB** (critical — videos must bypass via presigned R2 URLs) | vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions |
| Vercel Hobby | Fast data transfer | 100 GB / month | vercel.com/docs |
| Vercel Hobby | Function invocations | 1 million / month | vercel.com/docs |
| LiveKit | Free minutes | To be verified before Phase 11 | — |
| Gemini | Free quotas | To be verified before Phase 7 | — |

---

## 5. BLOCKERS AND QUESTIONS FOR THE OWNER

| # | Date | Blocker / question | Needed from owner | Status |
|---|---|---|---|---|
| 1 | 2026-11-24 | Provide env values to unblock items 0.5 and 0.6 | NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL | OPEN |
| 2 | 2026-11-24 | AI keys needed for Phase 7+ | OPENROUTER_API_KEY, GROQ_API_KEY, GEMINI_API_KEY | OPEN (not blocking current work) |

---

## 6. ENVIRONMENT CHECKLIST

- [ ] NEXT_PUBLIC_SUPABASE_URL
- [ ] NEXT_PUBLIC_SUPABASE_ANON_KEY
- [ ] SUPABASE_SERVICE_ROLE_KEY
- [ ] CLOUDFLARE_ACCOUNT_ID
- [ ] R2_ACCESS_KEY_ID
- [ ] R2_SECRET_ACCESS_KEY
- [ ] R2_BUCKET_NAME
- [ ] R2_PUBLIC_URL
- [ ] OPENROUTER_API_KEY
- [ ] GROQ_API_KEY
- [ ] GEMINI_API_KEY
- [ ] LIVEKIT_URL (Phase 11)
- [ ] LIVEKIT_API_KEY (Phase 11)
- [ ] LIVEKIT_API_SECRET (Phase 11)
- [ ] Vercel project linked
- [ ] GitHub repo and Actions enabled

---

## 7. TEST EVIDENCE

| Date | Phase/Item | Test | Result | Notes |
|---|---|---|---|---|
| 2026-11-24 | 0.2 / 0.3 / 0.4 | `npx tsc --noEmit` | PASS (exit 0) | All placeholder files and lib/env.ts type-check clean |

Required evidence by milestone:
- Phase 2: RLS allow/deny matrix passes for all roles.
- Phase 5: interrupted large upload recovers; peon cannot route to unrelated teacher.
- Phase 6: multi-teacher independent statuses; unauthorized signed-URL access denied.
- Phase 7: golden-path QA script passes end to end.

---

## 8. SESSION LOG

### Session 2026-11-24
- **Date:** 2026-11-24
- **Goal:** Phase 0 scaffold
- **Items worked:** 0.1, 0.1b, 0.2, 0.3, 0.4, 0.7, 0.8
- **Done:** 0.1, 0.1b, 0.2, 0.3, 0.4, 0.7, 0.8
- **Partial / blocked:** 0.5 (needs Supabase keys), 0.6 (needs R2 keys), 0.9 (needs GitHub repo)
- **Commits:** `061c9db feat(phase-0): initial scaffold, folder structure, env loader, ARCHITECTURE.md`; `02d2f63 chore(phase-0): add remaining scaffold files`
- **Next session starts with:** Owner provides env keys → 0.5 (Supabase CLI) → 0.6 (R2 bucket test) → Phase 1 design system

---

## 9. KNOWN ISSUES AND TECH DEBT

| # | Issue | Severity | Item | Plan |
|---|---|---|---|---|
| 1 | `lib/env.ts` throws at runtime without NEXT_PUBLIC_SUPABASE_URL | Medium | 0.5 | Provide env keys |
| 2 | Supabase free project pauses after 7 days inactivity | Medium | ongoing | Use keepalive cron or upgrade before go-live |
| 3 | OpenRouter free tier is 50 req/day until $10 credit purchase | Medium | AI phases | Build retry + fallback; label graceful degradation clearly |
| 4 | Groq Whisper 25 MB file size limit on free tier | Medium | 7.7 | Chunk audio before sending; lecture audio typically needs chunking |

---

## 10. DEFERRED / OUT OF SCOPE

| Item | Reason | Return in |
|---|---|---|
| Server-side video render | Browser EDL playback is enough for MVP | Phase 7.11 / later |
| Noise reduction | Needs processing worker | After MVP |
| AI proctoring | Not reliable, out of scope | Not planned |
