"use client";

import { useEffect, useRef, useState } from "react";
import type { EdlDocument } from "@classefy/shared";
import { cn } from "@/lib/utils";

export function VideoPreview({
  src,
  title,
  edl,
  applyEdl = true,
  initialTime = 0,
  onTimeUpdate,
  onDurationLoaded,
  vttUrl,
  className,
}: {
  src?: string | null;
  title?: string;
  edl?: EdlDocument | null;
  applyEdl?: boolean;
  initialTime?: number;
  onTimeUpdate?: (seconds: number) => void;
  onDurationLoaded?: (durationSec: number) => void;
  vttUrl?: string | null;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (initialTime > 0 && Math.abs(el.currentTime - initialTime) > 1) {
      el.currentTime = initialTime;
    }
  }, [initialTime, src]);

  useEffect(() => {
    const el = videoRef.current;
    if (el) el.playbackRate = playbackRate;
  }, [playbackRate]);

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;

    if (applyEdl && edl) {
      if (edl.trim.start > 0 && t < edl.trim.start) {
        el.currentTime = edl.trim.start;
        return;
      }
      if (edl.trim.end > 0 && t >= edl.trim.end) {
        el.pause();
        return;
      }
      const activeCut = edl.cuts.find((c) => t >= c.start && t < c.end);
      if (activeCut) {
        el.currentTime = activeCut.end;
        return;
      }
    }

    onTimeUpdate?.(t);
  };

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-slate-950", className)}>
      {src ? (
        <video
          ref={videoRef}
          src={src}
          controls
          playsInline
          onLoadedMetadata={() => {
            const d = videoRef.current?.duration;
            if (d && Number.isFinite(d) && d > 0) {
              setDurationSec(Math.round(d));
              onDurationLoaded?.(Math.round(d));
            }
          }}
          onTimeUpdate={handleTimeUpdate}
          className="aspect-video w-full bg-black"
          title={title}
        >
          {vttUrl && (
            <track kind="subtitles" src={vttUrl} srcLang="en" label="English" default />
          )}
        </video>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center text-xs text-slate-400">
          Video stream unavailable
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-300">
        <span className="truncate font-medium">
          {title ?? "Lecture Player"}
          {durationSec > 0 && (
            <span className="ml-2 text-slate-400 tabular-nums">
              ({Math.floor(durationSec / 60)}:{String(durationSec % 60).padStart(2, "0")})
            </span>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          {[1, 1.25, 1.5, 2].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => setPlaybackRate(rate)}
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                playbackRate === rate
                  ? "bg-primary text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              )}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
