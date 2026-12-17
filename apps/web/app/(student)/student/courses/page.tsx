"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, SkeletonCard } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface StudentCourseRow {
  id: string;
  title: string;
  description: string | null;
  classroom: string;
  totalLessons: number;
  completedLessons: number;
  progress: number;
}

export default function StudentCoursesPage() {
  const [courses, setCourses] = useState<StudentCourseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    async function load() {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const [{ data: crs }, { data: prog }] = await Promise.all([
          supabase
            .from("courses")
            .select(
              "id, title, description, classrooms(name), course_units(course_chapters(course_lessons(id, is_published)))"
            )
            .eq("status", "published")
            .order("created_at", { ascending: false }),
          userData.user
            ? supabase
                .from("lesson_progress")
                .select("lesson_id")
                .eq("student_id", userData.user.id)
                .eq("completed", true)
            : Promise.resolve({ data: [] as Array<{ lesson_id: string }> }),
        ]);

        const completedSet = new Set((prog ?? []).map((p) => p.lesson_id));
        const mapped: StudentCourseRow[] = (crs ?? []).map((c) => {
          const cr = Array.isArray(c.classrooms) ? c.classrooms[0] : c.classrooms;
          const units = Array.isArray(c.course_units) ? c.course_units : [];
          let total = 0;
          let done = 0;
          for (const u of units) {
            const chs = Array.isArray(u.course_chapters) ? u.course_chapters : [];
            for (const ch of chs) {
              const ls = Array.isArray(ch.course_lessons) ? ch.course_lessons : [];
              for (const l of ls) {
                if (l.is_published) {
                  total += 1;
                  if (completedSet.has(l.id)) done += 1;
                }
              }
            }
          }
          const progress = total > 0 ? Math.round((done / total) * 100) : 0;
          return {
            id: c.id,
            title: c.title,
            description: c.description,
            classroom: cr?.name ?? "General",
            totalLessons: total,
            completedLessons: done,
            progress,
          };
        });
        setCourses(mapped);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Structured learning paths (units, chapters, lessons) with progress tracking and lecture videos."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Courses" }]}
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          title="No published courses yet"
          description="Courses published by your teachers will appear here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((c) => (
            <div key={c.id} className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 text-xs">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BookOpen className="size-4 shrink-0 text-primary" />
                    <h3 className="truncate text-sm font-semibold">{c.title}</h3>
                  </div>
                  <StatusBadge status="published" />
                </div>
                {c.description && (
                  <p className="text-muted-foreground line-clamp-2">{c.description}</p>
                )}
                <p className="text-muted-foreground">
                  {c.classroom} · {c.completedLessons} / {c.totalLessons} lessons completed ({c.progress}%)
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${c.progress}%` }} />
                </div>
              </div>
              <Link href={`/student/courses/${c.id}`}>
                <Button size="sm" className="w-full">
                  Open Course
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
