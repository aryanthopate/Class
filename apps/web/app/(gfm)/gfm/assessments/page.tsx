"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface AssessmentRow {
  id: string;
  title: string;
  kind: string;
  due: string;
  badge: string;
}

export default function GfmAssessmentsPage() {
  const [classroomName, setClassroomName] = useState("My Class");
  const [items, setItems] = useState<AssessmentRow[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data: gfmRole } = await supabase
        .from("classroom_roles")
        .select("classroom_id, classrooms(name)")
        .eq("teacher_id", userData.user.id)
        .eq("role", "gfm")
        .limit(1)
        .maybeSingle();

      if (!gfmRole) return;
      const clsRaw = Array.isArray(gfmRole.classrooms) ? gfmRole.classrooms[0] : gfmRole.classrooms;
      const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
      if (cls?.name) setClassroomName(cls.name);

      const [{ data: assigns }, { data: quizzes }] = await Promise.all([
        supabase
          .from("assignments")
          .select("id, title, due_at, is_published")
          .eq("classroom_id", gfmRole.classroom_id)
          .order("created_at", { ascending: false }),
        supabase
          .from("quizzes")
          .select("id, title, is_published, created_at")
          .eq("classroom_id", gfmRole.classroom_id)
          .order("created_at", { ascending: false }),
      ]);

      const merged: AssessmentRow[] = [
        ...(assigns ?? []).map((a) => ({
          id: `a-${a.id}`,
          title: a.title,
          kind: "Assignment",
          due: a.due_at ? new Date(a.due_at).toLocaleDateString() : "No due date",
          badge: a.is_published ? "published" : "draft",
        })),
        ...(quizzes ?? []).map((q) => ({
          id: `q-${q.id}`,
          title: q.title,
          kind: "Quiz",
          due: new Date(q.created_at).toLocaleDateString(),
          badge: q.is_published ? "published" : "draft",
        })),
      ];
      setItems(merged);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title={`Class Assessments · ${classroomName}`}
        description="Read-only overview of assignments and quizzes for your class (owned by subject teachers)."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Assessments" }]}
      />
      {items.length === 0 ? (
        <EmptyState
          title="No assignments or quizzes yet"
          description="Assignments and quizzes created for this classroom will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div>
                <p className="font-semibold">{a.title}</p>
                <p className="text-muted-foreground">{a.kind} · {a.due}</p>
              </div>
              <StatusBadge status={a.badge} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
