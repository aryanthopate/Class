"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Inbox, Scissors, School, FileCheck2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherDashboardPage() {
  const [counts, setCounts] = useState({ incoming: 0, editing: 0, classrooms: 0 });
  const [recent, setRecent] = useState<Array<{ id: string; title: string; status: string }>>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const [{ data: assigns }, { count: clsCount }] = await Promise.all([
        supabase
          .from("recording_assignments")
          .select("recording_id, status, recordings(title)")
          .eq("teacher_id", userData.user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("classroom_teachers")
          .select("id", { count: "exact", head: true })
          .eq("teacher_id", userData.user.id),
      ]);

      const list = assigns ?? [];
      setCounts({
        incoming: list.filter((a) => a.status === "pending").length,
        editing: list.filter((a) => a.status === "accepted" || a.status === "editing").length,
        classrooms: clsCount ?? 0,
      });

      setRecent(
        list.slice(0, 4).map((a) => {
          const rec = Array.isArray(a.recordings) ? a.recordings[0] : a.recordings;
          return { id: a.recording_id, title: rec?.title ?? "Lecture Recording", status: a.status };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Teacher Workspace"
        description="Review incoming lecture recordings, edit in AI Video Studio, and manage your classrooms."
        breadcrumbs={[{ label: "Teacher" }, { label: "Dashboard" }]}
        actions={
          <Link href="/teacher/inbox">
            <Button size="sm">
              <Inbox className="size-4" />
              Incoming Recordings
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="New Incoming" value={counts.incoming} subtitle="Awaiting review" icon={<Inbox className="size-5" />} />
        <MetricCard title="In Studio" value={counts.editing} subtitle="Accepted / editing" icon={<Scissors className="size-5" />} />
        <MetricCard title="My Classrooms" value={counts.classrooms} subtitle="Assigned divisions" icon={<School className="size-5" />} />
        <MetricCard title="Assessments" value="Active" subtitle="Assignments & quizzes" icon={<FileCheck2 className="size-5" />} />
      </div>

      <section className="mt-6 rounded-lg border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Incoming Recordings</h2>
          <Link href="/teacher/inbox" className="text-xs font-medium text-primary hover:underline">
            Open inbox
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recordings routed to you yet.</p>
        ) : (
          <div className="space-y-2.5">
            {recent.map((item) => (
              <Link
                key={item.id}
                href={`/teacher/inbox/${item.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 hover:bg-muted/40 transition-colors"
              >
                <span className="truncate text-xs font-semibold text-foreground">{item.title}</span>
                <StatusBadge status={item.status} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
