import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getServiceSupabaseClient } from "../services/supabase.js";

const submitAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      selectedOptionIds: z.array(z.string().uuid()).optional(),
      textAnswer: z.string().max(5000).optional(),
    })
  ),
});

export async function quizRoutes(app: FastifyInstance) {
  app.post(
    "/api/quizzes/:quizId/attempt",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "student") {
        return reply.code(403).send({ error: "Only students can start quiz attempts." });
      }

      const { quizId } = z.object({ quizId: z.string().uuid() }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: quiz } = await supabase
        .from("quizzes")
        .select("id, institution_id, classroom_id, duration_minutes, max_attempts, is_published, starts_at, ends_at")
        .eq("id", quizId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!quiz || !quiz.is_published) {
        return reply.code(404).send({ error: "Published quiz not found." });
      }

      const { data: member } = await supabase
        .from("classroom_members")
        .select("id")
        .eq("classroom_id", quiz.classroom_id)
        .eq("student_id", profile.id)
        .maybeSingle();

      if (!member) {
        return reply.code(403).send({ error: "You are not enrolled in this classroom." });
      }

      const { data: existingInProgress } = await supabase
        .from("quiz_attempts")
        .select("id, attempt_number, started_at, expires_at")
        .eq("quiz_id", quiz.id)
        .eq("student_id", profile.id)
        .eq("status", "in_progress")
        .gt("expires_at", new Date().toISOString())
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingInProgress) {
        const { data: questions } = await supabase
          .from("quiz_questions")
          .select("id, question_type, prompt, marks, sort_order, quiz_options(id, label, sort_order)")
          .eq("quiz_id", quiz.id)
          .order("sort_order", { ascending: true });
        return { attempt: existingInProgress, questions: questions ?? [] };
      }

      const { count } = await supabase
        .from("quiz_attempts")
        .select("id", { count: "exact", head: true })
        .eq("quiz_id", quiz.id)
        .eq("student_id", profile.id);

      const attemptNumber = (count ?? 0) + 1;
      if (attemptNumber > quiz.max_attempts) {
        return reply.code(400).send({ error: "Maximum attempts reached for this quiz." });
      }

      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + quiz.duration_minutes * 60_000);

      const { data: attempt, error } = await supabase
        .from("quiz_attempts")
        .insert({
          institution_id: profile.institution_id,
          quiz_id: quiz.id,
          student_id: profile.id,
          attempt_number: attemptNumber,
          started_at: startedAt.toISOString(),
          expires_at: expiresAt.toISOString(),
          status: "in_progress",
        })
        .select("id, attempt_number, started_at, expires_at")
        .single();

      if (error || !attempt) {
        return reply.code(500).send({ error: error?.message ?? "Failed to start attempt" });
      }

      // Return questions WITHOUT is_correct flags
      const { data: questions } = await supabase
        .from("quiz_questions")
        .select("id, question_type, prompt, marks, sort_order, quiz_options(id, label, sort_order)")
        .eq("quiz_id", quiz.id)
        .order("sort_order", { ascending: true });

      return { attempt, questions: questions ?? [] };
    }
  );

  app.post(
    "/api/quizzes/attempts/:attemptId/submit",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { attemptId } = z.object({ attemptId: z.string().uuid() }).parse(request.params);
      const input = submitAttemptSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: attempt } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_id, student_id, expires_at, status, quizzes(negative_marking)")
        .eq("id", attemptId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!attempt || attempt.student_id !== profile.id) {
        return reply.code(403).send({ error: "Attempt not found or not owned by caller." });
      }

      if (attempt.status !== "in_progress") {
        return reply.code(400).send({ error: "Attempt already submitted." });
      }

      // Server-enforced timer (30s network grace)
      if (Date.now() > new Date(attempt.expires_at).getTime() + 30_000) {
        return reply.code(400).send({ error: "Quiz timer expired on server." });
      }

      const { data: questions } = await supabase
        .from("quiz_questions")
        .select("id, question_type, marks, quiz_options(id, is_correct)")
        .eq("quiz_id", attempt.quiz_id);

      const negMark =
        Number(
          (Array.isArray(attempt.quizzes) ? attempt.quizzes[0] : attempt.quizzes)?.negative_marking ?? 0
        );

      let totalScore = 0;
      const answerRows = input.answers.map((ans) => {
        const q = (questions ?? []).find((item) => item.id === ans.questionId);
        let marksAwarded: number | null = null;

        if (q && (q.question_type === "mcq" || q.question_type === "true_false" || q.question_type === "multi_select")) {
          const correctIds = (q.quiz_options ?? [])
            .filter((o: { is_correct: boolean }) => o.is_correct)
            .map((o: { id: string }) => o.id)
            .sort();
          const chosenIds = [...(ans.selectedOptionIds ?? [])].sort();
          const isExact =
            correctIds.length === chosenIds.length &&
            correctIds.every((id: string, idx: number) => id === chosenIds[idx]);
          marksAwarded = isExact ? Number(q.marks) : chosenIds.length > 0 ? -negMark : 0;
          totalScore += marksAwarded;
        }

        return {
          institution_id: profile.institution_id,
          attempt_id: attempt.id,
          question_id: ans.questionId,
          selected_option_ids: ans.selectedOptionIds ?? [],
          text_answer: ans.textAnswer ?? null,
          marks_awarded: marksAwarded,
        };
      });

      if (answerRows.length > 0) {
        await supabase.from("quiz_answers").upsert(answerRows, { onConflict: "attempt_id,question_id" });
      }

      const finalScore = Math.max(0, Number(totalScore.toFixed(2)));
      await supabase
        .from("quiz_attempts")
        .update({
          status: "submitted",
          submitted_at: new Date().toISOString(),
          score: finalScore,
        })
        .eq("id", attempt.id);

      return { status: "submitted", score: finalScore };
    }
  );
}
