"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function GfmTimetablePage() {
  const [slots, setSlots] = useState<Array<{ id: string; day: number; time: string; subject: string; teacher: string; room: string }>>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: roles } = await supabase
        .from("classroom_roles")
        .select("classroom_id")
        .eq("teacher_id", userData.user.id)
        .eq("role", "gfm");
      const cids = (roles ?? []).map((r) => r.classroom_id);
      if (cids.length === 0) return;

      const { data } = await supabase
        .from("timetable_entries")
        .select("id, day_of_week, start_time, end_time, subjects(code, name), profiles(full_name), rooms(name)")
        .in("classroom_id", cids)
        .order("day_of_week")
        .order("start_time");

      setSlots(
        (data ?? []).map((s) => {
          const sub = Array.isArray(s.subjects) ? s.subjects[0] : s.subjects;
          const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
          const r = Array.isArray(s.rooms) ? s.rooms[0] : s.rooms;
          return {
            id: s.id,
            day: s.day_of_week,
            time: `${s.start_time.slice(0, 5)} – ${s.end_time.slice(0, 5)}`,
            subject: sub ? `${sub.code} · ${sub.name}` : "—",
            teacher: p?.full_name ?? "—",
            room: r?.name ?? "—",
          };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Class Timetable"
        description="Weekly schedule for your GFM-managed classroom."
        breadcrumbs={[{ label: "GFM", href: "/gfm/dashboard" }, { label: "Timetable" }]}
      />
      {slots.length === 0 ? (
        <EmptyState title="No timetable slots configured yet" />
      ) : (
        <div className="space-y-3">
          {slots.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div>
                <p className="font-semibold">{s.subject}</p>
                <p className="text-muted-foreground">{DAYS[s.day]} · {s.time} · {s.room}</p>
              </div>
              <StatusBadge tone="primary" label={s.teacher} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
