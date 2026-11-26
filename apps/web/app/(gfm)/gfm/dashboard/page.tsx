"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, Megaphone, Users, ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function GfmDashboardPage() {
  const [classroomName, setClassroomName] = useState<string | null>(null);
  const [counts, setCounts] = useState({ students: 0, teachers: 0, announcements: 0, sessions: 0 });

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
      setClassroomName(cls?.name ?? "Assigned Class");

      const cid = gfmRole.classroom_id;
      const [stu, tch, ann, att] = await Promise.all([
        supabase.from("classroom_members").select("id", { count: "exact", head: true }).eq("classroom_id", cid),
        supabase.from("classroom_teachers").select("id", { count: "exact", head: true }).eq("classroom_id", cid),
        supabase.from("announcements").select("id", { count: "exact", head: true }).eq("classroom_id", cid),
        supabase.from("attendance_sessions").select("id", { count: "exact", head: true }).eq("classroom_id", cid),
      ]);

      setCounts({
        students: stu.count ?? 0,
        teachers: tch.count ?? 0,
        announcements: ann.count ?? 0,
        sessions: att.count ?? 0,
      });
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title={classroomName ? `Class Admin (GFM) · ${classroomName}` : "Class Admin (GFM) Dashboard"}
        description="Manage class-wide communication and monitor your assigned classroom."
        breadcrumbs={[{ label: "GFM" }, { label: "Dashboard" }]}
        actions={
          <Link href="/gfm/announcements">
            <Button size="sm">
              <Megaphone className="size-4" />
              New Announcement
            </Button>
          </Link>
        }
      />

      {!classroomName ? (
        <EmptyState
          title="No GFM classroom assigned"
          description="An Institution Admin can assign GFM permission to you on a classroom in Admin → Classrooms."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Students" value={counts.students} subtitle={classroomName} icon={<GraduationCap className="size-5" />} />
          <MetricCard title="Teachers" value={counts.teachers} subtitle="Assigned to class" icon={<Users className="size-5" />} />
          <MetricCard title="Announcements" value={counts.announcements} subtitle="Class notices" icon={<Megaphone className="size-5" />} />
          <MetricCard title="Attendance Sessions" value={counts.sessions} subtitle="Recorded sessions" icon={<ClipboardCheck className="size-5" />} />
        </div>
      )}
    </div>
  );
}
