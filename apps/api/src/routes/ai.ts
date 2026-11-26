import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getApiEnv } from "../env.js";
import { generateWithOpenRouterFree } from "../services/ai.js";
import { getR2SignedPlaybackUrl } from "../services/r2.js";
import { getServiceSupabaseClient } from "../services/supabase.js";

const generateRequestSchema = z.object({
  kind: z.enum(["summary", "chapters", "quiz_questions", "revision_notes"]),
  recordingId: z.string().uuid().optional(),
  transcriptText: z.string().min(20).max(40000),
});

const transcribeRequestSchema = z.object({
  recordingId: z.string().uuid(),
  language: z.string().min(2).max(10).default("en"),
});

const askRequestSchema = z.object({
  question: z.string().min(3).max(1000),
  classroomId: z.string().uuid().optional(),
});

const PROMPTS: Record<z.infer<typeof generateRequestSchema>["kind"], string> = {
  summary:
    'Summarize this college lecture clearly into key takeaways, definitions, and concepts. Output JSON: { "summary": string, "keyPoints": string[] }.',
  chapters:
    'Propose logical lecture chapters with timestamps in seconds. Output JSON: { "chapters": [{ "t": number, "title": string }] }.',
  quiz_questions:
    'Draft 5 multiple-choice questions grounded strictly in this lecture transcript. Output JSON: { "questions": [{ "prompt": string, "options": string[], "correctIndex": number, "explanation": string }] }.',
  revision_notes:
    'Create concise student revision notes with bullet points and formulas/definitions from this lecture. Output JSON: { "title": string, "sections": [{ "heading": string, "bullets": string[] }] }.',
};

async function transcribeWithGroq(audioBlob: Blob, language: string): Promise<string> {
  const env = getApiEnv();
  if (!env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY not configured");
  }
  const form = new FormData();
  form.append("file", audioBlob, "lecture.mp4");
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", language);
  form.append("response_format", "verbose_json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Groq Whisper error ${res.status}`);
  }

  const data = (await res.json()) as {
    text?: string;
    segments?: Array<{ start: number; end: number; text: string }>;
  };
  return JSON.stringify(data.segments ?? [{ start: 0, end: 0, text: data.text ?? "" }]);
}

