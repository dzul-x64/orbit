// @test:journey
import { describe, expect, it } from "bun:test";
import { clamp, ease, mix, rest, stageFor, poseFor, durationFor, type Pose } from "../../src/public/journey";

describe("clamp/ease/mix", () => {
  it("clamps to [0,1]", () => {
    expect(clamp(-1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(clamp(0.5)).toBe(0.5);
  });
  it("ease smoothstep", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBe(0.5);
  });
  it("mix lerps", () => {
    expect(mix(0, 10, 0.5)).toBe(5);
  });
});

describe("rest", () => {
  it("landing rests at dive 0", () => {
    expect(rest("/")).toEqual({ dive: 0, planes: 0, cue: 0 });
  });
  it("every destination rests at dive 1", () => {
    for (const p of ["/tentang-sistem", "/ekosistem", "/cara-kerja", "/demo"]) {
      expect(rest(p)).toEqual({ dive: 1, planes: 0, cue: 0 });
    }
  });
});

describe("stageFor", () => {
  it("About keeps descent stages", () => {
    expect(stageFor("/tentang-sistem", 0.05)).toBe("acknowledge");
    expect(stageFor("/tentang-sistem", 0.20)).toBe("acquire");
    expect(stageFor("/tentang-sistem", 0.50)).toBe("descent");
    expect(stageFor("/tentang-sistem", 0.75)).toBe("reveal");
    expect(stageFor("/tentang-sistem", 0.95)).toBe("settle");
  });
  it("return to landing is reintegrate", () => {
    expect(stageFor("/", 0.5)).toBe("reintegrate");
  });
  it("other routes: acquire/transform/reveal", () => {
    expect(stageFor("/ekosistem", 0.10)).toBe("acquire");
    expect(stageFor("/ekosistem", 0.50)).toBe("transform");
    expect(stageFor("/ekosistem", 0.90)).toBe("reveal");
    expect(stageFor("/cara-kerja", 0.10)).toBe("acquire");
    expect(stageFor("/cara-kerja", 0.50)).toBe("transform");
    expect(stageFor("/demo", 0.90)).toBe("reveal");
  });
});

describe("poseFor", () => {
  const zero: Pose = { dive: 0, planes: 0, cue: 0 };
  it("About t=1 reaches dive 1", () => {
    expect(poseFor("/tentang-sistem", zero, 1).dive).toBe(1);
  });
  it("other routes t=1 reach dive 1, planes/cue unwind", () => {
    const p = poseFor("/ekosistem", zero, 1);
    expect(p.dive).toBe(1);
    expect(p.planes).toBe(0);
    expect(p.cue).toBe(0);
  });
  it("return unwinds to dive 0", () => {
    expect(poseFor("/", { dive: 1, planes: 0, cue: 0 }, 1)).toEqual({ dive: 0, planes: 0, cue: 0 });
  });
  it("About t=0 keeps origin pose", () => {
    expect(poseFor("/tentang-sistem", zero, 0)).toEqual(zero);
  });
});

describe("durationFor", () => {
  it("minimal is 220", () => {
    expect(durationFor("/ekosistem", "satellite", "minimal")).toBe(220);
  });
  it("distinct full satellite timings (meaningful four timings)", () => {
    const timings = ["/tentang-sistem", "/ekosistem", "/cara-kerja", "/demo"].map((p) => durationFor(p, "satellite", "full"));
    expect(new Set(timings).size).toBe(4);
    expect(timings).toEqual([800, 940, 1080, 870]);
  });
  it("return to landing is 350", () => {
    expect(durationFor("/", "satellite", "full")).toBe(350);
  });
  it("context intent falls back to 420", () => {
    expect(durationFor("/ekosistem", "context", "full")).toBe(420);
    expect(durationFor("/tentang-sistem", "context", "full")).toBe(420);
  });
  it("compact intent falls back to 420", () => {
    expect(durationFor("/ekosistem", "compact", "full")).toBe(420);
  });
});

describe("poseFor monotonic dive", () => {
  const zero: Pose = { dive: 0, planes: 0, cue: 0 };
  it("outbound dive rises monotonically to 1", () => {
    const samples = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map((t) => poseFor("/ekosistem", zero, t).dive);
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1]);
    expect(samples[samples.length - 1]).toBe(1);
  });
  it("return dive unwinds monotonically to 0", () => {
    const start: Pose = { dive: 1, planes: 0, cue: 0 };
    const samples = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map((t) => poseFor("/", start, t).dive);
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeLessThanOrEqual(samples[i - 1]);
    expect(samples[samples.length - 1]).toBe(0);
  });
  it("About dive rises monotonically to 1", () => {
    const samples = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map((t) => poseFor("/tentang-sistem", zero, t).dive);
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1]);
    expect(samples[samples.length - 1]).toBe(1);
  });
});

describe("stageFor edge cases", () => {
  it("About t=0 is acknowledge, t=1 is settle", () => {
    expect(stageFor("/tentang-sistem", 0)).toBe("acknowledge");
    expect(stageFor("/tentang-sistem", 1)).toBe("settle");
  });
  it("return t=0 and t=1 is reintegrate", () => {
    expect(stageFor("/", 0)).toBe("reintegrate");
    expect(stageFor("/", 1)).toBe("reintegrate");
  });
  it("other routes t=0 acquire, t=1 reveal", () => {
    for (const p of ["/ekosistem", "/cara-kerja", "/demo"]) {
      expect(stageFor(p, 0)).toBe("acquire");
      expect(stageFor(p, 1)).toBe("reveal");
    }
  });
});
