"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchableSelect, MultiSelectSearch, type SelectOption } from "@/components/shared/searchable-select";
import { FileUpload } from "@/components/shared/file-upload";
import { WakingUpBanner } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";
import { uploadRecordingMultipart } from "@/features/recordings/upload/multipart-uploader";
import { cn } from "@/lib/utils";

const STEPS = [
  "Academic Info",
  "Lecture Info",
  "Upload Video",
  "Select Teachers",
  "Review & Submit",
];

export default function PeonUploadWizardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const abortRef = useRef<AbortController | null>(null);

  const [step, setStep] = useState(0);
  const [wakingUp, setWakingUp] = useState(false);

  const [classroomOptions, setClassroomOptions] = useState<SelectOption[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<SelectOption[]>([]);
  const [roomOptions, setRoomOptions] = useState<SelectOption[]>([]);
  const [teacherOptions, setTeacherOptions] = useState<SelectOption[]>([]);

  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [roomId, setRoomId] = useState("");

  const [title, setTitle] = useState("");
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [remarks, setRemarks] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "completed" | "error">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | undefined>();
  const [recordingId, setRecordingId] = useState<string | null>(null);

  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function loadAcademicOptions() {
      const [{ data: cls }, { data: subs }, { data: rms }] = await Promise.all([
        supabase.from("classrooms").select("id, name, division").order("name"),
        supabase.from("subjects").select("id, name, code").order("name"),
        supabase.from("rooms").select("id, name, building").order("name"),
      ]);

      setClassroomOptions(
        (cls ?? []).map((c) => ({ value: c.id, label: c.name, subtitle: `Division ${c.division}` }))
      );
      setSubjectOptions(
        (subs ?? []).map((s) => ({ value: s.id, label: s.name, subtitle: s.code }))
      );
      setRoomOptions(
        (rms ?? []).map((r) => ({ value: r.id, label: r.name, subtitle: r.building ?? undefined }))
      );
    }
    void loadAcademicOptions();
  }, []);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL || !classroomId || !subjectId) {
      setTeacherOptions([]);
      return;
    }
    const supabase = createClient();

    async function loadAuthorizedTeachers() {
      const { data } = await supabase
        .from("subject_assignments")
        .select("teacher_id, profiles!subject_assignments_teacher_id_fkey(id, full_name, email)")
        .eq("classroom_id", classroomId)
        .eq("subject_id", subjectId);

      const opts: SelectOption[] = [];
      for (const row of data ?? []) {
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        if (prof) {
          opts.push({ value: prof.id, label: prof.full_name, subtitle: prof.email });
        }
      }
      setTeacherOptions(opts);
    }
    void loadAuthorizedTeachers();
  }, [classroomId, subjectId]);

  const startUpload = async (chosenFile: File) => {
    setFile(chosenFile);
    setUploadStatus("uploading");
    setUploadProgress(0);
    setUploadError(undefined);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sign in required before uploading to R2.");

      const res = await uploadRecordingMultipart({
        file: chosenFile,
        token,
        signal: controller.signal,
        onWakingUp: setWakingUp,
        onProgress: (p) => setUploadProgress(p.percent),
        meta: {
          classroomId,
          subjectId,
          roomId: roomId || null,
          title,
          description: description || null,
          remarks: remarks || null,
          lectureDate,
        },
      });

      setRecordingId(res.recordingId);
      setUploadStatus("completed");
      toast({ title: "Video uploaded to R2", tone: "success" });
    } catch (err) {
      setUploadStatus("error");
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleSubmit = async () => {
    if (!recordingId || selectedTeacherIds.length === 0) return;
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch("/api/recordings/submit", {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({
          recordingId,
          teacherIds: selectedTeacherIds,
        }),
      });

      toast({
        title: "Recording routed",
        description: `Sent to ${selectedTeacherIds.length} authorized teacher(s).`,
        tone: "success",
      });
      router.push("/peon/history");
    } catch (err) {
      toast({
        title: "Routing failed",
        description: err instanceof Error ? err.message : "Could not route recording",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Upload & Route Lecture Recording"
        description="5-step resumable R2 upload and multi-teacher routing."
        breadcrumbs={[
          { label: "Peon", href: "/peon/dashboard" },
          { label: "Upload Lecture" },
        ]}
      />

      <WakingUpBanner visible={wakingUp} />

      <ol className="mb-6 grid grid-cols-5 gap-2">
        {STEPS.map((label, idx) => {
          const done = idx < step;
          const current = idx === step;
          return (
            <li
              key={label}
              className={cn(
                "flex flex-col items-center rounded-lg border px-2 py-2 text-center text-[11px] font-medium",
                current && "border-primary bg-secondary/70 text-primary-dark",
                done && "border-emerald-200 bg-emerald-50 text-[#16A36A]",
                !current && !done && "border-border bg-card text-muted-foreground"
              )}
            >
              <span className="mb-1 flex size-5 items-center justify-center rounded-full border border-current text-[10px]">
                {done ? <Check className="size-3" /> : idx + 1}
              </span>
              <span className="hidden sm:inline truncate w-full">{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">1. Academic Context</h2>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Classroom / Division</label>
              <SearchableSelect
                value={classroomId}
                onChange={setClassroomId}
                placeholder="Select classroom..."
                options={classroomOptions}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Subject</label>
              <SearchableSelect
                value={subjectId}
                onChange={setSubjectId}
                placeholder="Select subject..."
                options={subjectOptions}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Physical Room (optional)</label>
              <SearchableSelect
                value={roomId}
                onChange={setRoomId}
                placeholder="Select room..."
                options={roomOptions}
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">2. Lecture Metadata</h2>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Lecture Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Binary Trees & Traversal"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Lecture Date</label>
              <input
                type="date"
                value={lectureDate}
                onChange={(e) => setLectureDate(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Description (optional)</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Topics covered in this physical session..."
                className="w-full rounded-md border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Recording Staff Remarks (optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g., Mic battery swapped at 12m mark"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">3. Upload Video to Cloudflare R2</h2>
            <p className="text-xs text-muted-foreground">
              Bytes upload directly from your browser to R2 via presigned multipart URLs.
            </p>
            <FileUpload
              status={uploadStatus}
              progress={uploadProgress}
              errorMessage={uploadError}
              selectedFileName={file?.name ?? null}
              onSelectFile={startUpload}
              onRetry={() => file && startUpload(file)}
              onAbort={() => abortRef.current?.abort()}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">4. Select Authorized Teachers</h2>
            <p className="text-xs text-muted-foreground">
              Only teachers assigned to this subject &amp; classroom appear here. The API re-verifies authorization on submit.
            </p>
            <MultiSelectSearch
              values={selectedTeacherIds}
              onChange={setSelectedTeacherIds}
              searchPlaceholder="Filter authorized teachers..."
              emptyMessage="No teachers are assigned to this classroom and subject yet."
              options={teacherOptions}
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">5. Review &amp; Submit</h2>
            <dl className="divide-y divide-border rounded-lg border border-border text-xs">
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-muted-foreground">Title</dt>
                <dd className="font-medium">{title || "—"}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-muted-foreground">Date</dt>
                <dd className="font-medium">{lectureDate}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-muted-foreground">File</dt>
                <dd className="font-medium">{file?.name ?? "Uploaded"}</dd>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <dt className="text-muted-foreground">Recipients</dt>
                <dd className="font-medium">{selectedTeacherIds.length} teacher(s)</dd>
              </div>
            </dl>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft className="size-4" />
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              size="sm"
              disabled={
                (step === 0 && (!classroomId || !subjectId)) ||
                (step === 1 && title.trim().length < 2) ||
                (step === 2 && uploadStatus !== "completed") ||
                (step === 3 && selectedTeacherIds.length === 0)
              }
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={submitting || !recordingId}
              onClick={handleSubmit}
            >
              <Send className="size-4" />
              {submitting ? "Submitting..." : "Submit & Notify Teachers"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
