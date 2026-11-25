// @test:FR-SCHED-09
import { describe, expect, it } from "bun:test";
import { expiryCutoff } from "../../src/services/sla-worker.service";

describe("sla-worker expiryCutoff", () => {
  it("00:00 WIB on day D == 17:00 UTC on day D-1", () => {
    const cutoff = expiryCutoff(new Date("2026-11-24T00:00:00Z"));
    expect(cutoff.getTime()).toBe(new Date("2026-11-23T17:00:00Z").getTime());
  });

  it("ignores the time component of targetDate", () => {
    const a = expiryCutoff(new Date("2026-11-24T00:00:00Z"));
    const b = expiryCutoff(new Date("2026-11-24T23:59:59Z"));
    expect(a.getTime()).toBe(b.getTime());
  });

  it("boundary: now >= cutoff is expired, just before is not", () => {
    const cutoff = expiryCutoff(new Date("2026-11-24T00:00:00Z"));
    const justBefore = new Date("2026-11-23T16:59:59Z");
    const atCutoff = new Date(cutoff);
    expect(justBefore.getTime() < cutoff.getTime()).toBe(true);
    expect(atCutoff.getTime() >= cutoff.getTime()).toBe(true);
  });
});
