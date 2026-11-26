"use client";

import { useEffect, useState } from "react";
import { HelpCircle, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherQuizzesPage() {
  const { toast } = useToast();
  const [quizzes, setQuizzes] = useState<Array<{ id: string; title: string; classroom: string; duration: number; marks: number; published: boolean }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [duration, setDuration] = useState("20");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: cls }] = await Promise.all([
      supabase
        .from("quizzes")
        .select("id, title, duration_minutes, total_marks, is_published, classrooms(name)")
        .eq("created_by", userData.user.id)
        .order("created_at", { ascending: false }),
      supabase.from("classrooms").select("id, name").order("name"),
    ]);

    setClassrooms(cls ?? []);
    if (!classroomId && cls?.[0]) setClassroomId(cls[0].id);

    setQuizzes(
      (list ?? []).map((q) => {
        const c = Array.isArray(q.classrooms) ? q.classrooms[0] : q.classrooms;
        return {
          id: q.id,
          title: q.title,
          classroom: c?.name ?? "Classroom",
          duration: q.duration_minutes,
          marks: Number(q.total_marks),
          published: q.is_published,
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    if (!title.trim() || !classroomId) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const { error } = await supabase.from("quizzes").insert({
      institution_id: prof.institution_id,
      classroom_id: classroomId,
      created_by: userData.user.id,
      title: title.trim(),
      duration_minutes: Number(duration) || 20,
      total_marks: 10,
      is_published: true,
    });
    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    toast({ title: "Quiz created & published", tone: "success" });
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Quizzes & Question Bank"
        description="Independent of courses. Server-timed assessments with objective auto-grading."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Quizzes" }]}
        actions={
          <Button size="sm" disabled={classrooms.length === 0} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Quiz
          </Button>
        }
      />

      {quizzes.length === 0 ? (
        <EmptyState title="No quizzes created yet" />
      ) : (
        <div className="space-y-3">
          {quizzes.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <HelpCircle className="size-4 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{q.title}</p>
                  <p className="text-muted-foreground">
                    {q.classroom} · {q.duration}m · {q.marks} marks
                  </p>
                </div>
              </div>
              <StatusBadge status={q.published ? "published" : "draft"} />
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Quiz"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleCreate()}>Create Quiz</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Classroom</label>
            <select value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Quiz Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Duration (minutes)</label>
            <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
