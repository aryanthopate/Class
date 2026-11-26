"use client";

import { useEffect, useState } from "react";
import { CheckSquare, Clock } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface QuizRow {
  id: string;
  title: string;
  duration_minutes: number;
  total_marks: number;
}

interface QuestionItem {
  id: string;
  prompt: string;
  marks: number;
  quiz_options: Array<{ id: string; label: string }>;
}

export default function StudentQuizzesPage() {
  const { toast } = useToast();
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [lastScore, setLastScore] = useState<number | null>(null);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function load() {
      const { data } = await supabase
        .from("quizzes")
        .select("id, title, duration_minutes, total_marks")
        .eq("is_published", true)
        .order("created_at", { ascending: false });
      setQuizzes(data ?? []);
    }
    void load();
  }, []);

  const startQuiz = async (quizId: string) => {
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sign in first.");

      const res = await apiFetch<{
        attempt: { id: string };
        questions: QuestionItem[];
      }>(`/api/quizzes/${quizId}/attempt`, { method: "POST", token });

      setAttemptId(res.attempt.id);
      setQuestions(res.questions);
      setAnswers({});
      setLastScore(null);
    } catch (err) {
      toast({ title: "Cannot start quiz", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const submitQuiz = async () => {
    if (!attemptId) return;
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const payload = {
        answers: questions.map((q) => ({
          questionId: q.id,
          selectedOptionIds: answers[q.id] ?? [],
        })),
      };

      const res = await apiFetch<{ score: number }>(
        `/api/quizzes/attempts/${attemptId}/submit`,
        { method: "POST", token, body: JSON.stringify(payload) }
      );

      setLastScore(res.score);
      setAttemptId(null);
      toast({ title: `Quiz submitted · Score: ${res.score}`, tone: "success" });
    } catch (err) {
      toast({ title: "Submit failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  return (
    <div>
      <PageHeader
        title="Quizzes"
        description="Server-timed assessments. Answers and explanations appear only when allowed by your teacher."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Quizzes" }]}
      />

      {lastScore !== null && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          Quiz submitted successfully! Recorded score: <strong>{lastScore}</strong>.
        </div>
      )}

      {!attemptId ? (
        quizzes.length === 0 ? (
          <EmptyState title="No published quizzes yet" />
        ) : (
          <div className="space-y-3">
            {quizzes.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-5 text-xs">
                <div>
                  <h3 className="text-sm font-semibold">{q.title}</h3>
                  <p className="mt-1 text-muted-foreground">
                    {q.duration_minutes} minutes · {q.total_marks} marks
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status="published" />
                  <Button size="sm" onClick={() => void startQuiz(q.id)}>
                    <CheckSquare className="size-4" />
                    Start Attempt
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="max-w-2xl space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 text-xs">
            <span className="font-semibold">{questions.length} Question(s)</span>
            <span className="inline-flex items-center gap-1 font-mono text-primary">
              <Clock className="size-3.5" />
              Server Timer Active
            </span>
          </div>

          {questions.map((q, idx) => (
            <div key={q.id} className="rounded-lg border border-border bg-card p-5 space-y-3">
              <p className="text-sm font-medium">
                {idx + 1}. {q.prompt} ({q.marks}m)
              </p>
              <div className="space-y-2 text-xs">
                {q.quiz_options.map((opt) => {
                  const selected = (answers[q.id] ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: [opt.id] }))}
                      className={`w-full rounded-md border px-3 py-2 text-left ${
                        selected ? "border-primary bg-secondary text-primary-dark font-medium" : "border-border hover:bg-muted/50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end">
            <Button size="sm" onClick={() => void submitQuiz()}>Submit Quiz</Button>
          </div>
        </div>
      )}
    </div>
  );
}
