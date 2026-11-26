"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface AuditRow {
  id: string;
  action: string;
  actor: string;
  entity: string;
  timestamp: string;
}

const columns: ColumnDef<AuditRow>[] = [
  { key: "action", header: "Action", sortable: true, sortValue: (r) => r.action, cell: (r) => <StatusBadge tone="indigo" label={r.action} /> },
  { key: "actor", header: "Actor", cell: (r) => <span className="font-medium">{r.actor}</span> },
  { key: "entity", header: "Entity", cell: (r) => <span className="font-mono text-xs text-muted-foreground">{r.entity}</span> },
  { key: "timestamp", header: "Timestamp", sortable: true, sortValue: (r) => r.timestamp, cell: (r) => r.timestamp },
];

export default function AdminAuditLogsPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("audit_logs")
        .select("id, action, entity_type, entity_id, created_at, profiles(full_name)")
        .order("created_at", { ascending: false })
        .limit(100);

      setRows(
        (data ?? []).map((a) => {
          const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
          return {
            id: a.id,
            action: a.action,
            actor: p?.full_name ?? "System",
            entity: `${a.entity_type}:${a.entity_id ?? "—"}`,
            timestamp: new Date(a.created_at).toLocaleString(),
          };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        description="Append-only security and academic action log (RLS: no update or delete)."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Audit Logs" }]}
      />
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No audit logs yet"
        searchFilter={(r, q) => r.action.toLowerCase().includes(q) || r.actor.toLowerCase().includes(q)}
      />
    </div>
  );
}
