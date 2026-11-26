"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { VideoPreview } from "@/components/shared/video-preview";
import { StatusBadge } from "@/components/shared/status-badge";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api-client";
import { WakingUpBanner } from "@/components/shared/states";
import type { EdlDocument } from "@classefy/shared";

const SAMPLE_PUBLISHED_EDL: EdlDocument = {
  version: 1,
  source: "inst/demo/recordings/rec-1/original.mp4",
  cuts: [{ id: "c1", start: 120.4, end: 127.6, reason: "long_pause" }],
  trim: { start: 0, end: 2700 },
  chapters: [
    { t: 0, title: "Introduction" },
    { t: 420, title: "In-order & Pre-order Traversal" },
  ],
  subtitles_enabled: true,
};

export default function StudentRecordingPlayerPage() {
  const params = useParams<{ id: string }>();
  const storageKey = `classefy:resume:${params.id}`;
  const [resumeTime, setResumeTime] = useState(0);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      const parsed = Number(saved);
      if (!Number.isNaN(parsed) && parsed > 0) setResumeTime(parsed);
    }

    async function loadPlayback() {
      try {
        const supabase = createClient();
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) return;
        const res = await apiFetch<{ url: string }>(`/api/recordings/${params.id}/play`, {
          token,
          onWakingUp: setWakingUp,
        });
        setSignedUrl(res.url);
      } catch {
        // Fallback when running without live keys
      }
    }
    void loadPlayback();
  }, [storageKey, params.id]);

  return (
    <div>
      <PageHeader
        title="Binary Trees & Traversal"
        description="Published by Prof. Mehta · FY-Comp-A · CS201"
        breadcrumbs={[
          { label: "Student", href: "/student/dashboard" },
          { label: "Recordings", href: "/student/recordings" },
          { label: params.id },
        ]}
        actions={<StatusBadge status="published" />}
      />

      <WakingUpBanner visible={wakingUp} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <VideoPreview
            src={signedUrl}
            title="Binary Trees & Traversal"
            edl={SAMPLE_PUBLISHED_EDL}
            applyEdl
            initialTime={resumeTime}
            onTimeUpdate={(sec) => {
              if (sec > 2) window.localStorage.setItem(storageKey, String(Math.floor(sec)));
            }}
          />
        </div>

        <aside className="rounded-lg border border-border bg-card p-5 space-y-4">
          <h2 className="text-sm font-semibold">Chapters</h2>
          <ul className="space-y-2 text-xs">
            {SAMPLE_PUBLISHED_EDL.chapters.map((ch) => (
              <li key={ch.t} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <span className="font-medium">{ch.title}</span>
                <span className="text-muted-foreground tabular-nums">
                  {Math.floor(ch.t / 60)}:{String(ch.t % 60).padStart(2, "0")}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
