"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface HistoryRow {
  id: string;
  title: string;
  classroom: string;
  teachers: string;
  status: string;
  date: string;
}

const columns: ColumnDef<HistoryRow>[] = [
  { key: "title", header: "Lecture", sortable: true, sortValue: (r) => r.title, cell: (r) => <span className="font-medium">{r.title}</span> },
  { key: "classroom", header: "Classroom", cell: (r) => r.classroom },
  { key: "teachers", header: "Teacher Responses", cell: (r) => <span className="text-xs text-muted-foreground">{r.teachers}</span> },
  { key: "date", header: "Date", sortable: true, sortValue: (r) => r.date, cell: (r) => r.date },
  { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
];

export default function PeonHistoryPage() {
  const [rows, setRows] = useState<HistoryRow[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("recordings")
        .select(
          "id, title, lecture_date, status, classrooms(name), recording_assignments(status, rejection_reason, profiles(full_name))"
        )
        .order("created_at", { ascending: false });

      const mapped: HistoryRow[] = (data ?? []).map((r) => {
        const cls = Array.isArray(r.classrooms) ? r.classrooms[0] : r.classrooms;
        const assigns = Array.isArray(r.recording_assignments) ? r.recording_assignments : [];
        const teacherSummary =
          assigns
            .map((a) => {
              const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
              const reason = a.rejection_reason ? `: "${a.rejection_reason}"` : "";
              return `${p?.full_name ?? "Teacher"} (${a.status}${reason})`;
            })
            .join(", ") || "Not routed yet";

        return {
          id: r.id,
          title: r.title,
          classroom: cls?.name ?? "—",
          teachers: teacherSummary,
          status: r.status,
          date: r.lecture_date,
        };
      });
      setRows(mapped);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Recording History"
        description="Track uploaded lectures and individual teacher responses."
        breadcrumbs={[{ label: "Peon", href: "/peon/dashboard" }, { label: "History" }]}
      />
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No recordings uploaded yet"
        emptyDescription="Use Upload Lecture to send your first recording to teachers."
        searchFilter={(r, q) =>
          r.title.toLowerCase().includes(q) || r.classroom.toLowerCase().includes(q)
        }
      />
    </div>
  );
}
