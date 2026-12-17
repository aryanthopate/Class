"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye, FileText, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface SubmissionRow {
  id: string;
  studentName: string;
  studentEmail: string;
  textAnswer: string;
  submittedAt: string;
  marks: string;
  feedback: string;
}

export default function TeacherAssignmentsPage() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<Array<{ id: string; title: string; classroom: string; due: string; published: boolean; maxMarks: number }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [classroomId, setClassroomId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");

  const [reviewAssignment, setReviewAssignment] = useState<{ id: string; title: string; maxMarks: number } | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [savingGradeId, setSavingGradeId] = useState<string | null>(null);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: sa }] = await Promise.all([
      supabase
        .from("assignments")
        .select("id, title, due_at, is_published, max_marks, classrooms(name)")
        .eq("created_by", userData.user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("subject_assignments")
        .select("classroom_id, classrooms(id, name)")
        .eq("teacher_id", userData.user.id),
    ]);

    const clsList: Array<{ id: string; name: string }> = [];
    const seen = new Set<string>();
    for (const row of sa ?? []) {
      const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        clsList.push({ id: c.id, name: c.name });
      }
    }
    setClassrooms(clsList);
    if (!classroomId && clsList[0]) setClassroomId(clsList[0].id);

    setAssignments(
      (list ?? []).map((a) => {
        const c = Array.isArray(a.classrooms) ? a.classrooms[0] : a.classrooms;
        return {
          id: a.id,
          title: a.title,
          classroom: c?.name ?? "—",
          due: a.due_at ? a.due_at.slice(0, 10) : "No due date",
          published: a.is_published,
          maxMarks: Number(a.max_marks ?? 100),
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

    const { error } = await supabase.from("assignments").insert({
      institution_id: prof.institution_id,
      classroom_id: classroomId,
      created_by: userData.user.id,
      title: title.trim(),
      instructions: instructions.trim() || null,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      is_published: true,
    });
    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    setInstructions("");
    toast({ title: "Assignment published", tone: "success" });
    void load();
  };

  const openSubmissions = async (a: { id: string; title: string; maxMarks: number }) => {
    setReviewAssignment(a);
    setLoadingSubs(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("assignment_submissions")
        .select("id, text_answer, submitted_at, marks_obtained, feedback, profiles!assignment_submissions_student_id_fkey(full_name, email)")
        .eq("assignment_id", a.id)
        .order("submitted_at", { ascending: false });

      if (error) throw error;
      setSubmissions(
        (data ?? []).map((s) => {
          const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
          return {
            id: s.id,
            studentName: p?.full_name ?? "Student",
            studentEmail: p?.email ?? "",
            textAnswer: s.text_answer ?? "",
            submittedAt: s.submitted_at ? new Date(s.submitted_at).toLocaleString() : "",
            marks: s.marks_obtained !== null && s.marks_obtained !== undefined ? String(s.marks_obtained) : "",
            feedback: s.feedback ?? "",
          };
        })
      );
    } catch (err) {
      toast({ title: "Failed to load submissions", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setLoadingSubs(false);
    }
  };

  const saveGrade = async (sub: SubmissionRow) => {
    if (savingGradeId) return;
    setSavingGradeId(sub.id);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      const numericMarks = sub.marks.trim() === "" ? null : Number(sub.marks);
      const { error } = await supabase
        .from("assignment_submissions")
        .update({
          marks_obtained: numericMarks,
          feedback: sub.feedback.trim() || null,
          graded_by: userData.user?.id ?? null,
          graded_at: new Date().toISOString(),
        })
        .eq("id", sub.id);

      if (error) throw error;
      toast({ title: `Graded ${sub.studentName}`, tone: "success" });
    } catch (err) {
      toast({ title: "Grade failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setSavingGradeId(null);
    }
  };

  const handleDeleteAssignment = async (id: string, assignmentTitle: string) => {
    const supabase = createClient();
    const { error } = await supabase.from("assignments").delete().eq("id", id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, tone: "error" });
      return;
    }
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    toast({ title: "Assignment deleted", description: assignmentTitle, tone: "info" });
  };

  return (
    <div>
      <PageHeader
        title="Assignments"
        description="Create assignments, review student submissions, grade, and return feedback."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Assignments" }]}
        actions={
          <Button size="sm" disabled={classrooms.length === 0} onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            New Assignment
          </Button>
        }
      />

      {assignments.length === 0 ? (
        <EmptyState title="No assignments yet" />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <FileText className="size-4 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{a.title}</p>
                  <p className="text-muted-foreground">{a.classroom} · Due {a.due}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.published ? "published" : "draft"} />
                <Button size="xs" variant="outline" onClick={() => void openSubmissions(a)}>
                  <Eye className="size-3.5" />
                  Submissions
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-[#DC5353] hover:text-[#DC5353]"
                  onClick={() => void handleDeleteAssignment(a.id, a.title)}
                  title="Delete assignment"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Assignment"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleCreate()}>Publish</Button>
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
            <label className="mb-1 block font-medium">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Due Date</label>
            <input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Instructions</label>
            <textarea rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full rounded-md border border-input bg-background p-3" />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(reviewAssignment)}
        onClose={() => setReviewAssignment(null)}
        title={`Submissions · ${reviewAssignment?.title ?? ""}`}
        description={`Review student answers and assign marks (out of ${reviewAssignment?.maxMarks ?? 100}).`}
        footer={
          <Button variant="outline" size="sm" onClick={() => setReviewAssignment(null)}>
            Close
          </Button>
        }
      >
        <div className="max-h-[60vh] space-y-3 overflow-y-auto text-xs">
          {loadingSubs ? (
            <p className="text-muted-foreground">Loading submissions...</p>
          ) : submissions.length === 0 ? (
            <p className="text-muted-foreground">No student submissions yet.</p>
          ) : (
            submissions.map((sub) => (
              <div key={sub.id} className="space-y-2 rounded-lg border border-border bg-background/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">{sub.studentName}</p>
                    <p className="text-[11px] text-muted-foreground">{sub.studentEmail} · {sub.submittedAt}</p>
                  </div>
                </div>
                <div className="rounded-md border border-border bg-card p-2.5 text-foreground whitespace-pre-wrap">
                  {sub.textAnswer || "(No text answer)"}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="number"
                    placeholder={`Marks / ${reviewAssignment?.maxMarks ?? 100}`}
                    value={sub.marks}
                    onChange={(e) =>
                      setSubmissions((prev) =>
                        prev.map((x) => (x.id === sub.id ? { ...x, marks: e.target.value } : x))
                      )
                    }
                    className="h-8 rounded-md border border-input bg-background px-2"
                  />
                  <input
                    type="text"
                    placeholder="Feedback (optional)"
                    value={sub.feedback}
                    onChange={(e) =>
                      setSubmissions((prev) =>
                        prev.map((x) => (x.id === sub.id ? { ...x, feedback: e.target.value } : x))
                      )
                    }
                    className="h-8 rounded-md border border-input bg-background px-2 sm:col-span-2"
                  />
                </div>
                <Button
                  size="xs"
                  disabled={savingGradeId === sub.id}
                  onClick={() => void saveGrade(sub)}
                >
                  <CheckCircle2 className="size-3.5" />
                  {savingGradeId === sub.id ? "Saving..." : "Save Grade"}
                </Button>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
