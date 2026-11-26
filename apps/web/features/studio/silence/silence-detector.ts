import {
  buildSuggestedCutFromSilence,
  PAUSE_THRESHOLDS,
  type EdlCut,
} from "@classefy/shared";

export interface DetectedSilence {
  id: string;
  start: number;
  end: number;
  classification: "flag" | "suggest_cut";
  cut: EdlCut;
}

/**
 * Browser-side Web Audio API silence detector.
 * Analyzes an audio/video File/Blob into RMS windows and proposes non-destructive EDL cuts
 * without uploading or duplicating video bytes.
 */
export async function detectSilencesInMediaFile(
  file: Blob,
  rmsThreshold = 0.015
): Promise<DetectedSilence[]> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const windowSize = Math.floor(sampleRate * 0.25); // 250ms windows

    const silences: Array<{ start: number; end: number }> = [];
    let silenceStart: number | null = null;

    for (let i = 0; i < channelData.length; i += windowSize) {
      const endIdx = Math.min(channelData.length, i + windowSize);
      let sumSq = 0;
      for (let j = i; j < endIdx; j++) {
        const sample = channelData[j] ?? 0;
        sumSq += sample * sample;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, endIdx - i));
      const timeSec = i / sampleRate;

      if (rms < rmsThreshold) {
        if (silenceStart === null) silenceStart = timeSec;
      } else if (silenceStart !== null) {
        if (timeSec - silenceStart >= PAUSE_THRESHOLDS.KEEP_MAX_SEC) {
          silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(timeSec.toFixed(2)) });
        }
        silenceStart = null;
      }
    }

    if (silenceStart !== null) {
      const totalSec = channelData.length / sampleRate;
      if (totalSec - silenceStart >= PAUSE_THRESHOLDS.KEEP_MAX_SEC) {
        silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(totalSec.toFixed(2)) });
      }
    }

    const results: DetectedSilence[] = [];
    silences.forEach((s, idx) => {
      const built = buildSuggestedCutFromSilence({
        id: `sil-${idx + 1}-${Date.now()}`,
        silenceStart: s.start,
        silenceEnd: s.end,
      });
      if (built.cut && built.classification !== "keep") {
        results.push({
          id: built.cut.id,
          start: s.start,
          end: s.end,
          classification: built.classification,
          cut: built.cut,
        });
      }
    });

    return results;
  } finally {
    await ctx.close();
  }
}
