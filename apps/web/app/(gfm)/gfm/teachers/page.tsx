"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface TeacherDirRow {
  id: string;
  name: string;
  subject: string;
  classroom: string;
}

const columns: ColumnDef<TeacherDirRow>[] = [
  { key: "name", header: "Teacher", sortable: true, sortValue: (r) => r.name, cell: (r) => <span className="font-medium">{r.name}</span> },
  { key: "subject", header: "Subject", cell: (r) => r.subject },
  { key: "classroom", header: "Classroom", cell: (r) => <StatusBadge tone="indigo" label={r.classroom} /> },
];

export default function GfmTeachersPage() {
  const [rows, setRows] = useState<TeacherDirRow[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: roles } = await supabase
        .from("classroom_roles")
        .select("classroom_id")
        .eq("teacher_id", userData.user.id)
        .eq("role", "gfm");
      const cids = (roles ?? []).map((r) => r.classroom_id);
      if (cids.length === 0) return;

      const { data } = await supabase
        .from("subject_assignments")
        .select("id, classrooms(name), subjects(code, name), profiles(full_name)")
        .in("classroom_id", cids);

      setRows(
        (data ?? []).map((row) => {
          const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
          const s = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
          const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
          return {
            id: row.id,
            name: p?.full_name ?? "Teacher",
            subject: s ? `${s.code} · ${s.name}` : "—",
            classroom: c?.name ?? "—",
          };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Assigned Teachers"
        description="Teachers assigned to subjects in your GFM classroom(s)."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Teachers" }]}
      />
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No teachers assigned yet"
        searchFilter={(r, q) => r.name.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q)}
      />
    </div>
  );
}
