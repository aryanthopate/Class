"use client";

import { useEffect, useState } from "react";
import { Check, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherDiscussionsPage() {
  const [threads, setThreads] = useState<Array<{ id: string; title: string; student: string; classroom: string; resolved: boolean }>>([]);

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("discussions")
      .select("id, title, is_resolved, classrooms(name), profiles(full_name)")
      .order("created_at", { ascending: false });

    setThreads(
      (data ?? []).map((t) => {
        const c = Array.isArray(t.classrooms) ? t.classrooms[0] : t.classrooms;
        const p = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
        return {
          id: t.id,
          title: t.title,
          student: p?.full_name ?? "Student",
          classroom: c?.name ?? "Classroom",
          resolved: t.is_resolved,
        };
      })
    );
  };

  useEffect(() => {
    void load();
  }, []);

  const markResolved = async (id: string) => {
    const supabase = createClient();
    await supabase.from("discussions").update({ is_resolved: true }).eq("id", id);
    void load();
  };

  return (
    <div>
      <PageHeader
        title="Discussions & Doubts"
        description="Reply to student questions tied to lectures and mark threads resolved."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Discussions" }]}
      />

      {threads.length === 0 ? (
        <EmptyState title="No student doubts posted yet" />
      ) : (
        <div className="space-y-3">
          {threads.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div className="flex items-center gap-3">
                <MessageSquare className="size-4 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{t.title}</p>
                  <p className="text-muted-foreground">{t.student} · {t.classroom}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone={t.resolved ? "success" : "warning"} label={t.resolved ? "Resolved" : "Open"} />
                {!t.resolved && (
                  <Button variant="outline" size="xs" onClick={() => void markResolved(t.id)}>
                    <Check className="size-3.5" />
                    Resolve
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
