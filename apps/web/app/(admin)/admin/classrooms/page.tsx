"use client";

import { useEffect, useState } from "react";
import { Copy, Plus, RefreshCw, Shield } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";

interface ClassroomRow {
  id: string;
  name: string;
  division: string;
  department: string;
  joinCode: string;
  joinEnabled: boolean;
  gfmName: string;
}

interface TeacherOption {
  id: string;
  full_name: string;
}

export default function AdminClassroomsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<ClassroomRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [gfmModal, setGfmModal] = useState<ClassroomRow | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [assigningGfm, setAssigningGfm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDiv, setNewDiv] = useState("A");

  const loadData = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    const [{ data: cls }, { data: tchs }, { data: roles }] = await Promise.all([
      supabase
        .from("classrooms")
        .select("id, name, division, join_code, join_enabled, departments(name)")
        .order("name"),
      supabase.from("profiles").select("id, full_name").eq("role", "teacher").order("full_name"),
      supabase.from("classroom_roles").select("classroom_id, teacher_id, profiles(full_name)").eq("role", "gfm"),
    ]);

    const gfmMap = new Map<string, string>();
    for (const r of roles ?? []) {
      const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      if (p?.full_name) gfmMap.set(r.classroom_id, p.full_name);
    }

    setTeachers(tchs ?? []);
    setRows(
      (cls ?? []).map((c) => {
        const deptRaw = Array.isArray(c.departments) ? c.departments[0] : c.departments;
        const dept = Array.isArray(deptRaw) ? deptRaw[0] : deptRaw;
        return {
          id: c.id,
          name: c.name,
          division: c.division,
          department: dept?.name ?? "General",
          joinCode: c.join_code,
          joinEnabled: c.join_enabled,
          gfmName: gfmMap.get(c.id) ?? "Unassigned",
        };
      })
    );
  };

  useEffect(() => {
    void loadData();
  }, []);

  const rotateCode = async (classroomId: string) => {
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const res = await apiFetch<{ joinCode: string }>(
        `/api/classrooms/${classroomId}/rotate-code`,
        { method: "POST", token }
      );
      setRows((prev) =>
        prev.map((r) => (r.id === classroomId ? { ...r, joinCode: res.joinCode } : r))
      );
      toast({ title: "Join code rotated", description: `New code: ${res.joinCode}`, tone: "success" });
    } catch (err) {
      toast({ title: "Rotate failed", description: err instanceof Error ? err.message : "Error", tone: "error" });
    }
  };

  const handleAssignGfm = async () => {
    if (assigningGfm || !gfmModal || !selectedTeacherId) return;
    setAssigningGfm(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("institution_id")
        .eq("id", userData.user.id)
        .single();
      if (!prof) return;

      const { error } = await supabase.from("classroom_roles").upsert(
        {
          institution_id: prof.institution_id,
          classroom_id: gfmModal.id,
          teacher_id: selectedTeacherId,
          role: "gfm",
        },
        { onConflict: "classroom_id,teacher_id,role" }
      );
      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }

      const teacherName = teachers.find((t) => t.id === selectedTeacherId)?.full_name ?? "Assigned";
      setRows((prev) =>
        prev.map((r) => (r.id === gfmModal.id ? { ...r, gfmName: teacherName } : r))
      );
      toast({ title: "GFM assigned", description: `${teacherName} is now GFM for ${gfmModal.name}.`, tone: "success" });
      setGfmModal(null);
    } finally {
      setAssigningGfm(false);
    }
  };

  const handleCreateClassroom = async () => {
    if (creating || !newName.trim()) return;
    setCreating(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      // Ensure at least one department & academic year exist
      let { data: dept } = await supabase.from("departments").select("id").limit(1).maybeSingle();
      if (!dept) {
        const { data: createdDept } = await supabase
          .from("departments")
          .insert({ institution_id: prof.institution_id, name: "General", code: "GEN" })
          .select("id")
          .single();
        dept = createdDept;
      }

      let { data: ay } = await supabase.from("academic_years").select("id").limit(1).maybeSingle();
      if (!ay) {
        const { data: createdAy } = await supabase
          .from("academic_years")
          .insert({
            institution_id: prof.institution_id,
            name: "2026-27",
            start_date: "2026-07-01",
            end_date: "2027-05-31",
            is_current: true,
          })
          .select("id")
          .single();
        ay = createdAy;
      }

      const joinCode = `CLS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const { error } = await supabase.from("classrooms").insert({
        institution_id: prof.institution_id,
        department_id: dept!.id,
        academic_year_id: ay!.id,
        name: newName.trim(),
        division: newDiv.trim() || "A",
        join_code: joinCode,
      });

      if (error) {
        const msg = error.message.includes("duplicate key")
          ? "A classroom with this name already exists."
          : error.message;
        toast({ title: "Failed", description: msg, tone: "error" });
        return;
      }

      setCreateOpen(false);
      setNewName("");
      toast({ title: "Classroom created", description: `Join code: ${joinCode}`, tone: "success" });
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  const columns: ColumnDef<ClassroomRow>[] = [
    { key: "name", header: "Classroom", sortable: true, sortValue: (r) => r.name, cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: "department", header: "Department", cell: (r) => r.department },
    {
      key: "joinCode",
      header: "Student Join Code",
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
            {r.joinCode}
          </span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(`${window.location.origin}/join?code=${r.joinCode}`);
              toast({ title: "Classroom join link copied", tone: "info" });
            }}
            className="text-muted-foreground hover:text-foreground"
            title="Copy join link"
          >
            <Copy className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void rotateCode(r.id)}
            className="text-muted-foreground hover:text-primary"
            title="Rotate join code"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      ),
    },
    { key: "gfmName", header: "Class Admin (GFM)", cell: (r) => <StatusBadge tone="indigo" label={r.gfmName} /> },
    {
      key: "actions",
      header: "",
      cell: (r) => (
        <Button
          variant="outline"
          size="xs"
          onClick={() => {
            setGfmModal(r);
            setSelectedTeacherId(teachers[0]?.id ?? "");
          }}
        >
          <Shield className="size-3" />
          Assign GFM
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Classrooms & Join Codes"
        description="Create classrooms, share/rotate student join codes, and assign GFM permissions."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Classrooms" }]}
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            New Classroom
          </Button>
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No classrooms yet"
        searchFilter={(r, q) => r.name.toLowerCase().includes(q) || r.joinCode.toLowerCase().includes(q)}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Classroom"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={creating || !newName.trim()} onClick={() => void handleCreateClassroom()}>
              {creating ? "Creating..." : "Create"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Classroom Name</label>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="e.g. TY-Comp-A" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Division</label>
            <input value={newDiv} onChange={(e) => setNewDiv(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="A" />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(gfmModal)}
        onClose={() => setGfmModal(null)}
        title={`Assign GFM · ${gfmModal?.name ?? ""}`}
        description="GFM is a classroom-scoped permission on an existing teacher."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setGfmModal(null)}>Cancel</Button>
            <Button size="sm" disabled={assigningGfm || !selectedTeacherId} onClick={() => void handleAssignGfm()}>
              {assigningGfm ? "Saving..." : "Save GFM"}
            </Button>
          </>
        }
      >
        <div className="space-y-2 text-xs">
          <label className="block font-medium">Teacher</label>
          <select
            value={selectedTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-3"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.full_name}</option>
            ))}
          </select>
        </div>
      </Modal>
    </div>
  );
}
