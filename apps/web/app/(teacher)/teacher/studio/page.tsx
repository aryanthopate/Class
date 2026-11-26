"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Scissors } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherStudioIndexPage() {
  const [drafts, setDrafts] = useState<Array<{ assignmentId: string; title: string; classroom: string; status: string }>>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data } = await supabase
        .from("recording_assignments")
        .select("id, status, recordings(title, classrooms(name))")
        .eq("teacher_id", userData.user.id)
        .in("status", ["accepted", "editing", "ready_to_publish", "published"])
        .order("updated_at", { ascending: false });

      setDrafts(
        (data ?? []).map((d) => {
          const rec = Array.isArray(d.recordings) ? d.recordings[0] : d.recordings;
          const clsRaw = rec && Array.isArray(rec.classrooms) ? rec.classrooms[0] : rec?.classrooms;
          const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
          return {
            assignmentId: d.id,
            title: rec?.title ?? "Untitled Lecture",
            classroom: cls?.name ?? "—",
            status: d.status,
          };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="AI Video Studio"
        description="Select an accepted recording assignment to edit its non-destructive EDL."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "AI Video Studio" }]}
      />
      {drafts.length === 0 ? (
        <EmptyState title="No accepted recordings ready for Studio" description="Accept a recording in Incoming Recordings first." />
      ) : (
        <div className="space-y-3">
          {drafts.map((d) => (
            <div key={d.assignmentId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div>
                <p className="font-semibold text-foreground">{d.title}</p>
                <p className="text-muted-foreground">{d.classroom}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={d.status} />
                <Link href={`/teacher/studio/${d.assignmentId}`}>
                  <Button size="xs">
                    <Scissors className="size-3.5" />
                    Open Studio
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
