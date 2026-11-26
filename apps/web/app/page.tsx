import Link from "next/link";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  KeyRound,
  Lock,
  Scissors,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Capture & Upload",
    actor: "Peon / Recording Staff",
    detail:
      "Records the physical classroom lecture and uploads directly to private Cloudflare R2 storage via resumable multipart presigned URLs.",
  },
  {
    step: "02",
    title: "Authorized Routing",
    actor: "Server-Verified",
    detail:
      "Staff selects recipients from teachers assigned to that exact subject and division. The API re-verifies every teacher before notifying.",
  },
  {
    step: "03",
    title: "Incoming Inbox",
    actor: "Teacher",
    detail:
      "Teachers preview the raw video before accepting, reject with a reason, or request a re-upload independently of other teachers.",
  },
  {
    step: "04",
    title: "Non-Destructive Studio",
    actor: "EDL + AI Drafts",
    detail:
      "Silence detection suggests cuts while keeping short pauses. Edits are saved as an isolated JSON Edit Decision List—originals stay untouched.",
  },
  {
    step: "05",
    title: "Publish & Watch",
    actor: "Student",
    detail:
      "Publishing creates a reference link (never a duplicate video). Enrolled students watch via 15-minute signed URLs with EDL cuts applied.",
  },
];

const ROLES = [
  {
    role: "Institution Admin",
    scope: "Entire College",
    capabilities:
      "Creates departments, academic years, classrooms, and rooms; generates teacher/staff invite links; assigns GFM permissions; inspects audit logs.",
  },
  {
    role: "Class Admin (GFM)",
    scope: "One Classroom",
    capabilities:
      "A permission on an existing teacher—not a separate account. Manages class directories, announcements, and timetable without owning other teachers' content.",
  },
  {
    role: "Teacher",
    scope: "Assigned Subjects",
    capabilities:
      "Receives routed recordings, edits isolated EDL drafts, publishes to classrooms or courses, and runs assignments, quizzes, and QR attendance.",
  },
  {
    role: "Recording Staff (Peon)",
    scope: "Assigned Uploads",
    capabilities:
      "Tracks daily recording schedules, uploads lecture videos, routes to authorized teachers, and logs room readiness—never publishes academic content.",
  },
  {
    role: "Student",
    scope: "Enrolled Classrooms",
    capabilities:
      "Joins one or more classrooms via secure class codes; watches published lectures, submits assignments, attempts server-timed quizzes, and marks attendance.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-white">
              <GraduationCap className="size-5" />
            </div>
            <span className="text-base font-bold tracking-tight">Classefy</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-muted-foreground md:flex">
            <a href="#workflow" className="hover:text-foreground">Workflow</a>
            <a href="#roles" className="hover:text-foreground">Roles</a>
            <a href="#architecture" className="hover:text-foreground">Security &amp; Architecture</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/join"
              className="hidden h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted sm:inline-flex"
            >
              Join with Code
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-medium text-white hover:bg-primary-dark transition-colors"
            >
              Sign in
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Multi-Tenant Academic &amp; Lecture Platform
                </p>
                <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
                  One Classroom. Everything Connected. Smarter Learning.
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
                  Classefy connects college administrations, physical lecture capture staff,
                  faculty, and students in one isolated workspace—turning raw classroom recordings
                  into structured, searchable, non-destructively edited learning material.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/sign-up?mode=institution"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-white hover:bg-primary-dark transition-colors"
                  >
                    <Building2 className="size-4" />
                    Register Institution
                  </Link>
                  <Link
                    href="/join"
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    <KeyRound className="size-4" />
                    Join with Invite / Class Code
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-xl border border-border bg-background p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <span className="text-xs font-semibold text-foreground">
                      Platform Boundaries
                    </span>
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#16A36A]">
                      Row-Level Security
                    </span>
                  </div>
                  <ul className="space-y-3 text-xs text-muted-foreground">
                    <li className="flex items-start gap-2.5">
                      <Lock className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>
                        <strong className="text-foreground">Multi-institution isolation:</strong> Every
                        table is scoped by <code className="font-mono">institution_id</code> and
                        enforced in Postgres RLS.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <UploadCloud className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>
                        <strong className="text-foreground">Direct-to-R2 multipart uploads:</strong>{" "}
                        Lecture videos never pass through the web server; playback uses 15-minute
                        signed URLs.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Scissors className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>
                        <strong className="text-foreground">Teacher-approved AI:</strong> Silence
                        cuts, summaries, and quiz drafts remain <code className="font-mono">draft</code>{" "}
                        until a teacher approves.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight">
              From Physical Lecture to Student Playback
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              One original recording object in Cloudflare R2, isolated per-teacher editing drafts,
              and zero-duplication reference publishing.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-lg border border-border bg-card p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary">
                      {item.step}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {item.actor}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Roles */}
        <section id="roles" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight">
                Five Distinct Roles, One Connected Institution
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Teachers and recording staff join via admin-issued invite codes; students enroll
                into one or multiple classrooms using rotatable class join codes.
              </p>
            </div>

            <div className="mt-8 overflow-hidden rounded-lg border border-border">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Responsibilities &amp; Guardrails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-background">
                  {ROLES.map((r) => (
                    <tr key={r.role}>
                      <td className="px-4 py-3.5 font-semibold text-foreground whitespace-nowrap">
                        {r.role}
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground whitespace-nowrap">
                        {r.scope}
                      </td>
                      <td className="px-4 py-3.5 text-xs leading-relaxed text-muted-foreground">
                        {r.capabilities}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section id="architecture" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-6">
              <ShieldCheck className="size-5 text-primary" />
              <h3 className="mt-3 text-sm font-semibold">Append-Only Audit Trail</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Every recording submission, acceptance, rejection, publication, GFM change, and
                invite event is written to <code className="font-mono">audit_logs</code> with no
                update or delete policies.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <KeyRound className="size-5 text-primary" />
              <h3 className="mt-3 text-sm font-semibold">Scoped Invite &amp; Class Codes</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Cryptographic invite codes bind staff to a specific institution and role, while
                rate-limited classroom codes verify institution boundaries before enrollment.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-6">
              <GraduationCap className="size-5 text-primary" />
              <h3 className="mt-3 text-sm font-semibold">Courses Optional by Design</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Classrooms, recordings, announcements, assignments, quizzes, and QR attendance
                all operate independently—no course wrapper required.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:px-6">
          <span>Classefy · Smart Classroom &amp; Academic Management Platform</span>
          <div className="flex items-center gap-4">
            <Link href="/sign-up" className="hover:text-foreground">Create Institution</Link>
            <Link href="/join" className="hover:text-foreground">Join with Code</Link>
            <Link href="/sign-in" className="hover:text-foreground">Sign in</Link>
            <Link href="/dev/components" className="hover:text-foreground">UI Kit</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
