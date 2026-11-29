"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface DeptRow {
  id: string;
  name: string;
  code: string;
  hod: string;
}

export default function AdminDepartmentsPage() {
  const { toast } = useToast();
  const [depts, setDepts] = useState<DeptRow[]>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [hodId, setHodId] = useState("");

  const loadData = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const [{ data: d }, { data: t }] = await Promise.all([
      supabase.from("departments").select("id, name, code, profiles(full_name)").order("name"),
      supabase.from("profiles").select("id, full_name").eq("role", "teacher").order("full_name"),
    ]);

    setTeachers(t ?? []);
    setDepts(
      (d ?? []).map((row) => {
        const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          id: row.id,
          name: row.name,
          code: row.code,
          hod: p?.full_name ?? "Unassigned",
        };
      })
    );
  };

  useEffect(() => {
    void loadData();
  }, []);

  const columns: ColumnDef<DeptRow>[] = [
    { key: "code", header: "Code", sortable: true, sortValue: (r) => r.code, cell: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
    { key: "name", header: "Department", sortable: true, sortValue: (r) => r.name, cell: (r) => <span className="font-medium">{r.name}</span> },
    { key: "hod", header: "HOD", cell: (r) => r.hod },
  ];

  const handleAdd = async () => {
    if (saving || !name.trim() || !code.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      const { error } = await supabase.from("departments").insert({
        institution_id: prof.institution_id,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        hod_id: hodId || null,
      });

      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }

      setOpen(false);
      setName("");
      setCode("");
      setHodId("");
      toast({ title: "Department created", tone: "success" });
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Departments"
        description="Manage academic departments and assign Heads of Department (HOD)."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Departments" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Add Department
          </Button>
        }
      />

      <DataTable
        data={depts}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No departments yet"
        searchFilter={(r, q) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create Department"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saving || !name.trim() || !code.trim()} onClick={() => void handleAdd()}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Department Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3" placeholder="Electronics & Telecommunication" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Code</label>
            <input value={code} onChange={(e) => setCode(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono uppercase" placeholder="ENTC" />
          </div>
          <div>
            <label className="mb-1 block font-medium">HOD (optional)</label>
            <select value={hodId} onChange={(e) => setHodId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="">Unassigned</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
