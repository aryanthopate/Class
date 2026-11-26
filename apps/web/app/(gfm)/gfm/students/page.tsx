"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface StudentMemberRow {
  memberId: string;
  name: string;
  email: string;
  rollNumber: string;
  prn: string;
  classroom: string;
  status: string;
}

export default function GfmStudentsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<StudentMemberRow[]>([]);
  const [classroomInfo, setClassroomInfo] = useState<{
    id: string;
    name: string;
    joinCode: string;
    joinEnabled: boolean;
  } | null>(null);

  const loadData = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;

    const { data: gfmRole } = await supabase
      .from("classroom_roles")
      .select("classroom_id, classrooms(id, name, join_code, join_enabled)")
      .eq("teacher_id", userData.user.id)
      .eq("role", "gfm")
      .limit(1)
      .maybeSingle();

    if (!gfmRole) return;
    const clsRaw = Array.isArray(gfmRole.classrooms) ? gfmRole.classrooms[0] : gfmRole.classrooms;
    const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
    if (cls) {
      setClassroomInfo({
        id: cls.id,
        name: cls.name,
        joinCode: cls.join_code,
        joinEnabled: cls.join_enabled,
      });
    }

    const { data: members } = await supabase
      .from("classroom_members")
      .select("id, status, classrooms(name), profiles(full_name, email, roll_number, prn)")
      .eq("classroom_id", gfmRole.classroom_id)
      .order("created_at", { ascending: false });

    setRows(
      (members ?? []).map((m) => {
        const c = Array.isArray(m.classrooms) ? m.classrooms[0] : m.classrooms;
        const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        return {
          memberId: m.id,
          name: p?.full_name ?? "Student",
          email: p?.email ?? "—",
          rollNumber: p?.roll_number ?? "—",
          prn: p?.prn ?? "—",
          classroom: c?.name ?? "—",
          status: m.status,
        };
      })
    );
  };

  useEffect(() => {
    void loadData();
  }, []);

  const toggleJoin = async () => {
    if (!classroomInfo) return;
    const supabase = createClient();
    const next = !classroomInfo.joinEnabled;
    const { error } = await supabase
      .from("classrooms")
      .update({ join_enabled: next })
      .eq("id", classroomInfo.id);

    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setClassroomInfo({ ...classroomInfo, joinEnabled: next });
    toast({ title: `Student onboarding ${next ? "ON" : "OFF"}`, tone: "info" });
  };

  const reviewStudent = async (memberId: string, action: "approve" | "reject" | "delete") => {
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      await apiFetch(`/api/gfm/members/${memberId}/review`, {
        method: "POST",
        token,
        body: JSON.stringify({ action }),
      });
      toast({ title: `Student ${action}d`, tone: action === "approve" ? "success" : "info" });
      await loadData();
    } catch (err) {
      toast({ title: "Action failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const pending = rows.filter((r) => r.status === "pending");
  const approved = rows.filter((r) => r.status !== "pending");

  const columns: ColumnDef<StudentMemberRow>[] = [
    { key: "rollNumber", header: "Roll No", sortable: true, sortValue: (r) => r.rollNumber, cell: (r) => <span className="font-mono text-xs">{r.rollNumber}</span> },
    { key: "name", header: "Student", sortable: true, sortValue: (r) => r.name, cell: (r) => <span className="font-medium">{r.name}</span> },
    { key: "email", header: "Email", cell: (r) => r.email },
    { key: "prn", header: "PRN", cell: (r) => <span className="font-mono text-xs text-muted-foreground">{r.prn}</span> },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      cell: (r) => (
        <Button variant="ghost" size="xs" onClick={() => void reviewStudent(r.memberId, "delete")} title="Remove student">
          <Trash2 className="size-3.5 text-[#DC5353]" />
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={classroomInfo ? `Students · ${classroomInfo.name}` : "Student Directory"}
        description="Approve pending student requests, toggle classroom onboarding, and share join links."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Students" }]}
        actions={
          classroomInfo && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={classroomInfo.joinEnabled ? "default" : "outline"}
                size="sm"
                onClick={() => void toggleJoin()}
              >
                Student Join: {classroomInfo.joinEnabled ? "ON" : "OFF"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const url = `${window.location.origin}/join?code=${classroomInfo.joinCode}`;
                  void navigator.clipboard.writeText(url);
                  toast({ title: `Copied join link (${classroomInfo.joinCode})`, description: url, tone: "info" });
                }}
              >
                <Copy className="size-4" />
                Copy Link ({classroomInfo.joinCode})
              </Button>
            </div>
          )
        }
      />

      {pending.length > 0 && (
        <section className="mb-6 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-amber-900">
            Pending Student Requests ({pending.length})
          </h2>
          <div className="space-y-2">
            {pending.map((s) => (
              <div key={s.memberId} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-card p-3 text-xs">
                <div>
                  <span className="font-semibold">{s.name}</span> · Roll: <span className="font-mono">{s.rollNumber}</span>
                  {s.prn !== "—" && <> · PRN: <span className="font-mono">{s.prn}</span></>}
                  <p className="text-muted-foreground">{s.email}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="xs" onClick={() => void reviewStudent(s.memberId, "approve")}>
                    <Check className="size-3.5" />
                    Approve
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => void reviewStudent(s.memberId, "reject")}>
                    <X className="size-3.5" />
                    Reject
                  </Button>
                  <Button variant="destructive" size="xs" onClick={() => void reviewStudent(s.memberId, "delete")}>
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <DataTable
        data={approved}
        columns={columns}
        rowKey={(r) => r.memberId}
        emptyTitle="No approved students yet"
        searchFilter={(r, q) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.rollNumber.toLowerCase().includes(q)
        }
      />
    </div>
  );
}
