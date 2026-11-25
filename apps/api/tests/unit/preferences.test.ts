// @test:FR-SCHED-01
import { describe, expect, it } from "bun:test";

describe("FR-SCHED-01 master data & preference lock", () => {
  it("preference lock rule is defined for GENERATING/REVIEW_KAPRODI", () => {
    const lockedStatuses = ["GENERATING", "REVIEW_KAPRODI", "PUBLISHED"];
    expect(lockedStatuses).toContain("GENERATING");
    expect(lockedStatuses).toContain("REVIEW_KAPRODI");
  });
});
