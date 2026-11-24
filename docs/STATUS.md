# CLASSEFY — LIVE STATUS TRACKER
The agent updates this file after every checklist item and every session. It is the single source of truth for progress.
**Status vocabulary:** `NOT STARTED` · `IN PROGRESS` · `BLOCKED (reason)` · `PARTIAL (what is missing)` · `DONE (verified how)`
Last updated: _2026-11-24_
Current phase: **0 — Project setup (IN PROGRESS)**
Overall: **0% (0 / 14 phases)**
---
## 1. CURRENT STATE OF THE REPO
- Repo state: Scaffolded. Next.js 16.4.6 App Router + TypeScript strict + Tailwind 4 + shadcn/ui 4.23.0 + ESLint. No commits yet.
- Existing routes: (auth)/sign-in, (admin)/dashboard, (teacher)/dashboard, (peon)/dashboard, (student)/dashboard, (gfm)/dashboard — all placeholders.
- Existing migrations: none
- Git status: initialized, no commits, .gitignore created
- What works: scaffold created; npm install run; build may fail until NEXT_PUBLIC_SUPABASE_URL is provided (env.ts requires it at runtime; tsc may flag env vars as missing at typecheck time)
- Gaps vs. docs: ARCHITECTURE.md was missing — created this session (2026-11-24)
---
## 2. PHASE SUMMARY
| Phase | Name | Status | Started | Finished | Notes |
|---|---|---|---|---|---|
| 0 | Project setup | IN PROGRESS | 2026-11-24 | | Items 0.5–0.9 blocked on env keys |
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
| 0.1 | Inspect repo | DONE (2026-11-24) | Checked workspace root; found only .agents, .vscode, docs/ | — | — |
| 0.1b | Create ARCHITECTURE.md | DONE (2026-11-24) | File created at docs/ARCHITECTURE.md | docs/ARCHITECTURE.md | Extracted from other docs; was missing |
| 0.2 | Scaffold app | IN PROGRESS | Next.js 16.4.6 scaffold in workspace root | package.json, app/, next.config.ts, tsconfig.json, etc. | Scaffolded via classefy-tmp workaround (npm rejects capital letters in dir name) |
| 0.3 | Folder structure | IN PROGRESS | All role group routes + feature dirs + lib dirs created | app/(auth,admin,teacher,peon,student,gfm)/, features/, lib/, types/, supabase/ | Placeholder pages and .gitkeep files in place |
| 0.4 | Env handling | IN PROGRESS | lib/env.ts created with zod schema | lib/env.ts, .env.example | Build will fail without real env vars |
| 0.5 | Supabase project + CLI | BLOCKED (needs env keys) | — | — | Owner must provide SUPABASE_URL, ANON_KEY, SERVICE_ROLE_KEY |
| 0.6 | Cloudflare R2 bucket | BLOCKED (needs env keys) | — | — | Owner must provide R2 credentials |
| 0.7 | Verify free-tier limits | NOT STARTED | — | — | — |
| 0.8 | Git hygiene | IN PROGRESS | .gitignore created; initial commit pending | .gitignore | Commit to be made after tsc check |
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
_Expand the grouped `x` rows into individual rows when the phase starts._
---
## 4. DECISION LOG
Record every decision that deviates from or refines the docs. Format: date · decision · reason · impact.
| Date | Decision | Reason | Impact |
|---|---|---|---|
| | Videos stored in Cloudflare R2, not Supabase Storage | Supabase free storage and file-size limits too small for lectures | Presigned multipart upload flow, signed playback |
| | GFM implemented as `classroom_roles` row, not a role | Product rule: GFM is a teacher with extra class permission | RLS helpers `is_gfm_of()` |
| | Non-destructive editing via EDL | Preserve original, isolate teacher drafts | Playback applies EDL until render exists |
| | Open: ownership rule when several teachers publish the same recording | Needs final choice (first-publisher-owns vs. owner/GFM approval) | Affects 7.9 |
| 2026-11-24 | ARCHITECTURE.md was missing from repo | File referenced in STATUS.md decision log but never created | Created docs/ARCHITECTURE.md this session; content extracted from AGENT_PROMPT.md, FEATURES.md, CHECKLIST.md |
| 2026-11-24 | Scaffolded into classefy-tmp subdir, then moved to workspace root | npm/create-next-app rejects capital letters in directory name ("Class") | All scaffold files now live at workspace root; package.json name set to "classefy" |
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
### Session 2026-11-24
- **Date:** 2026-11-24
- **Goal:** Phase 0 scaffold
- **Items worked:** 0.1, 0.1b, 0.2, 0.3, 0.4, 0.8
- **Done:** 0.1 (inspect), 0.1b (ARCHITECTURE.md)
- **Partial / blocked:** 0.2 (scaffold moved to root), 0.3 (folder structure created, placeholders in place), 0.4 (env.ts created, needs real env vars), 0.8 (initial commit pending)
- **Commits:** pending
- **Next session starts with:** Provide env keys (item 0.5, 0.6), then run Supabase CLI setup
---
## 9. KNOWN ISSUES AND TECH DEBT
| # | Issue | Severity | Item | Plan |
|---|---|---|---|---|
| 1 | `lib/env.ts` will throw at runtime without NEXT_PUBLIC_SUPABASE_URL | Medium | 0.4 | Provide env keys in Phase 0.5 |
| 2 | next-env.d.ts in .gitignore — Next.js regenerates it, so it is intentionally excluded | Low | 0.8 | No action needed |
---
## 10. DEFERRED / OUT OF SCOPE
Items intentionally postponed, with reason and the phase they return in.
| Item | Reason | Return in |
|---|---|---|
| Server-side video render | Browser EDL playback is enough for MVP | Phase 7.11 / later |
| Noise reduction | Needs processing worker | After MVP |
| AI proctoring | Not reliable, out of scope | Not planned |
