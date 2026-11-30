import { describe, test, expect } from "bun:test";
import { verdict } from "../evidence/capture-reaudit-iv.mjs";

// Reaudit IV completeness verdict — adverse cases (X03/X04, fail closed).
// No browser; exercises the pure verdict function only.
const base = {
  errors: [],
  renderersOk: true,
  viewportsOk: true,
  journeysOk: true,
  samplesOk: true,
  artifactsComplete: true,
};

describe("reaudit-iv completeness verdict (fail closed)", () => {
  test("all green => complete", () => {
    const v = verdict(base);
    expect(v.complete).toBe(true);
    expect(v.artifactsComplete).toBe(true);
    expect(v.reasons).toEqual([]);
  });

  test("any surface error => not complete", () => {
    const v = verdict({ ...base, errors: [{ message: "served asset differs" }] });
    expect(v.complete).toBe(false);
    expect(v.reasons).toContain("errors:1");
  });

  test("missing / failed interrupt => not complete (samplesOk false)", () => {
    const v = verdict({ ...base, samplesOk: false });
    expect(v.complete).toBe(false);
    expect(v.reasons).toContain("samples");
  });

  test("wrong-origin return => not complete (journeysOk false)", () => {
    const v = verdict({ ...base, journeysOk: false });
    expect(v.complete).toBe(false);
    expect(v.reasons).toContain("journeys");
  });

  test("unmatched phase / camera => not complete (renderers or viewports false)", () => {
    const v1 = verdict({ ...base, renderersOk: false });
    expect(v1.complete).toBe(false);
    expect(v1.reasons).toContain("renderers");
    const v2 = verdict({ ...base, viewportsOk: false });
    expect(v2.complete).toBe(false);
    expect(v2.reasons).toContain("viewports");
  });

  test("duplicate files / missing artifacts => not complete (artifactsComplete false)", () => {
    const v = verdict({ ...base, artifactsComplete: false });
    expect(v.complete).toBe(false);
    expect(v.artifactsComplete).toBe(false);
    expect(v.reasons).toContain("artifacts");
  });

  test("missing cells (empty arrays) => not complete", () => {
    const v = verdict({ ...base, renderersOk: false, viewportsOk: false, journeysOk: false, samplesOk: false });
    expect(v.complete).toBe(false);
    expect(v.reasons).toEqual(["renderers", "viewports", "journeys", "samples"]);
  });

  test("artifact completeness separate from evidence verdict", () => {
    const v = verdict({ ...base, artifactsComplete: false, errors: [{ message: "x" }] });
    expect(v.complete).toBe(false);
    expect(v.artifactsComplete).toBe(false);
    expect(v.reasons.sort()).toEqual(["artifacts", "errors:1"]);
  });
});
