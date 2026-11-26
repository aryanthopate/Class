import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";

export default function GfmAssessmentsPage() {
  const items = [
    { id: "1", title: "Assignment 1: Linked Lists", subject: "CS201", due: "2026-11-28", submissions: "52 / 64" },
    { id: "2", title: "Quiz 1: Trees & Complexity", subject: "CS201", due: "2026-11-30", submissions: "Scheduled" },
  ];
  return (
    <div>
      <PageHeader
        title="Class Assessments · FY-Comp-A"
        description="Read-only overview of assignments and quizzes for your class (owned by subject teachers)."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Assessments" }]}
      />
      <div className="space-y-3">
        {items.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
            <div>
              <p className="font-semibold">{a.title}</p>
              <p className="text-muted-foreground">{a.subject} · Due {a.due}</p>
            </div>
            <StatusBadge tone="primary" label={a.submissions} />
          </div>
        ))}
      </div>
    </div>
  );
}
