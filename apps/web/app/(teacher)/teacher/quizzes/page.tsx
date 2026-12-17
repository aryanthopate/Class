"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, HelpCircle, ListPlus, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface QuizQuestionItem {
  id: string;
  prompt: string;
  marks: number;
  options: Array<{ id: string; label: string; is_correct: boolean }>;
}

export default function TeacherQuizzesPage() {
  const { toast } = useToast();
  const [quizzes, setQuizzes] = useState<Array<{ id: string; title: string; classroom: string; duration: number; marks: number; published: boolean; questionCount: number }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [duration, setDuration] = useState("20");

  const [manageQuiz, setManageQuiz] = useState<{ id: string; title: string } | null>(null);
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [qPrompt, setQPrompt] = useState("");
  const [qMarks, setQMarks] = useState("5");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctIdx, setCorrectIdx] = useState(0);
  const [savingQ, setSavingQ] = useState(false);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: list }, { data: cls }] = await Promise.all([
      supabase
        .from("quizzes")
        .select("id, title, duration_minutes, total_marks, is_published, classrooms(name), quiz_questions(id)")
        .eq("created_by", userData.user.id)
        .order("created_at", { ascending: false }),
      supabase.from("classrooms").select("id, name").order("name"),
    ]);

    setClassrooms(cls ?? []);
    if (!classroomId && cls?.[0]) setClassroomId(cls[0].id);

    setQuizzes(
      (list ?? []).map((q) => {
        const c = Array.isArray(q.classrooms) ? q.classrooms[0] : q.classrooms;
        const qs = Array.isArray(q.quiz_questions) ? q.quiz_questions : [];
        return {
          id: q.id,
          title: q.title,
          classroom: c?.name ?? "Classroom",
          duration: q.duration_minutes,
          marks: Number(q.total_marks),
          published: q.is_published,
          questionCount: qs.length,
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

    const { data: created, error } = await supabase
      .from("quizzes")
      .insert({
        institution_id: prof.institution_id,
        classroom_id: classroomId,
        created_by: userData.user.id,
        title: title.trim(),
        duration_minutes: Number(duration) || 20,
        total_marks: 10,
        max_attempts: 3,
        is_published: true,
      })
      .select("id, title")
      .single();

    if (error || !created) {
      toast({ title: "Failed", description: error?.message ?? "Error", tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    toast({ title: "Quiz created — now add MCQ questions", tone: "success" });
    await load();
    await openQuestionManager(created.id, created.title);
  };

  const openQuestionManager = async (quizId: string, quizTitle: string) => {
    setManageQuiz({ id: quizId, title: quizTitle });
    const supabase = createClient();
    const { data } = await supabase
      .from("quiz_questions")
      .select("id, prompt, marks, quiz_options(id, label, is_correct, sort_order)")
      .eq("quiz_id", quizId)
      .order("sort_order", { ascending: true });

    setQuestions(
      (data ?? []).map((q) => ({
        id: q.id,
        prompt: q.prompt,
        marks: Number(q.marks),
        options: Array.isArray(q.quiz_options) ? q.quiz_options : [],
      }))
    );
  };

  const handleAddQuestion = async () => {
    if (!manageQuiz || !qPrompt.trim()) return;
    const opts = [optA.trim(), optB.trim(), optC.trim(), optD.trim()].filter(Boolean);
    if (opts.length < 2) {
      toast({ title: "Enter at least 2 options", tone: "error" });
      return;
    }
    setSavingQ(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in");
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) throw new Error("Profile not found");

      const marksVal = Number(qMarks) || 5;
      const { data: qRow, error: qErr } = await supabase
        .from("quiz_questions")
        .insert({
          institution_id: prof.institution_id,
          quiz_id: manageQuiz.id,
          question_type: "mcq",
          prompt: qPrompt.trim(),
          marks: marksVal,
          sort_order: questions.length,
        })
        .select("id")
        .single();

      if (qErr || !qRow) throw qErr ?? new Error("Failed to add question");

      const optionRows = opts.map((label, idx) => ({
        institution_id: prof.institution_id,
        question_id: qRow.id,
        label,
        is_correct: idx === correctIdx,
        sort_order: idx,
      }));
      const { error: oErr } = await supabase.from("quiz_options").insert(optionRows);
      if (oErr) throw oErr;

      const nextTotal = questions.reduce((sum, q) => sum + q.marks, 0) + marksVal;
      await supabase.from("quizzes").update({ total_marks: nextTotal }).eq("id", manageQuiz.id);

      setQPrompt("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setCorrectIdx(0);
      toast({ title: "Question added to quiz", tone: "success" });
      await openQuestionManager(manageQuiz.id, manageQuiz.title);
      await load();
    } catch (err) {
      toast({ title: "Failed to add question", description: err instanceof Error ? err.message : "Error", tone: "error" });
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteQuiz = async (id: string, quizTitle: string) => {
    const supabase = createClient();
    const { error } = await supabase.from("quizzes").delete().eq("id", id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, tone: "error" });
      return;
    }
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
    toast({ title: "Quiz deleted", description: quizTitle, tone: "info" });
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
                    {q.classroom} · {q.duration}m · {q.marks} marks · {q.questionCount} question(s)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={q.published ? "published" : "draft"} />
                <Button size="xs" variant="outline" onClick={() => void openQuestionManager(q.id, q.title)}>
                  <ListPlus className="size-3.5" />
                  Questions ({q.questionCount})
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-[#DC5353] hover:text-[#DC5353]"
                  onClick={() => void handleDeleteQuiz(q.id, q.title)}
                  title="Delete quiz"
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

      <Modal
        open={Boolean(manageQuiz)}
        onClose={() => setManageQuiz(null)}
        title={`Questions · ${manageQuiz?.title ?? ""}`}
        description="Add multiple-choice questions. Student attempts are auto-graded server-side."
        footer={
          <Button variant="outline" size="sm" onClick={() => setManageQuiz(null)}>Done</Button>
        }
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto text-xs">
          {questions.length > 0 && (
            <div className="space-y-2">
              {questions.map((q, idx) => (
                <div key={q.id} className="rounded-md border border-border bg-background/60 p-3">
                  <p className="font-semibold">
                    Q{idx + 1}. {q.prompt} <span className="text-muted-foreground">({q.marks}m)</span>
                  </p>
                  <ul className="mt-1.5 space-y-1 text-[11px]">
                    {q.options.map((o) => (
                      <li key={o.id} className={o.is_correct ? "font-semibold text-[#16A36A]" : "text-muted-foreground"}>
                        {o.is_correct ? "✓ " : "• "}{o.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5 rounded-lg border border-border bg-card p-3">
            <p className="font-semibold text-foreground">Add MCQ Question</p>
            <input
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              placeholder="Question prompt (e.g., What is the time complexity of BST search in average case?)"
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            />
            <div className="grid grid-cols-2 gap-2">
              <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="h-8 rounded-md border border-input bg-background px-2.5" />
              <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="h-8 rounded-md border border-input bg-background px-2.5" />
              <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="h-8 rounded-md border border-input bg-background px-2.5" />
              <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="h-8 rounded-md border border-input bg-background px-2.5" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Correct Option</label>
                <select value={correctIdx} onChange={(e) => setCorrectIdx(Number(e.target.value))} className="h-8 w-full rounded-md border border-input bg-background px-2">
                  <option value={0}>Option A</option>
                  <option value={1}>Option B</option>
                  <option value={2}>Option C</option>
                  <option value={3}>Option D</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Marks</label>
                <input type="number" value={qMarks} onChange={(e) => setQMarks(e.target.value)} className="h-8 w-full rounded-md border border-input bg-background px-2" />
              </div>
            </div>
            <Button size="xs" disabled={savingQ || !qPrompt.trim()} onClick={() => void handleAddQuestion()}>
              <CheckCircle2 className="size-3.5" />
              {savingQ ? "Adding..." : "Add Question"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
