import { Calendar } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";

export default function StudentCalendarPage() {
  const events = [
    { id: "1", title: "CS201 Lecture — Room 101", date: "Today, 09:00 – 10:00", type: "lecture" },
    { id: "2", title: "Assignment 1 Due", date: "2026-11-28, 23:59", type: "assignment" },
    { id: "3", title: "Quiz 1: Trees & Complexity", date: "2026-11-30, 10:00", type: "quiz" },
  ];

  return (
    <div>
      <PageHeader
        title="Academic Calendar"
        description="Upcoming lectures, assignment deadlines, quizzes, and live sessions."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Calendar" }]}
      />
      <div className="space-y-3">
        {events.map((ev) => (
          <div key={ev.id} className="flex items-center justify-between rounded-lg border border-border bg-card p-4 text-xs">
            <div className="flex items-center gap-3">
              <Calendar className="size-4 text-primary" />
              <div>
                <p className="font-semibold text-foreground">{ev.title}</p>
                <p className="text-muted-foreground">{ev.date}</p>
              </div>
            </div>
            <StatusBadge tone="indigo" label={ev.type} />
          </div>
        ))}
      </div>
    </div>
  );
}
