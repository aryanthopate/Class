import type { EdlCut, EdlCutReason, EdlDocument } from "./index.js";

export type PauseClassification = "keep" | "flag" | "suggest_cut";

export const PAUSE_THRESHOLDS = {
  KEEP_MAX_SEC: 1.5,
  FLAG_MAX_SEC: 4.0,
  LEAVE_BEHIND_SEC: 0.4,
} as const;

export function classifyPause(durationSec: number): PauseClassification {
  if (durationSec < PAUSE_THRESHOLDS.KEEP_MAX_SEC) return "keep";
  if (durationSec <= PAUSE_THRESHOLDS.FLAG_MAX_SEC) return "flag";
  return "suggest_cut";
}

export function buildSuggestedCutFromSilence(params: {
  id: string;
  silenceStart: number;
  silenceEnd: number;
}): { classification: PauseClassification; cut: EdlCut | null } {
  const duration = params.silenceEnd - params.silenceStart;
  const classification = classifyPause(duration);
  if (classification === "keep") {
    return { classification, cut: null };
  }

  const leave = PAUSE_THRESHOLDS.LEAVE_BEHIND_SEC;
  const cutStart = Number((params.silenceStart + leave).toFixed(2));
  const cutEnd = Number((params.silenceEnd - leave).toFixed(2));

  if (cutEnd <= cutStart) {
    return { classification: "keep", cut: null };
  }

  const reason: EdlCutReason =
    classification === "suggest_cut" ? "long_pause" : "medium_pause";

  return {
    classification,
    cut: {
      id: params.id,
      start: cutStart,
      end: cutEnd,
      reason,
    },
  };
}

export function mergeOverlappingCuts(cuts: EdlCut[]): EdlCut[] {
  if (cuts.length <= 1) return [...cuts];
  const sorted = [...cuts].sort((a, b) => a.start - b.start);
  const merged: EdlCut[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i]!;
    const prev = merged[merged.length - 1]!;
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
      if (curr.reason === "manual") prev.reason = "manual";
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function addCut(edl: EdlDocument, cut: EdlCut): EdlDocument {
  if (cut.end <= cut.start) return edl;
  return {
    ...edl,
    cuts: mergeOverlappingCuts([...edl.cuts, cut]),
  };
}

export function removeCut(edl: EdlDocument, cutId: string): EdlDocument {
  return {
    ...edl,
    cuts: edl.cuts.filter((c) => c.id !== cutId),
  };
}

export function setTrim(
  edl: EdlDocument,
  start: number,
  end: number
): EdlDocument {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.max(safeStart, end);
  return {
    ...edl,
    trim: { start: safeStart, end: safeEnd },
  };
}

export function getEffectiveDuration(edl: EdlDocument, rawDurationSec: number): number {
  const start = edl.trim.start;
  const end = edl.trim.end > 0 ? Math.min(edl.trim.end, rawDurationSec) : rawDurationSec;
  const base = Math.max(0, end - start);
  const cutTotal = edl.cuts.reduce((sum, c) => {
    const s = Math.max(c.start, start);
    const e = Math.min(c.end, end);
    return sum + Math.max(0, e - s);
  }, 0);
  return Math.max(0, Number((base - cutTotal).toFixed(2)));
}

export interface EdlHistory {
  past: EdlDocument[];
  present: EdlDocument;
  future: EdlDocument[];
}

export function createEdlHistory(initial: EdlDocument): EdlHistory {
  return { past: [], present: initial, future: [] };
}

export function pushEdlState(history: EdlHistory, next: EdlDocument): EdlHistory {
  return {
    past: [...history.past, history.present],
    present: next,
    future: [],
  };
}

export function undoEdl(history: EdlHistory): EdlHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoEdl(history: EdlHistory): EdlHistory {
  if (history.future.length === 0) return history;
  const next = history.future[0]!;
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}
