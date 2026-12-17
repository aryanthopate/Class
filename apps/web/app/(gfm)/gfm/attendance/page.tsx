"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/shared/metric-card";
import { ClipboardCheck, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function GfmAttendancePage() {
  const [classroomName, setClassroomName] = useState("My Class");
  const [studentCount, setStudentCount] = useState(0);
  const [avgPct, setAvgPct] = useState("—");
  const [below75, setBelow75] = useState(0);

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

      const [{ count: memberCount }, { data: sessions }] = await Promise.all([
        supabase
          .from("classroom_members")
          .select("id", { count: "exact", head: true })
          .eq("classroom_id", gfmRole.classroom_id)
          .eq("status", "approved"),
        supabase
          .from("attendance_sessions")
          .select("id")
          .eq("classroom_id", gfmRole.classroom_id),
      ]);

      setStudentCount(memberCount ?? 0);
      const sessionIds = (sessions ?? []).map((s) => s.id);
      if (sessionIds.length === 0) {
        setAvgPct("100%");
        setBelow75(0);
        return;
      }

      const { data: records } = await supabase
        .from("attendance_records")
        .select("student_id, status")
        .in("session_id", sessionIds);

      const all = records ?? [];
      if (all.length === 0) {
        setAvgPct("—");
        return;
      }

      const present = all.filter((r) => r.status === "present" || r.status === "late").length;
      setAvgPct(`${Math.round((present / all.length) * 100)}%`);

      const byStudent = new Map<string, { present: number; total: number }>();
      for (const r of all) {
        const cur = byStudent.get(r.student_id) ?? { present: 0, total: 0 };
        cur.total += 1;
        if (r.status === "present" || r.status === "late") cur.present += 1;
        byStudent.set(r.student_id, cur);
      }
      let low = 0;
      for (const v of byStudent.values()) {
        if ((v.present / v.total) * 100 < 75) low += 1;
      }
      setBelow75(low);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title={`Class Attendance Overview · ${classroomName}`}
        description="Monitor live class attendance rates across subjects."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Attendance" }]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard
          title="Class Average"
          value={avgPct}
          subtitle={`${studentCount} approved student${studentCount === 1 ? "" : "s"}`}
          icon={<ClipboardCheck className="size-5" />}
        />
        <MetricCard
          title="Below 75% Threshold"
          value={below75}
          subtitle="Students needing follow-up"
          icon={<AlertTriangle className="size-5" />}
        />
      </div>
    </div>
  );
}
