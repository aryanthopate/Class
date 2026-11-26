"use client";

import { useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

export default function StudentAttendancePage() {
  const { toast } = useToast();
  const [openSessions, setOpenSessions] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; date: string; status: string }>>([]);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const [{ data: sessions }, { data: records }] = await Promise.all([
      supabase
        .from("attendance_sessions")
        .select("id, classrooms(name), subjects(code)")
        .eq("is_open", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("attendance_records")
        .select("id, status, marked_at")
        .eq("student_id", userData.user.id)
        .order("marked_at", { ascending: false })
        .limit(20),
    ]);

    const sessList = (sessions ?? []).map((s) => {
      const c = Array.isArray(s.classrooms) ? s.classrooms[0] : s.classrooms;
      const sub = Array.isArray(s.subjects) ? s.subjects[0] : s.subjects;
      return { id: s.id, label: `${c?.name ?? "Class"} · ${sub?.code ?? "Sub"}` };
    });
    setOpenSessions(sessList);
    if (!selectedSessionId && sessList[0]) setSelectedSessionId(sessList[0].id);

    setHistory(
      (records ?? []).map((r) => ({
        id: r.id,
        date: new Date(r.marked_at).toLocaleString(),
        status: r.status,
      }))
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId || code.trim().length < 4) return;
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sign in first.");

      await apiFetch("/api/attendance/mark", {
        method: "POST",
        token,
        body: JSON.stringify({ sessionId: selectedSessionId, code: code.trim() }),
      });

      setCode("");
      toast({ title: "Attendance marked", tone: "success" });
      void load();
    } catch (err) {
      toast({
        title: "Could not mark attendance",
        description: err instanceof Error ? err.message : "Invalid or expired code",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Enter your teacher's active 6-digit session code."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Attendance" }]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleMark} className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <QrCode className="size-4 text-primary" />
            Mark Attendance
          </h2>
          {openSessions.length === 0 ? (
            <p className="text-xs text-muted-foreground">No open attendance sessions in your classrooms right now.</p>
          ) : (
            <>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
              >
                {openSessions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Enter 6-digit code"
                maxLength={10}
                className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm tracking-widest uppercase"
              />
              <Button type="submit" size="sm" disabled={submitting || code.trim().length < 4}>
                {submitting ? "Submitting..." : "Submit Code"}
              </Button>
            </>
          )}
        </form>

        <div className="rounded-lg border border-border bg-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Attendance History</h2>
          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground">No attendance records yet.</p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-md border border-border p-3 text-xs">
                <span className="text-muted-foreground">{h.date}</span>
                <StatusBadge status={h.status} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
