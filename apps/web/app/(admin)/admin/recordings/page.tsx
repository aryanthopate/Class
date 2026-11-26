"use client";

import { useEffect, useState } from "react";
import { HardDrive, Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MetricCard } from "@/components/shared/metric-card";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface RecMonitorRow {
  id: string;
  title: string;
  classroom: string;
  uploader: string;
  size: string;
  status: string;
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const columns: ColumnDef<RecMonitorRow>[] = [
  { key: "title", header: "Recording", sortable: true, sortValue: (r) => r.title, cell: (r) => <span className="font-medium">{r.title}</span> },
  { key: "classroom", header: "Classroom", cell: (r) => r.classroom },
  { key: "uploader", header: "Uploaded By", cell: (r) => r.uploader },
  { key: "size", header: "Size (R2)", cell: (r) => r.size },
  { key: "status", header: "Pipeline Status", cell: (r) => <StatusBadge status={r.status} /> },
];

export default function AdminRecordingsPage() {
  const [rows, setRows] = useState<RecMonitorRow[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("recordings")
        .select("id, title, size_bytes, status, classrooms(name), profiles!recordings_uploaded_by_fkey(full_name)")
        .order("created_at", { ascending: false });

      let sum = 0;
      const mapped: RecMonitorRow[] = (data ?? []).map((r) => {
        const bytes = Number(r.size_bytes ?? 0);
        sum += bytes;
        const c = Array.isArray(r.classrooms) ? r.classrooms[0] : r.classrooms;
        const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
        return {
          id: r.id,
          title: r.title,
          classroom: c?.name ?? "—",
          uploader: p?.full_name ?? "Staff",
          size: formatBytes(bytes),
          status: r.status,
        };
      });
      setTotalBytes(sum);
      setRows(mapped);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Recording Library & R2 Storage"
        description="Monitor recording pipeline activity and Cloudflare R2 free-tier storage usage."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Recordings" }]}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <MetricCard title="Total Recordings" value={rows.length} subtitle="1 original object per lecture" icon={<Video className="size-5" />} />
        <MetricCard title="R2 Storage Used" value={`${formatBytes(totalBytes)} / 10 GB`} subtitle="Free tier (10 GB/mo)" icon={<HardDrive className="size-5" />} />
      </div>
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        emptyTitle="No recordings uploaded yet"
        searchFilter={(r, q) => r.title.toLowerCase().includes(q) || r.classroom.toLowerCase().includes(q)}
      />
    </div>
  );
}
