"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Radio, School } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs } from "@/components/shared/tabs";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface EnrolledClassroom {
  id: string;
  name: string;
  division: string;
  department: string;
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "announcements", label: "Announcements" },
  { id: "recordings", label: "Recordings" },
  { id: "assignments", label: "Assignments" },
  { id: "quizzes", label: "Quizzes" },
  { id: "attendance", label: "Attendance" },
];

export default function StudentClassroomsPage() {
  const { toast } = useToast();
  const [classrooms, setClassrooms] = useState<EnrolledClassroom[]>([]);
  const [activeClassroomId, setActiveClassroomId] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [liveSessions, setLiveSessions] = useState<
    Array<{ id: string; title: string; mode: string; status: string; scheduledStart: string }>
  >([]);

  const loadClassrooms = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const { data } = await supabase
      .from("classroom_members")
      .select("classroom_id, classrooms(id, name, division, departments(name))")
      .eq("student_id", userData.user.id);

    const mapped: EnrolledClassroom[] = [];
    for (const row of data ?? []) {
      const clsRaw = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
      const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
      if (!cls) continue;
      const deptRaw = Array.isArray(cls.departments) ? cls.departments[0] : cls.departments;
      const dept = Array.isArray(deptRaw) ? deptRaw[0] : deptRaw;
      mapped.push({
        id: cls.id,
        name: cls.name,
        division: cls.division,
        department: dept?.name ?? "Department",
      });
    }
    setClassrooms(mapped);
    if (!activeClassroomId && mapped[0]) setActiveClassroomId(mapped[0].id);
  };

  useEffect(() => {
    void loadClassrooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeClassroomId || !clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function loadLive() {
      const { data } = await supabase
        .from("live_sessions")
        .select("id, title, mode, status, scheduled_start")
        .eq("classroom_id", activeClassroomId)
        .in("status", ["scheduled", "live"])
        .order("scheduled_start", { ascending: true });
      setLiveSessions(
        (data ?? []).map((s) => ({
          id: s.id,
          title: s.title,
          mode: s.mode,
          status: s.status,
          scheduledStart: new Date(s.scheduled_start).toLocaleString(),
        }))
      );
    }
    void loadLive();
  }, [activeClassroomId]);

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not signed in");

      const res = await apiFetch<{ classroomId: string; classroomName: string }>(
        "/api/classrooms/join",
        {
          method: "POST",
          token,
          body: JSON.stringify({ classroomCode: joinCode }),
        }
      );

      toast({ title: `Joined ${res.classroomName}`, tone: "success" });
      setJoinOpen(false);
      setJoinCode("");
      setActiveClassroomId(res.classroomId);
      await loadClassrooms();
    } catch (err) {
      toast({
        title: "Could not join",
        description: err instanceof Error ? err.message : "Invalid code",
        tone: "error",
      });
    } finally {
      setJoining(false);
    }
  };

  const active = classrooms.find((c) => c.id === activeClassroomId) ?? classrooms[0];

  return (
    <div>
      <PageHeader
        title="My Classrooms"
        description="Switch between enrolled classrooms or join a new classroom using a secure class code."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "My Classrooms" }]}
        actions={
          <Button size="sm" onClick={() => setJoinOpen(true)}>
            <Plus className="size-4" />
            Join Classroom
          </Button>
        }
      />

      {classrooms.length === 0 ? (
        <EmptyState
          title="Not enrolled in any classroom yet"
          description="Ask your Class Admin (GFM) or Institution Admin for a classroom join code."
          action={
            <Button size="sm" onClick={() => setJoinOpen(true)}>
              Join with Code
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {classrooms.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveClassroomId(c.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active?.id === c.id
                    ? "border-primary bg-secondary text-primary-dark"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <School className="size-3.5" />
                {c.name}
              </button>
            ))}
          </div>

          {active && (
            <>
              <Tabs tabs={TABS} activeTab={tab} onChange={setTab} className="mb-6" />
              <div className="rounded-lg border border-border bg-card p-5 text-xs">
                {tab === "overview" && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <h2 className="text-sm font-semibold">{active.name}</h2>
                      <p className="text-muted-foreground">
                        {active.department} · Division {active.division}
                      </p>
                    </div>
                    <div className="border-t border-border pt-4">
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
                        <Radio className="size-3.5 text-[#16A36A]" />
                        Live & Scheduled Classes
                      </h3>
                      {liveSessions.length === 0 ? (
                        <p className="text-muted-foreground">No active or upcoming classes scheduled.</p>
                      ) : (
                        <div className="space-y-2">
                          {liveSessions.map((s) => (
                            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
                              <div>
                                <p className="font-medium text-foreground">{s.title}</p>
                                <p className="text-[11px] text-muted-foreground capitalize">
                                  {s.mode} · {s.status} · {s.scheduledStart}
                                </p>
                              </div>
                              {s.mode === "online" && (
                                <Link href={`/student/live/${s.id}`}>
                                  <Button size="sm">
                                    {s.status === "live" ? "Join Live Class" : "Open Live Room"}
                                  </Button>
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {tab === "recordings" && (
                  <Link href="/student/recordings" className="font-medium text-primary hover:underline">
                    View all published recordings for your classrooms →
                  </Link>
                )}
                {tab !== "overview" && tab !== "recordings" && (
                  <p className="text-muted-foreground capitalize">
                    Showing {tab} for {active.name}.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}

      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join Classroom with Code"
        description="Enter the join code provided by your institution. Cross-institution codes are blocked."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setJoinOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={joining} onClick={() => void handleJoin()}>
              {joining ? "Joining..." : "Join"}
            </Button>
          </>
        }
      >
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="e.g. 52E54C1D"
          className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm uppercase tracking-wider"
        />
      </Modal>
    </div>
  );
}
