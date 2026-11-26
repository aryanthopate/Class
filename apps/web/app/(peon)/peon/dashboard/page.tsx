"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Send, UploadCloud, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function PeonDashboardPage() {
  const [counts, setCounts] = useState({ total: 0, uploaded: 0, sent: 0, failed: 0 });
  const [recent, setRecent] = useState<Array<{ id: string; title: string; status: string }>>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("recordings")
        .select("id, title, status")
        .order("created_at", { ascending: false });

      const list = data ?? [];
      setCounts({
        total: list.length,
        uploaded: list.filter((r) => r.status === "uploaded").length,
        sent: list.filter((r) => r.status === "sent_to_teachers" || r.status === "published").length,
        failed: list.filter((r) => r.status === "failed" || r.status === "rejected").length,
      });
      setRecent(list.slice(0, 4));
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Recording Staff Dashboard"
        description="Record physical lectures, upload to R2, and route to authorized teachers."
        breadcrumbs={[{ label: "Peon" }, { label: "Dashboard" }]}
        actions={
          <Link href="/peon/upload">
            <Button size="sm">
              <UploadCloud className="size-4" />
              Upload Lecture
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Total Uploads" value={counts.total} subtitle="Your institution" icon={<UploadCloud className="size-5" />} />
        <MetricCard title="Uploaded" value={counts.uploaded} subtitle="Ready to route" icon={<CheckCircle2 className="size-5" />} />
        <MetricCard title="Routed to Teachers" value={counts.sent} subtitle="In teacher workflow" icon={<Send className="size-5" />} />
        <MetricCard title="Failed / Rejected" value={counts.failed} subtitle="Needs attention" icon={<AlertCircle className="size-5" />} />
      </div>

      <section className="mt-6 rounded-lg border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Recordings</h2>
          <Link href="/peon/history" className="text-xs font-medium text-primary hover:underline">
            View history
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recordings uploaded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {recent.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="truncate text-xs font-semibold text-foreground">{r.title}</span>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
