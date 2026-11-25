import { describe, expect, it } from "bun:test";
import { type Course, splitCourseSessions } from "../../src/domain/invariants/sks-splitter";

function teori(courseId: string, sks: number): Course {
  return { courseId, lecturerId: "d1", isLab: false, sks };
}

function lab(courseId: string, sks: number): Course {
  return { courseId, lecturerId: "d1", isLab: true, sks };
}

describe("splitCourseSessions", () => {
  it("3 SKS teori -> 1 session 30 ticks", () => {
    const sessions = splitCourseSessions([teori("mk1", 3)]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].durationTicks).toBe(30);
    expect(sessions[0].siblingId).toBeNull();
  });

  it("4 SKS teori -> 2 sessions 20+20 with siblingId", () => {
    const sessions = splitCourseSessions([teori("mk2", 4)]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].durationTicks).toBe(20);
    expect(sessions[1].durationTicks).toBe(20);
    expect(sessions[0].sessionId).not.toBe(sessions[1].sessionId);
    expect(sessions[0].siblingId).toBe(sessions[1].sessionId);
    expect(sessions[1].siblingId).toBe(sessions[0].sessionId);
  });

  it("5 SKS teori -> 30+20", () => {
    const sessions = splitCourseSessions([teori("mk3", 5)]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].durationTicks).toBe(30);
    expect(sessions[1].durationTicks).toBe(20);
    expect(sessions[0].siblingId).toBe(sessions[1].sessionId);
  });

  it("7 SKS teori -> 40+30 (oddPart=4, evenPart=3)", () => {
    const sessions = splitCourseSessions([teori("mk4", 7)]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].durationTicks).toBe(40);
    expect(sessions[1].durationTicks).toBe(30);
    expect(sessions[0].sks).toBe(7);
    expect(sessions[0].siblingId).toBe(sessions[1].sessionId);
  });

  it("lab 2 SKS -> 1 session 68 ticks", () => {
    const sessions = splitCourseSessions([lab("mk5", 2)]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].durationTicks).toBe(68);
    expect(sessions[0].isLab).toBe(true);
    expect(sessions[0].siblingId).toBeNull();
  });

  it("carries enrolledNIMs from course", () => {
    const sessions = splitCourseSessions([
      {
        courseId: "mk6",
        lecturerId: "d1",
        isLab: false,
        sks: 2,
        enrolledNIMs: ["nim1", "nim2"],
      },
    ]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].enrolledNIMs).toEqual(["nim1", "nim2"]);
  });

  it("defaults enrolledNIMs to empty array", () => {
    const sessions = splitCourseSessions([teori("mk7", 2)]);
    expect(sessions[0].enrolledNIMs).toEqual([]);
  });
});
