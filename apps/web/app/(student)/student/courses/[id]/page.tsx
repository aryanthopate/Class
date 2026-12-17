"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, CheckCircle2, Circle, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, SkeletonCard } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface LessonView {
  id: string;
  title: string;
  notes_md: string | null;
  completed: boolean;
  videos: Array<{ recordingId: string; title: string }>;
}

interface ChapterView {
  id: string;
  title: string;
  lessons: LessonView[];
}

interface UnitView {
  id: string;
  title: string;
  chapters: ChapterView[];
}

export default function StudentCourseDetailPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [courseTitle, setCourseTitle] = useState("Course");
  const [courseDesc, setCourseDesc] = useState<string | null>(null);
  const [units, setUnits] = useState<UnitView[]>([]);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    try {
      const [{ data: userData }, { data: sessionData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.auth.getSession(),
      ]);
      const token = sessionData.session?.access_token;

      const [{ data: crs }, { data: uRows }, videoRes, { data: prog }] = await Promise.all([
        supabase.from("courses").select("id, title, description").eq("id", params.id).single(),
        supabase
          .from("course_units")
          .select("id, title, sort_order, course_chapters(id, title, sort_order, course_lessons(id, title, notes_md, is_published, sort_order))")
          .eq("course_id", params.id)
          .order("sort_order"),
        token
          ? apiFetch<{ videos: Array<{ lessonId: string; recordingId: string; title: string }> }>(
              `/api/courses/${params.id}/videos`,
              { token }
            ).catch(() => ({ videos: [] }))
          : Promise.resolve({ videos: [] as Array<{ lessonId: string; recordingId: string; title: string }> }),
        userData.user
          ? supabase
              .from("lesson_progress")
              .select("lesson_id")
              .eq("student_id", userData.user.id)
              .eq("completed", true)
          : Promise.resolve({ data: [] as Array<{ lesson_id: string }> }),
      ]);

      if (crs) {
        setCourseTitle(crs.title);
        setCourseDesc(crs.description);
      }

      const completedSet = new Set((prog ?? []).map((p) => p.lesson_id));
      const recByLesson = new Map<string, Array<{ recordingId: string; title: string }>>();
      for (const v of videoRes.videos ?? []) {
        const list = recByLesson.get(v.lessonId) ?? [];
        list.push({ recordingId: v.recordingId, title: v.title });
        recByLesson.set(v.lessonId, list);
      }

      const mapped: UnitView[] = (uRows ?? []).map((u) => {
        const chs = Array.isArray(u.course_chapters) ? u.course_chapters : [];
        return {
          id: u.id,
          title: u.title,
          chapters: chs.map((ch) => {
            const ls = Array.isArray(ch.course_lessons) ? ch.course_lessons : [];
            return {
              id: ch.id,
              title: ch.title,
              lessons: ls
                .filter((l) => l.is_published)
                .map((l) => ({
                  id: l.id,
                  title: l.title,
                  notes_md: l.notes_md,
                  completed: completedSet.has(l.id),
                  videos: recByLesson.get(l.id) ?? [],
                })),
            };
          }),
        };
      });
      setUnits(mapped);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const toggleLessonComplete = async (lesson: LessonView) => {
    if (togglingId) return;
    setTogglingId(lesson.id);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id")
        .eq("id", userData.user.id)
        .single();
      if (!prof) return;

      const next = !lesson.completed;
      const { error } = await supabase.from("lesson_progress").upsert(
        {
          institution_id: prof.institution_id,
          lesson_id: lesson.id,
          student_id: userData.user.id,
          completed: next,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "lesson_id,student_id" }
      );
      if (error) throw error;

      setUnits((prev) =>
        prev.map((u) => ({
          ...u,
          chapters: u.chapters.map((ch) => ({
            ...ch,
            lessons: ch.lessons.map((l) => (l.id === lesson.id ? { ...l, completed: next } : l)),
          })),
        }))
      );
      toast({ title: next ? "Lesson marked complete" : "Marked incomplete", tone: "success" });
    } catch (err) {
      toast({ title: "Update failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) return <SkeletonCard />;

  const allLessons = units.flatMap((u) => u.chapters.flatMap((ch) => ch.lessons));
  const doneCount = allLessons.filter((l) => l.completed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={courseTitle}
        description={courseDesc ?? "Follow units, chapters, and watch attached lecture recordings."}
        breadcrumbs={[
          { label: "Student", href: "/student/dashboard" },
          { label: "Courses", href: "/student/courses" },
          { label: courseTitle },
        ]}
        actions={
          <StatusBadge
            tone="primary"
            label={`${doneCount} / ${allLessons.length} completed`}
          />
        }
      />

      {units.length === 0 ? (
        <EmptyState
          title="No lessons published in this course yet"
          description="Your teacher will add units, chapters, and lecture videos soon."
        />
      ) : (
        <div className="space-y-5">
          {units.map((u, idx) => (
            <div key={u.id} className="rounded-lg border border-border bg-card p-5 space-y-4">
              <h2 className="text-sm font-semibold">
                {/^unit\s+\d+/i.test(u.title) ? u.title : `Unit ${idx + 1}: ${u.title}`}
              </h2>

              <div className="space-y-3">
                {u.chapters.map((ch) => (
                  <div key={ch.id} className="rounded-md border border-border bg-background/60 p-4 space-y-3">
                    <h3 className="text-xs font-semibold text-foreground">{ch.title}</h3>

                    {ch.lessons.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No published lessons in this chapter.</p>
                    ) : (
                      <ul className="space-y-2.5">
                        {ch.lessons.map((l) => (
                          <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3 text-xs">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <BookOpen className="size-3.5 text-primary" />
                                <span className="font-medium text-foreground">{l.title}</span>
                              </div>
                              {l.notes_md && (
                                <p className="text-[11px] text-muted-foreground">{l.notes_md}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {l.videos.map((v) => (
                                <Link key={v.recordingId} href={`/student/recordings/${v.recordingId}`}>
                                  <Button size="xs">
                                    <PlayCircle className="size-3.5" />
                                    Watch: {v.title}
                                  </Button>
                                </Link>
                              ))}
                              <Button
                                size="xs"
                                variant={l.completed ? "outline" : "secondary"}
                                disabled={togglingId === l.id}
                                onClick={() => void toggleLessonComplete(l)}
                              >
                                {l.completed ? (
                                  <>
                                    <CheckCircle2 className="size-3.5 text-[#16A36A]" />
                                    Completed
                                  </>
                                ) : (
                                  <>
                                    <Circle className="size-3.5" />
                                    Mark Complete
                                  </>
                                )}
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
