import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addCut,
  buildSuggestedCutFromSilence,
  classifyPause,
  createEdlHistory,
  getEffectiveDuration,
  pushEdlState,
  redoEdl,
  removeCut,
  setTrim,
  undoEdl,
} from "./edl.js";
import type { EdlDocument } from "./index.js";

const baseEdl: EdlDocument = {
  version: 1,
  source: "inst/1/recordings/1/original.mp4",
  cuts: [],
  trim: { start: 0, end: 120 },
  chapters: [],
  subtitles_enabled: true,
};

describe("EDL engine", () => {
  it("classifies pauses accurately", () => {
    assert.equal(classifyPause(1.0), "keep");
    assert.equal(classifyPause(2.5), "flag");
    assert.equal(classifyPause(6.0), "suggest_cut");
  });

  it("builds suggested cut with 0.4s leave-behind", () => {
    const res = buildSuggestedCutFromSilence({
      id: "c1",
      silenceStart: 10,
      silenceEnd: 16,
    });
    assert.equal(res.classification, "suggest_cut");
    assert.deepEqual(res.cut, {
      id: "c1",
      start: 10.4,
      end: 15.6,
      reason: "long_pause",
    });
  });

  it("merges overlapping cuts and calculates effective duration", () => {
    let edl = addCut(baseEdl, { id: "c1", start: 10, end: 20, reason: "long_pause" });
    edl = addCut(edl, { id: "c2", start: 18, end: 30, reason: "manual" });
    assert.equal(edl.cuts.length, 1);
    assert.equal(edl.cuts[0]?.start, 10);
    assert.equal(edl.cuts[0]?.end, 30);
    assert.equal(getEffectiveDuration(edl, 120), 100);

    edl = removeCut(edl, "c1");
    assert.equal(edl.cuts.length, 0);
  });

  it("supports undo and redo", () => {
    let hist = createEdlHistory(baseEdl);
    hist = pushEdlState(hist, setTrim(hist.present, 5, 115));
    assert.equal(hist.present.trim.start, 5);
    hist = undoEdl(hist);
    assert.equal(hist.present.trim.start, 0);
    hist = redoEdl(hist);
    assert.equal(hist.present.trim.start, 5);
  });
});
