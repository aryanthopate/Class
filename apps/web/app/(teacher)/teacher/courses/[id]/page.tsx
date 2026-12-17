"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, FileVideo, FolderPlus, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, SkeletonCard } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface LessonItem {
  id: string;
  title: string;
  notes_md: string | null;
  recordingIds: Array<{ id: string; title: string }>;
}

interface ChapterItem {
  id: string;
  title: string;
  lessons: LessonItem[];
}

interface UnitItem {
  id: string;
  title: string;
  chapters: ChapterItem[];
}

export default function TeacherCourseBuilderPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [courseTitle, setCourseTitle] = useState("Course Curriculum");
  const [courseDesc, setCourseDesc] = useState<string | null>(null);
  const [units, setUnits] = useState<UnitItem[]>([]);

  const [unitOpen, setUnitOpen] = useState(false);
  const [unitTitle, setUnitTitle] = useState("");

  const [chapterUnitId, setChapterUnitId] = useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");

  const [lessonChapterId, setLessonChapterId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonNotes, setLessonNotes] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    try {
      const [{ data: crs }, { data: uRows }, { data: pubs }] = await Promise.all([
        supabase.from("courses").select("id, title, description").eq("id", params.id).single(),
        supabase
          .from("course_units")
          .select("id, title, sort_order, course_chapters(id, title, sort_order, course_lessons(id, title, notes_md, sort_order))")
          .eq("course_id", params.id)
          .order("sort_order"),
        supabase
          .from("recording_publications")
          .select("target_id, recording_id, title, recordings(title)")
          .eq("target_type", "course_lesson")
          .is("unpublished_at", null),
      ]);

      if (crs) {
        setCourseTitle(crs.title);
        setCourseDesc(crs.description);
      }

      const recByLesson = new Map<string, Array<{ id: string; title: string }>>();
      for (const p of pubs ?? []) {
        if (!p.target_id) continue;
        const r = Array.isArray(p.recordings) ? p.recordings[0] : p.recordings;
        const list = recByLesson.get(p.target_id) ?? [];
        list.push({ id: p.recording_id, title: p.title ?? r?.title ?? "Lecture Video" });
        recByLesson.set(p.target_id, list);
      }

      const mappedUnits: UnitItem[] = (uRows ?? []).map((u) => {
        const chList = Array.isArray(u.course_chapters) ? u.course_chapters : [];
        return {
          id: u.id,
          title: u.title,
          chapters: chList.map((ch) => {
            const lList = Array.isArray(ch.course_lessons) ? ch.course_lessons : [];
            return {
              id: ch.id,
              title: ch.title,
              lessons: lList.map((l) => ({
                id: l.id,
                title: l.title,
                notes_md: l.notes_md,
                recordingIds: recByLesson.get(l.id) ?? [],
              })),
            };
          }),
        };
      });
      setUnits(mappedUnits);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const getInstitutionId = async () => {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) throw new Error("Not signed in");
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) throw new Error("Profile not found");
    return { supabase, institutionId: prof.institution_id };
  };

  const handleAddUnit = async () => {
    if (!unitTitle.trim()) return;
    try {
      const { supabase, institutionId } = await getInstitutionId();
      const { error } = await supabase.from("course_units").insert({
        institution_id: institutionId,
        course_id: params.id,
        title: unitTitle.trim(),
        sort_order: units.length,
      });
      if (error) throw error;
      setUnitOpen(false);
      setUnitTitle("");
      toast({ title: "Unit added", tone: "success" });
      await load();
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const handleAddChapter = async () => {
    if (!chapterUnitId || !chapterTitle.trim()) return;
    try {
      const { supabase, institutionId } = await getInstitutionId();
      const { error } = await supabase.from("course_chapters").insert({
        institution_id: institutionId,
        unit_id: chapterUnitId,
        title: chapterTitle.trim(),
      });
      if (error) throw error;
      setChapterUnitId(null);
      setChapterTitle("");
      toast({ title: "Chapter added", tone: "success" });
      await load();
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const handleAddLesson = async () => {
    if (!lessonChapterId || !lessonTitle.trim()) return;
    try {
      const { supabase, institutionId } = await getInstitutionId();
      const { error } = await supabase.from("course_lessons").insert({
        institution_id: institutionId,
        chapter_id: lessonChapterId,
        title: lessonTitle.trim(),
        notes_md: lessonNotes.trim() || null,
        is_published: true,
      });
      if (error) throw error;
      setLessonChapterId(null);
      setLessonTitle("");
      setLessonNotes("");
      toast({ title: "Lesson added & published", tone: "success" });
      await load();
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    const supabase = createClient();
    const { error } = await supabase.from("course_lessons").delete().eq("id", lessonId);
    if (error) {
      toast({ title: "Delete failed", description: error.message, tone: "error" });
      return;
    }
    toast({ title: "Lesson deleted", tone: "info" });
    await load();
  };

  if (loading) return <SkeletonCard />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={courseTitle}
        description={courseDesc ?? "Build Units, Chapters, and Lessons. Link lecture recordings from AI Video Studio."}
        breadcrumbs={[
          { label: "Teacher", href: "/teacher/dashboard" },
          { label: "Courses", href: "/teacher/courses" },
          { label: courseTitle },
        ]}
        actions={
          <div className="flex gap-2">
            <Link href="/teacher/studio">
              <Button variant="outline" size="sm">
                <FileVideo className="size-4" />
                Attach from Studio
              </Button>
            </Link>
            <Button size="sm" onClick={() => setUnitOpen(true)}>
              <FolderPlus className="size-4" />
              Add Unit
            </Button>
          </div>
        }
      />

      {units.length === 0 ? (
        <EmptyState
          title="No units yet"
          description="Add a Unit, then create Chapters and Lessons so students can follow this course."
          action={
            <Button size="sm" onClick={() => setUnitOpen(true)}>
              <Plus className="size-4" />
              Add First Unit
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {units.map((u, uIdx) => (
            <div key={u.id} className="rounded-lg border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">
                  {/^unit\s+\d+/i.test(u.title) ? u.title : `Unit ${uIdx + 1}: ${u.title}`}
                </h2>
                <Button size="xs" variant="outline" onClick={() => setChapterUnitId(u.id)}>
                  <Plus className="size-3.5" />
                  Add Chapter
                </Button>
              </div>

              {u.chapters.length === 0 ? (
                <p className="text-xs text-muted-foreground">No chapters in this unit yet.</p>
              ) : (
                <div className="space-y-3 pl-3 border-l-2 border-border">
                  {u.chapters.map((ch) => (
                    <div key={ch.id} className="rounded-md border border-border bg-background/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold">{ch.title}</h3>
                        <Button size="xs" variant="outline" onClick={() => setLessonChapterId(ch.id)}>
                          <Plus className="size-3" />
                          Add Lesson
                        </Button>
                      </div>

                      {ch.lessons.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No lessons in this chapter yet.</p>
                      ) : (
                        <ul className="space-y-2">
                          {ch.lessons.map((l) => (
                            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <BookOpen className="size-3.5 text-primary" />
                                  <span className="font-medium">{l.title}</span>
                                  {l.recordingIds.length > 0 && (
                                    <StatusBadge tone="success" label={`${l.recordingIds.length} video(s)`} />
                                  )}
                                </div>
                                {l.notes_md && (
                                  <p className="mt-1 text-[11px] text-muted-foreground line-clamp-1">{l.notes_md}</p>
                                )}
                              </div>
                              <Button
                                size="xs"
                                variant="ghost"
                                className="text-[#DC5353] hover:text-[#DC5353]"
                                onClick={() => void handleDeleteLesson(l.id)}
                                title="Delete lesson"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={unitOpen}
        onClose={() => setUnitOpen(false)}
        title="Add Course Unit"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setUnitOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleAddUnit()}>Add Unit</Button>
          </>
        }
      >
        <div className="text-xs">
          <label className="mb-1 block font-medium">Unit Title</label>
          <input value={unitTitle} onChange={(e) => setUnitTitle(e.target.value)} placeholder="e.g., Unit 1: Trees & Graphs" className="h-9 w-full rounded-md border border-input bg-background px-3" />
        </div>
      </Modal>

      <Modal
        open={Boolean(chapterUnitId)}
        onClose={() => setChapterUnitId(null)}
        title="Add Chapter"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setChapterUnitId(null)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleAddChapter()}>Add Chapter</Button>
          </>
        }
      >
        <div className="text-xs">
          <label className="mb-1 block font-medium">Chapter Title</label>
          <input value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)} placeholder="e.g., Binary Search Trees" className="h-9 w-full rounded-md border border-input bg-background px-3" />
        </div>
      </Modal>

      <Modal
        open={Boolean(lessonChapterId)}
        onClose={() => setLessonChapterId(null)}
        title="Add Lesson"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setLessonChapterId(null)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleAddLesson()}>Add Lesson</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Lesson Title</label>
            <input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="e.g., Lecture 1: Tree Traversals" className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Lesson Notes (optional)</label>
            <textarea rows={3} value={lessonNotes} onChange={(e) => setLessonNotes(e.target.value)} placeholder="Key takeaways or reading notes..." className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
