"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function PeonSchedulePage() {
  const [schedule, setSchedule] = useState<Array<{ id: string; day: string; time: string; room: string; classroom: string; subject: string }>>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("timetable_entries")
        .select("id, day_of_week, start_time, end_time, classrooms(name), subjects(code, name), rooms(name)")
        .order("day_of_week")
        .order("start_time");

      setSchedule(
        (data ?? []).map((s) => {
          const c = Array.isArray(s.classrooms) ? s.classrooms[0] : s.classrooms;
          const sub = Array.isArray(s.subjects) ? s.subjects[0] : s.subjects;
          const r = Array.isArray(s.rooms) ? s.rooms[0] : s.rooms;
          return {
            id: s.id,
            day: DAYS[s.day_of_week] ?? "Day",
            time: `${s.start_time.slice(0, 5)} – ${s.end_time.slice(0, 5)}`,
            room: r?.name ?? "—",
            classroom: c?.name ?? "—",
            subject: sub ? `${sub.code} · ${sub.name}` : "—",
          };
        })
      );
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Recording Schedule"
        description="Scheduled physical lectures from your institution's timetable."
        breadcrumbs={[{ label: "Peon", href: "/peon/dashboard" }, { label: "Schedule" }]}
      />
      {schedule.length === 0 ? (
        <EmptyState title="No scheduled lectures yet" description="Lectures added to the institution timetable will appear here." />
      ) : (
        <div className="space-y-3">
          {schedule.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div>
                <p className="font-semibold text-foreground">{s.subject}</p>
                <p className="text-muted-foreground">{s.day} · {s.time} · {s.room} · {s.classroom}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status="pending" label="Scheduled" />
                <Link href="/peon/upload">
                  <Button variant="outline" size="xs">
                    <UploadCloud className="size-3.5" />
                    Upload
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
