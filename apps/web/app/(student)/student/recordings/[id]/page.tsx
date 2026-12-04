"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { VideoPreview } from "@/components/shared/video-preview";
import { StatusBadge } from "@/components/shared/status-badge";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";
import { apiFetch } from "@/lib/api-client";
import { WakingUpBanner } from "@/components/shared/states";
import type { EdlDocument } from "@classefy/shared";

export default function StudentRecordingPlayerPage() {
  const params = useParams<{ id: string }>();
  const storageKey = `classefy:resume:${params.id}`;
  const [resumeTime, setResumeTime] = useState(0);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [wakingUp, setWakingUp] = useState(false);
  const [title, setTitle] = useState("Lecture Recording");
  const [subtitle, setSubtitle] = useState("Loading lecture details...");
  const [description, setDescription] = useState<string | null>(null);
  const [edl, setEdl] = useState<EdlDocument | undefined>(undefined);
  const [playError, setPlayError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      const parsed = Number(saved);
      if (!Number.isNaN(parsed) && parsed > 0) setResumeTime(parsed);
    }

    async function loadPlayback() {
      if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
      try {
        const supabase = createClient();

        const [{ data: pub }, { data: sessionData }] = await Promise.all([
          supabase
            .from("recording_publications")
            .select(
              "title, description, edit_id, recordings(title, lecture_date, classrooms(name), subjects(code, name)), profiles!recording_publications_published_by_fkey(full_name), recording_edits(edl)"
            )
            .eq("recording_id", params.id)
            .is("unpublished_at", null)
            .neq("visibility", "private")
            .order("published_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase.auth.getSession(),
        ]);

        if (pub) {
          const rec = Array.isArray(pub.recordings) ? pub.recordings[0] : pub.recordings;
          const clsRaw = rec && Array.isArray(rec.classrooms) ? rec.classrooms[0] : rec?.classrooms;
          const cls = Array.isArray(clsRaw) ? clsRaw[0] : clsRaw;
          const subRaw = rec && Array.isArray(rec.subjects) ? rec.subjects[0] : rec?.subjects;
          const sub = Array.isArray(subRaw) ? subRaw[0] : subRaw;
          const teacherRaw = Array.isArray(pub.profiles) ? pub.profiles[0] : pub.profiles;
          const teacher = Array.isArray(teacherRaw) ? teacherRaw[0] : teacherRaw;
          const editRaw = Array.isArray(pub.recording_edits) ? pub.recording_edits[0] : pub.recording_edits;
          const edit = Array.isArray(editRaw) ? editRaw[0] : editRaw;

          setTitle(pub.title ?? rec?.title ?? "Lecture Recording");
          setDescription(pub.description ?? null);
          const parts = [
            teacher?.full_name ? `Published by ${teacher.full_name}` : null,
            cls?.name ?? null,
            sub ? `${sub.code} · ${sub.name}` : null,
          ].filter(Boolean);
          setSubtitle(parts.join(" · ") || "Published Lecture");
          if (edit?.edl) {
            setEdl(edit.edl as EdlDocument);
          }
        }

        const token = sessionData.session?.access_token;
        if (!token) return;
        const res = await apiFetch<{ url: string }>(`/api/recordings/${params.id}/play`, {
          token,
          onWakingUp: setWakingUp,
        });
        setSignedUrl(res.url);
      } catch (err) {
        setPlayError(err instanceof Error ? err.message : "Could not load video stream");
      }
    }
    void loadPlayback();
  }, [storageKey, params.id]);

  const chapters = edl?.chapters ?? [];

  return (
    <div>
      <PageHeader
        title={title}
        description={subtitle}
        breadcrumbs={[
          { label: "Student", href: "/student/dashboard" },
          { label: "Recordings", href: "/student/recordings" },
          { label: title },
        ]}
        actions={<StatusBadge status="published" />}
      />

      <WakingUpBanner visible={wakingUp} />

      {playError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC5353]">
          {playError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <VideoPreview
            src={signedUrl}
            title={title}
            edl={edl}
            applyEdl={Boolean(edl)}
            initialTime={resumeTime}
            onTimeUpdate={(sec) => {
              if (sec > 2) window.localStorage.setItem(storageKey, String(Math.floor(sec)));
            }}
          />
          {description && (
            <div className="rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground">
              {description}
            </div>
          )}
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-semibold">Chapters</h2>
          {chapters.length === 0 ? (
            <p className="text-xs text-muted-foreground">No chapters added for this lecture.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {chapters.map((ch) => (
                <li key={ch.t} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <span className="font-medium">{ch.title}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {Math.floor(ch.t / 60)}:{String(ch.t % 60).padStart(2, "0")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