export async function aiRoutes(app: FastifyInstance) {
  app.post(
    "/api/ai/generate",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher" && profile.role !== "admin") {
        return reply
          .code(403)
          .send({ error: "Only teachers or admins can generate AI academic drafts." });
      }

      const input = generateRequestSchema.parse(request.body);

      const result = await generateWithOpenRouterFree({
        systemPrompt:
          "You are an academic assistant for Classefy. Always return valid JSON only, no markdown fences.",
        userPrompt: `${PROMPTS[input.kind]}\n\nTRANSCRIPT:\n${input.transcriptText}`,
      });

      let parsedOutput: unknown = { raw: result.content };
      try {
        const cleaned = result.content.replace(/^```json\s*|\s*```$/g, "").trim();
        parsedOutput = JSON.parse(cleaned);
      } catch {
        // Keep raw fallback so teacher can still review
      }

      const supabase = getServiceSupabaseClient();
      const { data: gen, error } = await supabase
        .from("ai_generations")
        .insert({
          institution_id: profile.institution_id,
          created_by: profile.id,
          kind: input.kind,
          input_ref: input.recordingId ?? null,
          output: parsedOutput,
          model: result.model,
          status: "draft",
        })
        .select("id, kind, output, model, status, created_at")
        .single();

      if (error) {
        return reply.code(500).send({ error: error.message });
      }

      return {
        generation: gen,
        notice: "AI-generated draft. Teacher approval is required before publishing.",
      };
    }
  );

  app.post(
    "/api/ai/transcribe",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher" && profile.role !== "admin") {
        return reply.code(403).send({ error: "Only teachers or admins can trigger transcription." });
      }

      const input = transcribeRequestSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: rec } = await supabase
        .from("recordings")
        .select("id, institution_id, original_object_key")
        .eq("id", input.recordingId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!rec) {
        return reply.code(404).send({ error: "Recording not found" });
      }

      const { data: job } = await supabase
        .from("recording_processing_jobs")
        .insert({
          institution_id: profile.institution_id,
          recording_id: rec.id,
          job_type: "transcribe",
          status: "running",
          progress: 15,
        })
        .select("id")
        .single();

      try {
        const signedUrl = await getR2SignedPlaybackUrl(rec.original_object_key, 300);
        const mediaRes = await fetch(signedUrl);
        if (!mediaRes.ok) {
          throw new Error("Could not fetch media from R2 for transcription");
        }
        const blob = await mediaRes.blob();
        const rawSegments = await transcribeWithGroq(blob, input.language);
        const segments = JSON.parse(rawSegments) as Array<{
          start: number;
          end: number;
          text: string;
        }>;

        await supabase.from("recording_transcripts").upsert(
          {
            institution_id: profile.institution_id,
            recording_id: rec.id,
            language: input.language,
            segments,
          },
          { onConflict: "recording_id,language" }
        );

        if (job) {
          await supabase
            .from("recording_processing_jobs")
            .update({ status: "completed", progress: 100 })
            .eq("id", job.id);
        }

        return { status: "completed", segments };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Transcription failed";
        if (job) {
          await supabase
            .from("recording_processing_jobs")
            .update({ status: "failed", error: msg })
            .eq("id", job.id);
        }
        return reply.code(502).send({ error: msg });
      }
    }
  );

  /**
   * Grounded AI Study Assistant: only retrieves transcripts from classrooms the student belongs to.
   */
  app.post(
    "/api/ai/ask",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const input = askRequestSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      // Determine authorized classroom IDs
      let classroomIds: string[] = [];
      if (profile.role === "student") {
        const { data: memberships } = await supabase
          .from("classroom_members")
          .select("classroom_id")
          .eq("student_id", profile.id);
        classroomIds = (memberships ?? []).map((m) => m.classroom_id);
        if (input.classroomId && !classroomIds.includes(input.classroomId)) {
          return reply.code(403).send({ error: "Not enrolled in the requested classroom." });
        }
      } else if (input.classroomId) {
        classroomIds = [input.classroomId];
      }

      // Fetch published recordings in authorized classrooms + their transcripts
      let contextText = "";
      if (classroomIds.length > 0) {
        const { data: pubs } = await supabase
          .from("recording_publications")
          .select("recording_id, recordings(title)")
          .eq("target_type", "classroom")
          .in("target_id", classroomIds)
          .is("unpublished_at", null)
          .neq("visibility", "private")
          .limit(5);

        const recIds = (pubs ?? []).map((p) => p.recording_id);
        if (recIds.length > 0) {
          const { data: transcripts } = await supabase
            .from("recording_transcripts")
            .select("recording_id, segments")
            .in("recording_id", recIds);

          contextText = (transcripts ?? [])
            .map((t) => {
              const segs = Array.isArray(t.segments) ? t.segments : [];
              return segs
                .slice(0, 40)
                .map((s: { start?: number; text?: string }) => `[${s.start ?? 0}s] ${s.text ?? ""}`)
                .join("\n");
            })
            .join("\n---\n");
        }
      }

      const completion = await generateWithOpenRouterFree({
        systemPrompt:
          "You are Classefy AI Study Assistant. Answer concisely using ONLY the provided classroom transcript context. Cite timestamps like [120s] when available. If the context does not contain the answer, say so clearly.",
        userPrompt: `CONTEXT:\n${contextText || "No published transcripts available yet."}\n\nQUESTION: ${input.question}`,
      });

      return {
        answer: completion.content,
        model: completion.model,
        notice: "AI-generated study aid grounded in your authorized classroom materials.",
      };
    }
  );
}
