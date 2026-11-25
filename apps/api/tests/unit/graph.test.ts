import { describe, expect, it } from "bun:test";
import type { Session } from "../../src/domain/invariants/sks-splitter";
import { buildConflictGraph, type ConflictGraph } from "../../src/domain/solver/graph";

function session(overrides: Partial<Session>): Session {
  return {
    sessionId: crypto.randomUUID(),
    courseId: "mk",
    lecturerId: "d1",
    isLab: false,
    sks: 2,
    durationTicks: 20,
    siblingId: null,
    enrolledNIMs: [],
    ...overrides,
  };
}

describe("buildConflictGraph", () => {
  it("same lecturer -> edge", () => {
    const a = session({ sessionId: "s1", lecturerId: "d1" });
    const b = session({ sessionId: "s2", lecturerId: "d1" });
    const graph = buildConflictGraph([a, b], []);
    expect(graph.get("s1")?.has("s2")).toBe(true);
    expect(graph.get("s2")?.has("s1")).toBe(true);
  });

  it("shared NIM -> edge", () => {
    const a = session({
      sessionId: "s1",
      lecturerId: "d1",
      enrolledNIMs: ["nim1", "nim2"],
    });
    const b = session({
      sessionId: "s2",
      lecturerId: "d2",
      enrolledNIMs: ["nim2", "nim3"],
    });
    const graph = buildConflictGraph([a, b], []);
    expect(graph.get("s1")?.has("s2")).toBe(true);
    expect(graph.get("s2")?.has("s1")).toBe(true);
  });

  it("sibling -> edge", () => {
    const a = session({
      sessionId: "s1",
      lecturerId: "d1",
      siblingId: "s2",
    });
    const b = session({
      sessionId: "s2",
      lecturerId: "d2",
      siblingId: "s1",
    });
    const graph = buildConflictGraph([a, b], []);
    expect(graph.get("s1")?.has("s2")).toBe(true);
  });

  it("unrelated -> no edge", () => {
    const a = session({
      sessionId: "s1",
      lecturerId: "d1",
      enrolledNIMs: ["nim1"],
    });
    const b = session({
      sessionId: "s2",
      lecturerId: "d2",
      enrolledNIMs: ["nim2"],
    });
    const graph: ConflictGraph = buildConflictGraph([a, b], []);
    expect(graph.get("s1")?.has("s2")).toBe(false);
    expect(graph.get("s2")?.has("s1")).toBe(false);
  });
});
