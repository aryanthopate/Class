"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, RotateCcw, Scissors, Trash2, XCircle } from "lucide-react";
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

export default function TeacherRecordingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [assignmentId, setAssignmentId] = useState<string | null>(null);
  const [title, setTitle] = useState("Recording Review");
  const [classroomName, setClassroomName] = useState("—");
  const [subjectName, setSubjectName] = useState("—");
  const [status, setStatus] = useState("pending");
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [wakingUp, setWakingUp] = useState(false);
  const [modalAction, setModalAction] = useState<"reject" | "request_reupload" | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const [{ data: userData }, { data: sessionData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.auth.getSession(),
      ]);

      if (userData.user) {
        const { data: assign } = await supabase
          .from("recording_assignments")
          .select("id, status, recordings(title, classrooms(name), subjects(code, name))")
          .eq("recording_id", params.id)
          .eq("teacher_id", userData.user.id)
          .maybeSingle();

        if (assign) {
          setAssignmentId(assign.id);
          setStatus(assign.status);
          const rec = Array.isArray(assign.recordings) ? assign.recordings[0] : assign.recordings;
          const clsRaw = rec && Array.isArray(rec.classrooms) ? rec.classrooms[0] : rec?.classrooms;
          const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
          const subRaw = rec && Array.isArray(rec.subjects) ? rec.subjects[0] : rec?.subjects;
          const sub = Array.isArray(subRaw) ? subRaw[0] : subRaw;
          if (rec?.title) setTitle(rec.title);
          if (cls?.name) setClassroomName(cls.name);
          if (sub) setSubjectName(`${sub.code} · ${sub.name}`);
        }
      }

      const token = sessionData.session?.access_token;
      if (token) {
        try {
          const res = await apiFetch<{ url: string }>(`/api/recordings/${params.id}/play`, {
            token,
            onWakingUp: setWakingUp,
          });
          setSignedUrl(res.url);
        } catch {
          // Non-fatal if recording file not uploaded yet
        }
      }
    }
    void load();
  }, [params.id]);

  const respond = async (action: "accept" | "reject" | "request_reupload") => {
    if (!assignmentId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch(`/api/recordings/assignments/${assignmentId}/respond`, {
        method: "POST",
        token,
        onWakingUp: setWakingUp,
        body: JSON.stringify({ action, reason: reason || undefined }),
      });

      const next =
        action === "accept"
          ? "accepted"
          : action === "reject"
          ? "rejected"
          : "reupload_requested";
      setStatus(next);
      setModalAction(null);
      setReason("");
      toast({
        title: `Recording ${next.replace("_", " ")}`,
        tone: action === "accept" ? "success" : "info",
      });
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Could not update assignment",
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRecording = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch(`/api/recordings/${params.id}`, {
        method: "DELETE",
        token,
        onWakingUp: setWakingUp,
      });
      toast({ title: "Recording deleted", tone: "info" });
      router.push("/teacher/inbox");
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete recording",
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={title}
        description="Preview the lecture recording before accepting. Rejecting does not affect other assigned teachers."
        breadcrumbs={[
          { label: "Teacher", href: "/teacher/dashboard" },
          { label: "Inbox", href: "/teacher/inbox" },
          { label: title },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {assignmentId && (
              <Link href={`/teacher/studio/${assignmentId}`}>
                <Button size="sm">
                  <Scissors className="size-4" />
                  Open AI Video Studio
                </Button>
              </Link>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => void handleDeleteRecording()}
              className="text-[#DC5353] hover:text-[#DC5353]"
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </div>
        }
      />

      <WakingUpBanner visible={wakingUp} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <VideoPreview src={signedUrl} title={title} />

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-4">
            <Button
              size="sm"
              disabled={loading || !assignmentId || status === "accepted"}
              onClick={() => respond("accept")}
            >
              <CheckCircle2 className="size-4" />
              Accept Recording
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={loading || !assignmentId}
              onClick={() => setModalAction("request_reupload")}
            >
              <RotateCcw className="size-4" />
              Request Re-upload
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={loading || !assignmentId}
              onClick={() => setModalAction("reject")}
            >
              <XCircle className="size-4" />
              Reject
            </Button>
          </div>
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-semibold">Recording Metadata</h2>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Classroom</dt>
              <dd className="font-medium">{classroomName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subject</dt>
              <dd className="font-medium">{subjectName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Original Object</dt>
              <dd className="font-medium text-emerald-600">Immutable in R2</dd>
            </div>
          </dl>
        </aside>
      </div>

      <Modal
        open={modalAction !== null}
        onClose={() => setModalAction(null)}
        title={modalAction === "reject" ? "Reject Recording" : "Request Re-upload"}
        description="Please provide a clear reason for the recording staff."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalAction(null)}>
              Cancel
            </Button>
            <Button
              variant={modalAction === "reject" ? "destructive" : "default"}
              size="sm"
              disabled={reason.trim().length < 3 || loading}
              onClick={() => modalAction && respond(modalAction)}
            >
              Submit
            </Button>
          </>
        }
      >
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g., Audio is muted after 15 minutes..."
          className="w-full rounded-md border border-input bg-background p-3 text-sm focus:border-primary focus:outline-none"
        />
      </Modal>
    </div>
  );
}
