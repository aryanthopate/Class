"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Video } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SkeletonCard } from "@/components/shared/states";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

export default function StudentLiveRoomPage() {
  const params = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("Student");
  const [session, setSession] = useState<{
    id: string;
    title: string;
    roomSlug: string;
    status: string;
    classroomName: string;
    subjectCode: string;
  } | null>(null);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    async function load() {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", userData.user.id)
            .single();
          if (prof?.full_name) setStudentName(prof.full_name);
        }

        const { data } = await supabase
          .from("live_sessions")
          .select("id, title, livekit_room_name, status, classrooms(name), subjects(code)")
          .eq("id", params.id)
          .single();

        if (data) {
          const c = Array.isArray(data.classrooms) ? data.classrooms[0] : data.classrooms;
          const s = Array.isArray(data.subjects) ? data.subjects[0] : data.subjects;
          setSession({
            id: data.id,
            title: data.title,
            roomSlug: data.livekit_room_name || `classefy-${data.id.slice(0, 8)}`,
            status: data.status,
            classroomName: c?.name ?? "Classroom",
            subjectCode: s?.code ?? "SUB",
          });
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [params.id]);

  if (loading) return <SkeletonCard />;
  if (!session) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-xs text-muted-foreground">
        Live session not found or you are not enrolled in this classroom.
      </div>
    );
  }

  const jitsiUrl = `https://meet.jit.si/${encodeURIComponent(session.roomSlug)}#userInfo.displayName="${encodeURIComponent(
    studentName
  )}"&config.prejoinPageEnabled=false`;

  return (
    <div className="space-y-4">
      <PageHeader
        title={session.title}
        description={`${session.classroomName} · ${session.subjectCode} · Live Class`}
        breadcrumbs={[
          { label: "Student", href: "/student/dashboard" },
          { label: "Classrooms", href: "/student/classrooms" },
          { label: session.title },
        ]}
        actions={<StatusBadge status={session.status} />}
      />

      <div className="overflow-hidden rounded-xl border border-border bg-black shadow-sm">
        <div className="flex items-center justify-between border-b border-border/30 bg-slate-900 px-4 py-2 text-xs text-slate-200">
          <span className="flex items-center gap-2">
            <Video className="size-3.5 text-emerald-400" />
            Live Classroom: <code className="font-mono">{session.roomSlug}</code>
          </span>
          <span className="text-[11px] text-slate-400">Powered by Jitsi Meet (WebRTC)</span>
        </div>
        <iframe
          src={jitsiUrl}
          title={session.title}
          allow="camera; microphone; fullscreen; display-capture; autoplay"
          className="h-[620px] w-full border-0"
        />
      </div>
    </div>
  );
}
