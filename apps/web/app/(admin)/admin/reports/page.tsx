"use client";

import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Users, Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function AdminReportsPage() {
  const [stats, setStats] = useState({ teachers: 0, students: 0, recordings: 0, published: 0 });

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function load() {
      const [t, s, r, p] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
        supabase.from("recordings").select("id", { count: "exact", head: true }),
        supabase.from("recording_publications").select("id", { count: "exact", head: true }).is("unpublished_at", null),
      ]);
      setStats({
        teachers: t.count ?? 0,
        students: s.count ?? 0,
        recordings: r.count ?? 0,
        published: p.count ?? 0,
      });
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Institution Reports"
        description="Live counts across faculty, students, and lecture publications."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Reports" }]}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Active Teachers" value={stats.teachers} icon={<Users className="size-5" />} />
        <MetricCard title="Enrolled Students" value={stats.students} icon={<CheckCircle2 className="size-5" />} />
        <MetricCard title="Total Recordings" value={stats.recordings} icon={<Video className="size-5" />} />
        <MetricCard title="Published References" value={stats.published} icon={<BarChart3 className="size-5" />} />
      </div>
    </div>
  );
}
