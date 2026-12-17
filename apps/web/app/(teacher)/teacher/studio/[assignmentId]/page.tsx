"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Check,
  Eye,
  Plus,
  Redo2,
  Save,
  Scissors,
  Send,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  addCut,
  buildSuggestedCutFromSilence,
  createEdlHistory,
  getEffectiveDuration,
  pushEdlState,
  redoEdl,
  removeCut,
  setTrim,
  undoEdl,
  type EdlCut,
  type EdlDocument,
} from "@classefy/shared";
import { PageHeader } from "@/components/shared/page-header";
import { VideoPreview } from "@/components/shared/video-preview";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { WakingUpBanner } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

const INITIAL_EDL: EdlDocument = {
  version: 1,
  source: "original.mp4",
  cuts: [],
  trim: { start: 0, end: 2700 },
  chapters: [{ t: 0, title: "Introduction" }],
  subtitles_enabled: true,
};

interface SilenceSuggestion {
  id: string;
  start: number;
  end: number;
  classification: "flag" | "suggest_cut";
  cut: EdlCut;
  decision: "pending" | "accepted" | "rejected";
}

const INITIAL_SUGGESTIONS: SilenceSuggestion[] = (() => {
  const s1 = buildSuggestedCutFromSilence({ id: "sug-1", silenceStart: 120, silenceEnd: 128 });
  const s2 = buildSuggestedCutFromSilence({ id: "sug-2", silenceStart: 540, silenceEnd: 543 });
  const list: SilenceSuggestion[] = [];
  if (s1.cut && s1.classification !== "keep") {
    list.push({ id: "sug-1", start: 120, end: 128, classification: s1.classification, cut: s1.cut, decision: "pending" });
  }
  if (s2.cut && s2.classification !== "keep") {
    list.push({ id: "sug-2", start: 540, end: 543, classification: s2.classification, cut: s2.cut, decision: "pending" });
  }
  return list;
})();

