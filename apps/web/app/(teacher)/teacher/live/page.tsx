"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Play, Plus, Radio, Square, Trash2, Tv, Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, SkeletonCard } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface LiveSessionRow {
  id: string;
  title: string;
  mode: "online" | "physical" | "stream";
  classroomName: string;
  subjectCode: string;
  time: string;
  status: string;
  roomSlug: string | null;
}

export default function TeacherLivePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<LiveSessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<
    Array<{ classroomId: string; classroomName: string; subjectId: string; subjectLabel: string }>
  >([]);
  const [rooms, setRooms] = useState<Array<{ id: string; name: string }>>([]);

  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"online" | "physical" | "stream">("online");
  const [selPairIdx, setSelPairIdx] = useState(0);
  const [roomId, setRoomId] = useState("");
  const [startLocal, setStartLocal] = useState(() => {
    const d = new Date(Date.now() + 5 * 60_000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });
  const [durationMin, setDurationMin] = useState("60");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const [{ data: sess }, { data: sa }, { data: rms }] = await Promise.all([
        supabase
          .from("live_sessions")
          .select("id, title, mode, scheduled_start, status, livekit_room_name, classrooms(name), subjects(code)")
          .eq("teacher_id", userData.user.id)
          .order("scheduled_start", { ascending: false }),
        supabase
          .from("subject_assignments")
          .select("classroom_id, subject_id, classrooms(name), subjects(code, name)")
          .eq("teacher_id", userData.user.id),
        supabase.from("rooms").select("id, name").order("name"),
      ]);

      setSessions(
        (sess ?? []).map((s) => {
          const c = Array.isArray(s.classrooms) ? s.classrooms[0] : s.classrooms;
          const sub = Array.isArray(s.subjects) ? s.subjects[0] : s.subjects;
          return {
            id: s.id,
            title: s.title,
            mode: s.mode as "online" | "physical" | "stream",
            classroomName: c?.name ?? "Class",
            subjectCode: sub?.code ?? "SUB",
            time: new Date(s.scheduled_start).toLocaleString(),
            status: s.status,
            roomSlug: s.livekit_room_name,
          };
        })
      );

      setAssignments(
        (sa ?? []).map((row) => {
          const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
          const sub = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
          return {
            classroomId: row.classroom_id,
            classroomName: c?.name ?? "Classroom",
            subjectId: row.subject_id,
            subjectLabel: sub ? `${sub.code} · ${sub.name}` : "Subject",
          };
        })
      );
      setRooms(rms ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSchedule = async () => {
    const pair = assignments[selPairIdx];
    if (!pair || !title.trim()) {
      toast({ title: "Please enter a title and select a class", tone: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const start = new Date(startLocal);
      const end = new Date(start.getTime() + Number(durationMin || 60) * 60_000);

      const res = await apiFetch<{ id: string }>("/api/live/sessions", {
        method: "POST",
        token,
        body: JSON.stringify({
          classroomId: pair.classroomId,
          subjectId: pair.subjectId,
          title: title.trim(),
          mode,
          scheduledStart: start.toISOString(),
          scheduledEnd: end.toISOString(),
          roomId: mode === "physical" && roomId ? roomId : null,
        }),
      });

      setOpen(false);
      setTitle("");
      toast({
        title: mode === "online" ? "Live Class scheduled & students notified" : "Physical Lecture scheduled",
        tone: "success",
      });
      await load();
      if (mode === "online") {
        router.push(`/teacher/live/${res.id}`);
      }
    } catch (err) {
      toast({
        title: "Failed to schedule",
        description: err instanceof Error ? err.message : "Could not schedule session",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: string, status: "live" | "ended", enterRoom = false) => {
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;

      await apiFetch(`/api/live/sessions/${id}/status`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ status }),
      });

      if (enterRoom) {
        router.push(`/teacher/live/${id}`);
      } else {
        toast({ title: `Session marked ${status}`, tone: "info" });
        void load();
      }
    } catch (err) {
      toast({ title: "Status update failed", description: err instanceof Error ? err.message : "", tone: "error" });
    }
  };

  const handleDeleteSession = async (id: string, sessionTitle: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch(`/api/live/sessions/${id}`, { method: "DELETE", token });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast({ title: "Session deleted", description: sessionTitle, tone: "info" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete session",
        tone: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Live Classes & Physical Lectures"
        description="Two class modes: Live Online Classes (Zoom-like video room + cloud recording to Studio) and Physical Lectures (recorded by Peon & routed to Inbox)."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Live Classes" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Schedule Class
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No live or physical sessions scheduled"
          description="Schedule an online live class (with built-in cloud recording) or a physical classroom lecture."
          action={
            <Button size="sm" onClick={() => setOpen(true)}>
              <Radio className="size-4" />
              Schedule Class
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                {s.mode === "physical" ? (
                  <CalendarClock className="size-4 text-primary" />
                ) : s.mode === "online" ? (
                  <Video className="size-4 text-[#16A36A]" />
                ) : (
                  <Tv className="size-4 text-[#6558D3]" />
                )}
                <div>
                  <p className="font-semibold text-foreground">{s.title}</p>
                  <p className="text-muted-foreground">
                    <span className="capitalize font-medium">{s.mode}</span> · {s.classroomName} · {s.subjectCode} · {s.time}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={s.status} />
                {s.mode === "online" && s.status !== "ended" && s.status !== "cancelled" && (
                  <Button size="sm" onClick={() => void updateStatus(s.id, "live", true)}>
                    <Play className="size-3.5" />
                    {s.status === "live" ? "Re-enter Room" : "Start Live"}
                  </Button>
                )}
                {s.mode === "online" && s.status === "live" && (
                  <Button size="sm" variant="outline" onClick={() => void updateStatus(s.id, "ended")}>
                    <Square className="size-3.5" />
                    End
                  </Button>
                )}
                {s.mode === "physical" && (
                  <Link href="/teacher/inbox">
                    <Button size="sm" variant="outline">Open Recording Inbox</Button>
                  </Link>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={deletingId === s.id}
                  onClick={() => void handleDeleteSession(s.id, s.title)}
                  className="text-[#DC5353] hover:text-[#DC5353]"
                  title="Delete session"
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
        title="Schedule Live or Physical Class"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={submitting} onClick={() => void handleSchedule()}>
              {submitting ? "Scheduling..." : mode === "online" ? "Schedule & Open Room" : "Schedule Lecture"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Class Type</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "online" | "physical" | "stream")}
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            >
              <option value="online">Live Online Class (Zoom-like Room + Built-in Recorder)</option>
              <option value="physical">Normal Physical Class (Peon Records → Teacher Edits)</option>
              <option value="stream">Broadcast Stream</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Classroom & Subject</label>
            <select
              value={selPairIdx}
              onChange={(e) => setSelPairIdx(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            >
              {assignments.map((a, idx) => (
                <option key={`${a.classroomId}-${a.subjectId}`} value={idx}>
                  {a.classroomName} — {a.subjectLabel}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Session Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Binary Search Trees — Live Problem Solving"
              className="h-9 w-full rounded-md border border-input bg-background px-3"
            />
          </div>
          {mode === "physical" && rooms.length > 0 && (
            <div>
              <label className="mb-1 block font-medium">Physical Room (optional)</label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3"
              >
                <option value="">Select room…</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium">Start Time</label>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Duration (min)</label>
              <input
                type="number"
                min={15}
                max={240}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3"
              />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
