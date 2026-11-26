"use client";

import { useEffect, useState } from "react";
import { QrCode, RefreshCw, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export default function TeacherAttendancePage() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<Array<{ classroomId: string; subjectId: string; label: string }>>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [code, setCode] = useState(generateCode);
  const [presentCount, setPresentCount] = useState(0);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase
        .from("subject_assignments")
        .select("classroom_id, subject_id, classrooms(name), subjects(code)")
        .eq("teacher_id", userData.user.id);

      setAssignments(
        (data ?? []).map((r) => {
          const c = Array.isArray(r.classrooms) ? r.classrooms[0] : r.classrooms;
          const s = Array.isArray(r.subjects) ? r.subjects[0] : r.subjects;
          return {
            classroomId: r.classroom_id,
            subjectId: r.subject_id,
            label: `${c?.name ?? "Class"} · ${s?.code ?? "Sub"}`,
          };
        })
      );
    }
    void load();
  }, []);

  const startOrCloseSession = async () => {
    const supabase = createClient();
    if (sessionId) {
      await supabase.from("attendance_sessions").update({ is_open: false }).eq("id", sessionId);
      setSessionId(null);
      toast({ title: "Attendance session closed", tone: "info" });
      return;
    }

    const target = assignments[selectedIdx];
    if (!target) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    const nextCode = generateCode();
    const { data: created, error } = await supabase
      .from("attendance_sessions")
      .insert({
        institution_id: prof.institution_id,
        classroom_id: target.classroomId,
        subject_id: target.subjectId,
        teacher_id: userData.user.id,
        active_code: nextCode,
        code_expires_at: new Date(Date.now() + 120_000).toISOString(),
        is_open: true,
      })
      .select("id")
      .single();

    if (error || !created) {
      toast({ title: "Failed", description: error?.message ?? "Error", tone: "error" });
      return;
    }
    setCode(nextCode);
    setSessionId(created.id);
    setPresentCount(0);
    toast({ title: "Live attendance session started", tone: "success" });
  };

  const rotateCode = async () => {
    if (!sessionId) return;
    const nextCode = generateCode();
    const supabase = createClient();
    await supabase
      .from("attendance_sessions")
      .update({
        active_code: nextCode,
        code_expires_at: new Date(Date.now() + 120_000).toISOString(),
      })
      .eq("id", sessionId);
    setCode(nextCode);
    const { count } = await supabase
      .from("attendance_records")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId);
    setPresentCount(count ?? 0);
  };

  return (
    <div>
      <PageHeader
        title="Live Attendance"
        description="Rotating session code. Risk signals are surfaced as 'needs review' only — you decide."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Attendance" }]}
        actions={
          <Button size="sm" disabled={assignments.length === 0} onClick={() => void startOrCloseSession()}>
            <QrCode className="size-4" />
            {sessionId ? "Close Session" : "Start Live Session"}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-6 text-center space-y-4">
          {!sessionId && assignments.length > 0 && (
            <select
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
            >
              {assignments.map((a, idx) => (
                <option key={`${a.classroomId}-${a.subjectId}`} value={idx}>{a.label}</option>
              ))}
            </select>
          )}

          {sessionId ? (
            <div className="space-y-3">
              <StatusBadge status="active" label={`Session Open · ${presentCount} marked`} />
              <p className="text-4xl font-bold tracking-[0.25em] font-mono text-primary">
                {code}
              </p>
              <p className="text-xs text-muted-foreground">
                Students enter this code in their Attendance tab.
              </p>
              <Button variant="outline" size="xs" onClick={() => void rotateCode()}>
                <RefreshCw className="size-3.5" />
                Rotate Code &amp; Refresh Count
              </Button>
            </div>
          ) : (
            <p className="py-6 text-xs text-muted-foreground">
              Select a class &amp; subject and start a live attendance session.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldAlert className="size-4 text-[#E9A23B]" />
            Signals Requiring Review
          </h2>
          <p className="text-xs text-muted-foreground">
            Risk signals (e.g., shared IP or rapid duplicate attempt) never auto-mark proxy attendance.
          </p>
        </div>
      </div>
    </div>
  );
}