export default function TeacherStudioPage() {
  const params = useParams<{ assignmentId: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [history, setHistory] = useState(() => createEdlHistory(INITIAL_EDL));
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [sourceDuration, setSourceDuration] = useState<number>(2700);
  const [classroomId, setClassroomId] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState("AI Video Studio");
  const [wakingUp, setWakingUp] = useState(false);

  const [previewCuts, setPreviewCuts] = useState(true);
  const [suggestions, setSuggestions] = useState<SilenceSuggestion[]>(INITIAL_SUGGESTIONS);
  const [draftName, setDraftName] = useState("v1");
  const [manualStart, setManualStart] = useState("60");
  const [manualEnd, setManualEnd] = useState("75");
  const [publishOpen, setPublishOpen] = useState(false);
  const [destination, setDestination] = useState<"classroom" | "course" | "both" | "private">("classroom");
  const [publishing, setPublishing] = useState(false);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [lessons, setLessons] = useState<Array<{ id: string; title: string; courseId: string }>>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedLessonId, setSelectedLessonId] = useState("__new__");
  const [newLessonTitle, setNewLessonTitle] = useState("");

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const [{ data: assign }, { data: sessionData }] = await Promise.all([
        supabase
          .from("recording_assignments")
          .select("id, recording_id, recordings(title, classroom_id, original_object_key)")
          .eq("id", params.assignmentId)
          .maybeSingle(),
        supabase.auth.getSession(),
      ]);

      if (assign) {
        const rec = Array.isArray(assign.recordings) ? assign.recordings[0] : assign.recordings;
        if (rec?.title) setTitle(rec.title);
        if (rec?.classroom_id) setClassroomId(rec.classroom_id);

        const { data: existingEdit } = await supabase
          .from("recording_edits")
          .select("id, name, edl")
          .eq("recording_assignment_id", assign.id)
          .eq("is_current", true)
          .maybeSingle();

        if (existingEdit?.edl) {
          setEditId(existingEdit.id);
          setDraftName(existingEdit.name);
          setHistory(createEdlHistory(existingEdit.edl as EdlDocument));
        } else if (rec?.original_object_key) {
          setHistory(createEdlHistory({ ...INITIAL_EDL, source: rec.original_object_key }));
        }

        const token = sessionData.session?.access_token;
        const [{ data: crs }, { data: ls }, playRes] = await Promise.all([
          supabase.from("courses").select("id, title").order("created_at", { ascending: false }),
          supabase.from("course_lessons").select("id, title, course_chapters(course_units(course_id))").order("sort_order"),
          token
            ? apiFetch<{ url: string }>(`/api/recordings/${assign.recording_id}/play`, {
                token,
                onWakingUp: setWakingUp,
              }).catch(() => null)
            : Promise.resolve(null),
        ]);
        const courseList = crs ?? [];
        setCourses(courseList);
        if (courseList[0]) setSelectedCourseId(courseList[0].id);
        setLessons(
          (ls ?? []).map((l) => {
            const ch = Array.isArray(l.course_chapters) ? l.course_chapters[0] : l.course_chapters;
            const unitRaw = ch && Array.isArray(ch.course_units) ? ch.course_units[0] : ch?.course_units;
            const unit = Array.isArray(unitRaw) ? unitRaw[0] : unitRaw;
            return { id: l.id, title: l.title, courseId: unit?.course_id ?? "" };
          })
        );
        if (playRes?.url) {
          setSignedUrl(playRes.url);
        }
      }
    }
    void load();
  }, [params.assignmentId]);

  const edl = history.present;
  const effectiveSec = getEffectiveDuration(edl, sourceDuration);

  const handleSaveDraft = async (): Promise<string | null> => {
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in");

      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id")
        .eq("id", userData.user.id)
        .single();

      if (!prof) throw new Error("Profile not found");

      if (editId) {
        await supabase
          .from("recording_edits")
          .update({ name: draftName, edl, updated_at: new Date().toISOString() })
          .eq("id", editId);
        toast({ title: `Saved draft "${draftName}"`, tone: "success" });
        return editId;
      }

      const { data: inserted, error } = await supabase
        .from("recording_edits")
        .insert({
          institution_id: prof.institution_id,
          recording_assignment_id: params.assignmentId,
          teacher_id: userData.user.id,
          name: draftName,
          edl,
          is_current: true,
        })
        .select("id")
        .single();

      if (error) throw error;
      setEditId(inserted.id);
      toast({ title: `Saved draft "${draftName}"`, tone: "success" });
      return inserted.id;
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not save EDL",
        tone: "error",
      });
      return null;
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const savedEditId = await handleSaveDraft();
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      let resolvedLessonId: string | undefined;
      if (destination === "course" || destination === "both") {
        if (!selectedCourseId) {
          throw new Error("Please select a course (or create one in Teacher → Courses first).");
        }
        if (selectedLessonId && selectedLessonId !== "__new__") {
          resolvedLessonId = selectedLessonId;
        } else {
          const { data: userData } = await supabase.auth.getUser();
          const { data: prof } = userData.user
            ? await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single()
            : { data: null };
          if (!prof) throw new Error("Profile not found");

          let { data: ch } = await supabase
            .from("course_chapters")
            .select("id")
            .eq("course_id", selectedCourseId)
            .order("sort_order")
            .limit(1)
            .maybeSingle();

          if (!ch) {
            const { data: newCh, error: chErr } = await supabase
              .from("course_chapters")
              .insert({
                institution_id: prof.institution_id,
                course_id: selectedCourseId,
                title: "Lectures",
                sort_order: 1,
              })
              .select("id")
              .single();
            if (chErr || !newCh) throw new Error(chErr?.message ?? "Failed to create course chapter");
            ch = newCh;
          }

          const { data: newLesson, error: lErr } = await supabase
            .from("course_lessons")
            .insert({
              institution_id: prof.institution_id,
              chapter_id: ch.id,
              title: newLessonTitle.trim() || title,
              is_published: true,
            })
            .select("id")
            .single();
          if (lErr || !newLesson) throw new Error(lErr?.message ?? "Failed to create course lesson");
          resolvedLessonId = newLesson.id;
        }
      }

      await apiFetch("/api/recordings/publish", {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({
          assignmentId: params.assignmentId,
          editId: savedEditId,
          destination,
          classroomId,
          courseLessonId: resolvedLessonId,
          title,
          visibility: destination === "private" ? "private" : "classroom",
        }),
      });

      setPublishOpen(false);
      toast({ title: "Lecture published", tone: "success" });
      router.push("/teacher/inbox");
    } catch (err) {
      toast({
        title: "Publish failed",
        description: err instanceof Error ? err.message : "Could not publish",
        tone: "error",
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleSuggestion = (sug: SilenceSuggestion, accept: boolean) => {
    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === sug.id ? { ...s, decision: accept ? "accepted" : "rejected" } : s
      )
    );
    if (accept) {
      setHistory((h) => pushEdlState(h, addCut(h.present, sug.cut)));
      toast({ title: "Suggested cut added to EDL", tone: "success" });
    }
  };

  const handleAddManualCut = () => {
    const start = Number(manualStart);
    const end = Number(manualEnd);
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      toast({ title: "Invalid cut range", tone: "error" });
      return;
    }
    setHistory((h) =>
      pushEdlState(
        h,
        addCut(h.present, {
          id: `manual-${Date.now()}`,
          start,
          end,
          reason: "manual",
        })
      )
    );
    toast({ title: `Added manual cut (${start}s–${end}s)`, tone: "info" });
  };

  return (
    <div>
      <PageHeader
        title={title}
        description="Non-destructive EDL editor. Original recording in R2 is never modified."
        breadcrumbs={[
          { label: "Teacher", href: "/teacher/dashboard" },
          { label: "Inbox", href: "/teacher/inbox" },
          { label: "AI Video Studio" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={history.past.length === 0}
              onClick={() => setHistory((h) => undoEdl(h))}
            >
              <Undo2 className="size-3.5" />
              Undo
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={history.future.length === 0}
              onClick={() => setHistory((h) => redoEdl(h))}
            >
              <Redo2 className="size-3.5" />
              Redo
            </Button>
            <Button variant="outline" size="sm" onClick={() => void handleSaveDraft()}>
              <Save className="size-3.5" />
              Save Draft
            </Button>
            <Button size="sm" onClick={() => setPublishOpen(true)}>
              <Send className="size-3.5" />
              Publish
            </Button>
          </div>
        }
      />

      <WakingUpBanner visible={wakingUp} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <VideoPreview
            src={signedUrl}
            title={`Studio Preview · Effective duration ${Math.floor(effectiveSec / 60)}m ${Math.round(effectiveSec % 60)}s`}
            edl={edl}
            applyEdl={previewCuts}
            onDurationLoaded={(dur) => {
              setSourceDuration(dur);
              if (history.present.trim.end === 2700 || history.present.trim.end > dur) {
                setHistory((h) =>
                  pushEdlState(h, setTrim(h.present, h.present.trim.start, dur))
                );
              }
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2">
              <Button
                variant={previewCuts ? "default" : "outline"}
                size="sm"
                onClick={() => setPreviewCuts((v) => !v)}
              >
                <Eye className="size-3.5" />
                {previewCuts ? "Previewing Cuts" : "Playing Raw"}
              </Button>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                aria-label="Draft name"
                className="h-8 w-28 rounded-md border border-input bg-background px-2.5 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                value={manualStart}
                onChange={(e) => setManualStart(e.target.value)}
                className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs"
                aria-label="Cut start seconds"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <input
                type="number"
                value={manualEnd}
                onChange={(e) => setManualEnd(e.target.value)}
                className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs"
                aria-label="Cut end seconds"
              />
              <Button variant="outline" size="sm" onClick={handleAddManualCut}>
                <Plus className="size-3.5" />
                Add Cut
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Scissors className="size-3.5" />
              Active EDL Cuts ({edl.cuts.length})
            </h3>
            {edl.cuts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No cuts applied yet. Accept AI silence suggestions or add a manual cut.
              </p>
            ) : (
              <ul className="space-y-2">
                {edl.cuts.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{c.start}s – {c.end}s</strong>{" "}
                      <span className="text-muted-foreground">({c.reason.replace("_", " ")})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setHistory((h) => pushEdlState(h, removeCut(h.present, c.id)))}
                      className="text-muted-foreground hover:text-[#DC5353]"
                      aria-label="Remove cut"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="size-4 text-[#6558D3]" />
              Silence Suggestions
            </h3>
            <p className="mb-3 text-[11px] text-muted-foreground">
              AI proposes; you approve. Short pauses (&lt;1.5s) are preserved automatically.
            </p>
            <div className="space-y-2.5">
              {suggestions.map((sug) => (
                <div key={sug.id} className="rounded-md border border-border p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {sug.start}s – {sug.end}s ({sug.end - sug.start}s)
                    </span>
                    <StatusBadge
                      tone={sug.classification === "suggest_cut" ? "warning" : "indigo"}
                      label={sug.classification === "suggest_cut" ? "Long pause" : "Medium pause"}
                    />
                  </div>
                  {sug.decision === "pending" ? (
                    <div className="flex gap-2">
                      <Button size="xs" onClick={() => handleSuggestion(sug, true)}>
                        <Check className="size-3" />
                        Accept Cut
                      </Button>
                      <Button variant="outline" size="xs" onClick={() => handleSuggestion(sug, false)}>
                        Keep
                      </Button>
                    </div>
                  ) : (
                    <StatusBadge status={sug.decision === "accepted" ? "approved" : "neutral"} label={sug.decision} />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold">Trim Boundaries</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="mb-1 block text-muted-foreground">Start (s)</label>
                <input
                  type="number"
                  value={edl.trim.start}
                  onChange={(e) =>
                    setHistory((h) =>
                      pushEdlState(h, setTrim(h.present, Number(e.target.value), h.present.trim.end))
                    )
                  }
                  className="h-8 w-full rounded-md border border-input bg-background px-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">End (s)</label>
                <input
                  type="number"
                  value={edl.trim.end}
                  onChange={(e) =>
                    setHistory((h) =>
                      pushEdlState(h, setTrim(h.present, h.present.trim.start, Number(e.target.value)))
                    )
                  }
                  className="h-8 w-full rounded-md border border-input bg-background px-2"
                />
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Publish Lecture"
        description="Publishing creates a reference link — never a duplicate video file."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPublishOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={publishing} onClick={() => void handlePublish()}>
              {publishing ? "Publishing..." : "Confirm Publish"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium">Destination</label>
          <div className="grid grid-cols-2 gap-2">
            {(["classroom", "course", "both", "private"] as const).map((dest) => (
              <button
                key={dest}
                type="button"
                onClick={() => setDestination(dest)}
                className={`rounded-md border px-3 py-2 text-left capitalize ${
                  destination === dest
                    ? "border-primary bg-secondary text-primary-dark font-medium"
                    : "border-border hover:bg-muted"
                }`}
              >
                {dest}
              </button>
            ))}
          </div>
          {(destination === "course" || destination === "both") && (
            <div className="space-y-2.5 border-t border-border pt-3">
              <div>
                <label className="mb-1 block font-medium">Assign to Course</label>
                {courses.length === 0 ? (
                  <p className="text-muted-foreground">No courses found. Create one under Teacher → Courses first.</p>
                ) : (
                  <select
                    value={selectedCourseId}
                    onChange={(e) => {
                      setSelectedCourseId(e.target.value);
                      setSelectedLessonId("__new__");
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                )}
              </div>
              {courses.length > 0 && (
                <div>
                  <label className="mb-1 block font-medium">Course Lesson</label>
                  <select
                    value={selectedLessonId}
                    onChange={(e) => setSelectedLessonId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3"
                  >
                    <option value="__new__">+ Create new lesson in this course</option>
                    {lessons
                      .filter((l) => l.courseId === selectedCourseId)
                      .map((l) => (
                        <option key={l.id} value={l.id}>{l.title}</option>
                      ))}
                  </select>
                  {selectedLessonId === "__new__" && (
                    <input
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      placeholder={`Lesson title (defaults to "${title}")`}
                      className="mt-2 h-9 w-full rounded-md border border-input bg-background px-3"
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
