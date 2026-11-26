import { BookOpen } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";

export default function StudentCoursesPage() {
  const courses = [
    { id: "1", title: "Data Structures & Algorithms (CS201)", progress: 65, lessons: "12 / 18 lessons" },
  ];

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Structured learning paths (units, chapters, lessons) with progress tracking."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Courses" }]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {courses.map((c) => (
          <div key={c.id} className="rounded-lg border border-border bg-card p-5 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="size-4 text-primary" />
                <h3 className="text-sm font-semibold">{c.title}</h3>
              </div>
              <StatusBadge status="published" />
            </div>
            <p className="text-muted-foreground">{c.lessons}</p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${c.progress}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
