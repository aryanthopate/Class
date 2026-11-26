"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

interface PublishedLecture {
  recordingId: string;
  title: string;
  subject: string;
  teacher: string;
  date: string;
}

export default function StudentRecordingsPage() {
  const [lectures, setLectures] = useState<PublishedLecture[]>([]);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();

    async function load() {
      const { data } = await supabase
        .from("recording_publications")
        .select(
          "recording_id, title, published_at, recordings(title, lecture_date, subjects(code, name)), profiles!recording_publications_published_by_fkey(full_name)"
        )
        .is("unpublished_at", null)
        .neq("visibility", "private")
        .order("published_at", { ascending: false });

      const mapped: PublishedLecture[] = (data ?? []).map((p) => {
        const rec = Array.isArray(p.recordings) ? p.recordings[0] : p.recordings;
        const subRaw = rec && Array.isArray(rec.subjects) ? rec.subjects[0] : rec?.subjects;
        const sub = Array.isArray(subRaw) ? subRaw[0] : subRaw;
        const pubBy = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
        return {
          recordingId: p.recording_id,
          title: p.title ?? rec?.title ?? "Lecture Recording",
          subject: sub ? `${sub.code} · ${sub.name}` : "Lecture",
          teacher: pubBy?.full_name ?? "Teacher",
          date: rec?.lecture_date ?? p.published_at.slice(0, 10),
        };
      });
      setLectures(mapped);
    }
    void load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Published Lecture Recordings"
        description="Only published lectures from your authorized classrooms appear here."
        breadcrumbs={[{ label: "Student", href: "/student/dashboard" }, { label: "Recordings" }]}
      />

      {lectures.length === 0 ? (
        <EmptyState
          title="No published lectures yet"
          description="Published recordings from your enrolled classrooms will appear here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lectures.map((lec) => (
            <div key={lec.recordingId} className="flex flex-col justify-between rounded-lg border border-border bg-card p-5 shadow-xs">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <StatusBadge status="published" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{lec.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{lec.subject}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {lec.teacher} · {lec.date}
                </p>
              </div>
              <Link href={`/student/recordings/${lec.recordingId}`} className="mt-4">
                <Button size="sm" className="w-full">
                  <PlayCircle className="size-4" />
                  Watch Lecture
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
