"use client";

import { useEffect, useState } from "react";
import { Link2, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Modal } from "@/components/shared/dialog";
import { SkeletonCard } from "@/components/shared/states";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface SubjectRow {
  id: string;
  code: string;
  name: string;
  department: string;
  assignedTeachers: string;
}

export default function AdminSubjectsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; full_name: string }>>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [deptId, setDeptId] = useState("");
  const [saving, setSaving] = useState(false);

  const [selSubjectId, setSelSubjectId] = useState("");
  const [selClassroomId, setSelClassroomId] = useState("");
  const [selTeacherId, setSelTeacherId] = useState("");

  const loadData = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    try {
      const [{ data: subs, error: subsErr }, { data: depts }, { data: cls }, { data: tchs }, { data: sa }] =
        await Promise.all([
          supabase.from("subjects").select("id, code, name, departments(code)").order("code"),
          supabase.from("departments").select("id, name").order("name"),
          supabase.from("classrooms").select("id, name").order("name"),
          supabase.from("profiles").select("id, full_name").eq("role", "teacher").order("full_name"),
          supabase.from("subject_assignments").select("subject_id, classrooms(name), profiles(full_name)"),
        ]);

      if (subsErr) {
        toast({ title: "Failed to load subjects", description: subsErr.message, tone: "error" });
      }

      setDepartments(depts ?? []);
      setClassrooms(cls ?? []);
      setTeachers(tchs ?? []);
      if (!deptId && depts?.[0]) setDeptId(depts[0].id);

      const saMap = new Map<string, string[]>();
      for (const row of sa ?? []) {
        const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
        const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        const list = saMap.get(row.subject_id) ?? [];
        list.push(`${p?.full_name ?? "Teacher"} (${c?.name ?? "Class"})`);
        saMap.set(row.subject_id, list);
      }

      setRows(
        (subs ?? []).map((s) => {
          const dRaw = Array.isArray(s.departments) ? s.departments[0] : s.departments;
          const d = Array.isArray(dRaw) ? dRaw[0] : dRaw;
          return {
            id: s.id,
            code: s.code,
            name: s.name,
            department: d?.code ?? "GEN",
            assignedTeachers: saMap.get(s.id)?.join(", ") || "Unassigned",
          };
        })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateSubject = async () => {
    if (saving || !name.trim() || !code.trim() || !deptId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      const { error } = await supabase.from("subjects").insert({
        institution_id: prof.institution_id,
        department_id: deptId,
        name: name.trim(),
        code: code.trim().toUpperCase(),
      });
      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }
      setCreateOpen(false);
      setName("");
      setCode("");
      toast({ title: "Subject created", tone: "success" });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleAssignTeacher = async () => {
    if (!selSubjectId || !selClassroomId || !selTeacherId) return;
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
    if (!prof) return;

    await supabase.from("classroom_teachers").upsert(
      { institution_id: prof.institution_id, classroom_id: selClassroomId, teacher_id: selTeacherId },
      { onConflict: "classroom_id,teacher_id" }
    );

    const { error } = await supabase.from("subject_assignments").upsert(
      {
        institution_id: prof.institution_id,
        subject_id: selSubjectId,
        classroom_id: selClassroomId,
        teacher_id: selTeacherId,
      },
      { onConflict: "subject_id,classroom_id,teacher_id" }
    );
    if (error) {
      toast({ title: "Failed", description: error.message, tone: "error" });
      return;
    }
    setAssignOpen(false);
    toast({ title: "Teacher assigned to subject & classroom", tone: "success" });
    void loadData();
  };

  const columns: ColumnDef<SubjectRow>[] = [
    { key: "code", header: "Code", sortable: true, sortValue: (r) => r.code, cell: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
    { key: "name", header: "Subject", sortable: true, sortValue: (r) => r.name, cell: (r) => <span className="font-medium">{r.name}</span> },
    { key: "department", header: "Dept", cell: (r) => r.department },
    { key: "assignedTeachers", header: "Teacher ↔ Classroom Assignments", cell: (r) => <span className="text-xs text-muted-foreground">{r.assignedTeachers}</span> },
  ];

  return (
    <div>
      <PageHeader
        title="Subjects & Assignments"
        description="Assign subjects to teachers and classrooms (controls who peons can route recordings to)."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Subjects" }]}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelSubjectId(rows[0]?.id ?? "");
                setSelClassroomId(classrooms[0]?.id ?? "");
                setSelTeacherId(teachers[0]?.id ?? "");
                setAssignOpen(true);
              }}
            >
              <Link2 className="size-4" />
              Assign Teacher
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Add Subject
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          rowKey={(r) => r.id}
          emptyTitle="No subjects yet"
          searchFilter={(r, q) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Subject"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saving || !name.trim() || !code.trim() || !deptId} onClick={() => void handleCreateSubject()}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Department</label>
            <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Subject Code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono uppercase" placeholder="CS401" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Subject Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="Computer Networks" />
          </div>
        </div>
      </Modal>

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Teacher to Subject & Classroom"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void handleAssignTeacher()}>Assign</Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Subject</label>
            <select value={selSubjectId} onChange={(e) => setSelSubjectId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {rows.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Classroom</label>
            <select value={selClassroomId} onChange={(e) => setSelClassroomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Teacher</label>
            <select value={selTeacherId} onChange={(e) => setSelTeacherId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
