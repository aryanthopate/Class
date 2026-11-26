"use client";

import { useEffect, useState } from "react";
import { School } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, SkeletonCard } from "@/components/shared/states";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function TeacherClassroomsPage() {
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string; subject: string; isGfm: boolean }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    async function load() {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) return;

        const [{ data: sa }, { data: ct }, { data: gfm }] = await Promise.all([
          supabase
            .from("subject_assignments")
            .select("id, classroom_id, classrooms(name), subjects(code, name)")
            .eq("teacher_id", userData.user.id),
          supabase
            .from("classroom_teachers")
            .select("id, classroom_id, classrooms(name)")
            .eq("teacher_id", userData.user.id),
          supabase
            .from("classroom_roles")
            .select("classroom_id")
            .eq("teacher_id", userData.user.id)
            .eq("role", "gfm"),
        ]);

        const gfmSet = new Set((gfm ?? []).map((g) => g.classroom_id));
        const items = (sa ?? []).map((row) => {
          const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
          const s = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
          return {
            id: row.id,
            classroomId: row.classroom_id,
            name: c?.name ?? "Classroom",
            subject: s ? `${s.code} · ${s.name}` : "Subject",
            isGfm: gfmSet.has(row.classroom_id),
          };
        });

        const coveredClassrooms = new Set(items.map((i) => i.classroomId));
        for (const row of ct ?? []) {
          if (!coveredClassrooms.has(row.classroom_id)) {
            const c = Array.isArray(row.classrooms) ? row.classrooms[0] : row.classrooms;
            items.push({
              id: row.id,
              classroomId: row.classroom_id,
              name: c?.name ?? "Classroom",
              subject: "Assigned Classroom",
              isGfm: gfmSet.has(row.classroom_id),
            });
          }
        }

        setClassrooms(items);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="My Classrooms & Subjects"
        description="Classrooms and subjects assigned to you by your Institution Admin."
        breadcrumbs={[{ label: "Teacher", href: "/teacher/dashboard" }, { label: "Classrooms" }]}
      />
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : classrooms.length === 0 ? (
        <EmptyState title="No classrooms assigned yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {classrooms.map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <School className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">{c.name}</h3>
                </div>
                {c.isGfm && <StatusBadge tone="indigo" label="GFM" />}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">{c.subject}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
