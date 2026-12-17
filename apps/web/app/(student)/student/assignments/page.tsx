"use client";

import { useEffect, useState } from "react";
import { FileText, Paperclip, Send, Upload } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface SubmissionFileMeta {
  objectKey: string;
  fileName: string;
  mimeType: string;
}

interface SubmissionMeta {
  targetTeacherId?: string;
  targetTeacherName?: string;
  reviewStatus?: "pending" | "accepted" | "declined";
  reviewComment?: string | null;
  files?: SubmissionFileMeta[];
}

interface TeacherOption {
  id: string;
  name: string;
}

interface StudentAssignmentRow {
  id: string;
  classroomId: string;
  title: string;
  classroom: string;
  due: string;
  submitted: boolean;
  marks: number | null;
  feedback: string | null;
  meta: SubmissionMeta;
}

export default function StudentAssignmentsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<StudentAssignmentRow[]>([]);
  const [teachersByClassroom, setTeachersByClassroom] = useState<Record<string, TeacherOption[]>>({});

  const [activeItem, setActiveItem] = useState<StudentAssignmentRow | null>(null);
  const [targetTeacherId, setTargetTeacherId] = useState("");
  const [answer, setAnswer] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: assigns }, { data: subs }, { data: ct }, { data: sa }] = await Promise.all([
      supabase
        .from("assignments")
        .select("id, classroom_id, title, due_at, classrooms(name)")
        .eq("is_published", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("assignment_submissions")
        .select("assignment_id, marks_obtained, feedback, text_answer, file_keys")
        .eq("student_id", userData.user.id),
      supabase
        .from("classroom_teachers")
        .select("classroom_id, teacher_id, profiles!classroom_teachers_teacher_id_fkey(id, full_name)"),
      supabase
        .from("subject_assignments")
        .select("classroom_id, teacher_id, profiles!subject_assignments_teacher_id_fkey(id, full_name)"),
    ]);

    const tMap: Record<string, TeacherOption[]> = {};
    const addTeacher = (cid: string, id: string, name: string) => {
      if (!tMap[cid]) tMap[cid] = [];
      if (!tMap[cid].some((t) => t.id === id)) {
        tMap[cid].push({ id, name });
      }
    };
    for (const row of [...(ct ?? []), ...(sa ?? [])]) {
      const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      if (p?.id && p?.full_name) addTeacher(row.classroom_id, p.id, p.full_name);
    }
    setTeachersByClassroom(tMap);

    const subMap = new Map<
      string,
      { marks: number | null; feedback: string | null; textAnswer: string | null; meta: SubmissionMeta }
    >();
    for (const s of subs ?? []) {
      const raw = s.file_keys;
      const meta: SubmissionMeta =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? (raw as SubmissionMeta)
          : { files: Array.isArray(raw) ? (raw as SubmissionFileMeta[]) : [] };
      subMap.set(s.assignment_id, {
        marks: s.marks_obtained,
        feedback: s.feedback,
        textAnswer: s.text_answer,
        meta,
      });
    }

    setItems(
      (assigns ?? []).map((a) => {
        const c = Array.isArray(a.classrooms) ? a.classrooms[0] : a.classrooms;
        const sub = subMap.get(a.id);
        return {
          id: a.id,
          classroomId: a.classroom_id,
          title: a.title,
          classroom: c?.name ?? "Classroom",
          due: a.due_at ? a.due_at.slice(0, 10) : "No due date",
          submitted: Boolean(sub),
          marks: sub?.marks ?? null,
          feedback: sub?.feedback ?? null,
          meta: sub?.meta ?? {},
        };
      })
    );
  };

  useEffect(() => {
    void load();
  }, []);

  const openSubmitModal = (row: StudentAssignmentRow) => {
    setActiveItem(row);
    const list = teachersByClassroom[row.classroomId] ?? [];
    setTargetTeacherId(row.meta.targetTeacherId || list[0]?.id || "");
    setSelectedFile(null);
    setAnswer("");
  };

  const handleSubmit = async () => {
    if (!activeItem) return;
    if (!targetTeacherId) {
      toast({ title: "Select a teacher to submit to", tone: "error" });
      return;
    }
    if (!selectedFile && !answer.trim()) {
      toast({ title: "Attach a PDF/Image or enter a text answer", tone: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sign in first.");

      let uploadedFile: SubmissionFileMeta | undefined;
      if (selectedFile) {
        const { objectKey, uploadUrl } = await apiFetch<{ objectKey: string; uploadUrl: string }>(
          `/api/assignments/${activeItem.id}/upload-url`,
          {
            method: "POST",
            token,
            body: JSON.stringify({
              mimeType: selectedFile.type || "application/pdf",
              fileName: selectedFile.name,
            }),
          }
        );

        const putRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": selectedFile.type || "application/pdf" },
          body: selectedFile,
        });
        if (!putRes.ok) {
          throw new Error(`File upload failed (${putRes.status})`);
        }
        uploadedFile = {
          objectKey,
          fileName: selectedFile.name,
          mimeType: selectedFile.type || "application/pdf",
        };
      }

      await apiFetch(`/api/assignments/${activeItem.id}/submit`, {
        method: "POST",
        token,
        body: JSON.stringify({
          targetTeacherId,
          textAnswer: answer.trim() || undefined,
          file: uploadedFile,
        }),
      });

      setActiveItem(null);
      setAnswer("");
      setSelectedFile(null);
      toast({ title: "Assignment submitted to teacher", tone: "success" });
      await load();
    } catch (err) {
      toast({
        title: "Submit failed",
        description: err instanceof Error ? err.message : "Could not submit assignment",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activeTeachers = activeItem ? teachersByClassroom[activeItem.classroomId] ?? [] : [];

  return (
    <div>
      <PageHeader
        title="Assignments"
        description="Submit PDF or image assignments to a specific teacher and track acceptance or feedback."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Assignments" }]}
      />

      {items.length === 0 ? (
        <EmptyState title="No assignments published yet" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => {
            const revStatus = a.meta.reviewStatus;
            const badgeLabel =
              revStatus === "accepted"
                ? "Accepted"
                : revStatus === "declined"
                  ? "Declined"
                  : a.marks !== null
                    ? "Graded"
                    : a.submitted
                      ? "Pending Review"
                      : "Pending";
            const badgeStatus =
              revStatus === "accepted" || a.marks !== null
                ? "approved"
                : revStatus === "declined"
                  ? "rejected"
                  : a.submitted
                    ? "uploaded"
                    : "pending";
            const attached = a.meta.files?.[0];

            return (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 size-4 text-primary" />
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">{a.title}</p>
                    <p className="text-muted-foreground">
                      {a.classroom} · Due {a.due}
                      {a.meta.targetTeacherName ? ` · To: ${a.meta.targetTeacherName}` : ""}
                      {a.marks !== null ? ` · Score: ${a.marks}` : ""}
                    </p>
                    {attached && (
                      <p className="flex items-center gap-1 text-[11px] text-primary">
                        <Paperclip className="size-3" />
                        {attached.fileName}
                      </p>
                    )}
                    {a.meta.reviewComment && (
                      <p className={revStatus === "declined" ? "text-[11px] text-[#DC5353]" : "text-[11px] text-[#16A36A]"}>
                        Teacher comment: {a.meta.reviewComment}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={badgeStatus} label={badgeLabel} />
                  <Button size="xs" variant={a.submitted ? "outline" : "default"} onClick={() => openSubmitModal(a)}>
                    {a.submitted ? "Edit / Resubmit" : "Submit"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={`Submit Assignment · ${activeItem?.title ?? ""}`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setActiveItem(null)}>Cancel</Button>
            <Button size="sm" disabled={submitting} onClick={() => void handleSubmit()}>
              <Send className="size-3.5" />
              {submitting ? "Uploading..." : "Submit Work"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Submit To Teacher *</label>
            <select
              value={targetTeacherId}
              onChange={(e) => setTargetTeacherId(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            >
              {activeTeachers.length === 0 ? (
                <option value="">No teachers assigned to this classroom</option>
              ) : (
                activeTeachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium">Upload PDF or Image (optional if writing text)</label>
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-input bg-background px-3 py-2.5 hover:bg-muted/40">
              <Upload className="size-4 text-primary" />
              <span className="truncate text-muted-foreground">
                {selectedFile ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)` : "Choose PDF, PNG, JPG, or WEBP..."}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block font-medium">Written Notes / Answer</label>
            <textarea
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Write your solution or notes here..."
              className="w-full rounded-md border border-input bg-background p-3 text-xs"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
