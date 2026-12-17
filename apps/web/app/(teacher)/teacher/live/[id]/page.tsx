"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Circle, Loader2, Scissors, Square, UploadCloud, Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SkeletonCard } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

export default function TeacherLiveRoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<{
    id: string;
    title: string;
    roomSlug: string;
    status: string;
    classroomName: string;
    subjectCode: string;
  } | null>(null);
  const [teacherName, setTeacherName] = useState("Teacher");

  // Browser MediaRecorder state
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    async function load() {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", userData.user.id)
            .single();
          if (prof?.full_name) setTeacherName(prof.full_name);
        }

        const { data } = await supabase
          .from("live_sessions")
          .select("id, title, livekit_room_name, status, classrooms(name), subjects(code)")
          .eq("id", params.id)
          .single();

        if (data) {
          const c = Array.isArray(data.classrooms) ? data.classrooms[0] : data.classrooms;
          const s = Array.isArray(data.subjects) ? data.subjects[0] : data.subjects;
          setSession({
            id: data.id,
            title: data.title,
            roomSlug: data.livekit_room_name || `classefy-${data.id.slice(0, 8)}`,
            status: data.status,
            classroomName: c?.name ?? "Classroom",
            subjectCode: s?.code ?? "SUB",
          });
        }
      } finally {
        setLoading(false);
      }
    }
    void load();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [params.id]);

  const startRecording = async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      streamRef.current = displayStream;
      chunksRef.current = [];
      if (recordedPreviewUrl) {
        URL.revokeObjectURL(recordedPreviewUrl);
        setRecordedPreviewUrl(null);
      }
      setRecordedBlob(null);
      setElapsedSec(0);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      const mr = mimeType
        ? new MediaRecorder(displayStream, { mimeType })
        : new MediaRecorder(displayStream);
      recorderRef.current = mr;

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
        if (blob.size > 0) {
          setRecordedBlob(blob);
          setRecordedPreviewUrl(URL.createObjectURL(blob));
        }
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
      };

      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (recorderRef.current && recorderRef.current.state !== "inactive") {
            recorderRef.current.stop();
          }
        };
      }

      mr.start(500);
      setRecording(true);
      timerRef.current = setInterval(() => setElapsedSec((s) => s + 1), 1000);
      toast({ title: "Live class recording started", tone: "info" });
    } catch (err) {
      toast({
        title: "Recording cancelled or blocked",
        description: err instanceof Error ? err.message : "Allow screen/tab capture to record.",
        tone: "error",
      });
    }
  };

  const stopRecording = () => {
    const mr = recorderRef.current;
    if (mr && mr.state !== "inactive") {
      try {
        mr.requestData();
      } catch {
        // Ignore if not supported in state
      }
      mr.stop();
    }
    toast({ title: "Recording stopped — ready to save to Studio", tone: "success" });
  };

  const saveAndOpenStudio = async () => {
    if (!recordedBlob || !session) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const { objectKey, uploadUrl } = await apiFetch<{ objectKey: string; uploadUrl: string }>(
        `/api/live/sessions/${session.id}/upload-url`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ mimeType: "video/webm" }),
        }
      );

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "video/webm" },
        body: recordedBlob,
      });
      if (!putRes.ok) throw new Error(`Cloudflare R2 upload failed (${putRes.status})`);

      const { assignmentId } = await apiFetch<{ recordingId: string; assignmentId: string }>(
        `/api/live/sessions/${session.id}/save-recording`,
        {
          method: "POST",
          token,
          body: JSON.stringify({
            objectKey,
            title: `${session.title} (Live Recording)`,
            mimeType: "video/webm",
            sizeBytes: recordedBlob.size,
            durationSec: elapsedSec,
          }),
        }
      );

      toast({ title: "Live recording saved! Opening AI Video Studio…", tone: "success" });
      router.push(`/teacher/studio/${assignmentId}`);
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Could not upload live recording",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonCard />;
  if (!session) return <p className="text-xs text-muted-foreground">Live session not found.</p>;

  const jitsiUrl = `https://meet.jit.si/${encodeURIComponent(session.roomSlug)}#userInfo.displayName="${encodeURIComponent(
    teacherName
  )}"&config.prejoinPageEnabled=false`;

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="space-y-4">
      <PageHeader
        title={session.title}
        description={`${session.classroomName} · ${session.subjectCode} · Live Interactive Classroom`}
        breadcrumbs={[
          { label: "Teacher", href: "/teacher/dashboard" },
          { label: "Live Classes", href: "/teacher/live" },
          { label: session.title },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={session.status} />
            {!recording ? (
              <Button size="sm" variant="outline" onClick={() => void startRecording()}>
                <Circle className="size-3.5 fill-red-500 text-red-500" />
                Record Live Class
              </Button>
            ) : (
              <Button size="sm" variant="destructive" onClick={stopRecording}>
                <Square className="size-3.5" />
                Stop Recording ({mm}:{ss})
              </Button>
            )}
            {recordedBlob && !recording && (
              <Button size="sm" disabled={saving} onClick={() => void saveAndOpenStudio()}>
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Scissors className="size-3.5" />}
                {saving ? "Uploading to R2…" : "Save & Edit in Studio"}
              </Button>
            )}
          </div>
        }
      />

      {recordedBlob && !recording && (
        <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UploadCloud className="size-4 text-emerald-600" />
              <span>
                Recorded {(recordedBlob.size / (1024 * 1024)).toFixed(2)} MB ({mm}:{ss}). Save it to Cloudflare R2 to edit &amp; assign to a course.
              </span>
            </div>
            <Button size="sm" disabled={saving} onClick={() => void saveAndOpenStudio()}>
              {saving ? "Saving..." : "Save & Open in Studio"}
            </Button>
          </div>
          {recordedPreviewUrl && (
            <video
              src={recordedPreviewUrl}
              controls
              playsInline
              className="max-h-56 w-full rounded-md bg-black"
            />
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-black shadow-sm">
        <div className="flex items-center justify-between border-b border-border/30 bg-slate-900 px-4 py-2 text-xs text-slate-200">
          <span className="flex items-center gap-2">
            <Video className="size-3.5 text-emerald-400" />
            Room: <code className="font-mono">{session.roomSlug}</code>
          </span>
          <span className="text-[11px] text-slate-400">Powered by Jitsi Meet (WebRTC)</span>
        </div>
        <iframe
          src={jitsiUrl}
          title={session.title}
          allow="camera; microphone; fullscreen; display-capture; autoplay"
          className="h-[620px] w-full border-0"
        />
      </div>
    </div>
  );
}
