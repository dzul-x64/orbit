import { LAB_SKS_TICKS, THEORY_SKS_TICKS } from "../solver/bitmask";

export interface Course {
  courseId: string;
  lecturerId: string;
  isLab: boolean;
  sks: number;
  enrolledNIMs?: string[];
}

export interface Session {
  sessionId: string;
  courseId: string;
  lecturerId: string;
  isLab: boolean;
  sks: number;
  durationTicks: number;
  siblingId: string | null;
  enrolledNIMs: string[];
}

/**
 * Split courses into schedule sessions per ITERA rules (pseudo-code §3).
 *
 * - Lab: 1 session, not split.
 * - Theory <= 3 SKS: 1 session.
 * - Theory > 3 SKS: split into 2 sibling sessions (siblingId points to each
 *   other's sessionId) that must not be placed on the same day.
 */
export function splitCourseSessions(courses: Course[]): Session[] {
  const sessions: Session[] = [];

  for (const c of courses) {
    const enrolledNIMs = c.enrolledNIMs ?? [];

    if (c.isLab) {
      sessions.push(createSession(c, c.sks * LAB_SKS_TICKS, null, enrolledNIMs, 0));
      continue;
    }

    if (c.sks <= 3) {
      sessions.push(createSession(c, c.sks * THEORY_SKS_TICKS, null, enrolledNIMs, 0));
      continue;
    }

    if (c.sks === 4) {
      // 4 SKS -> 2 + 2
      const s1 = createSession(c, 2 * THEORY_SKS_TICKS, null, enrolledNIMs, 0);
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, null, enrolledNIMs, 1);
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
      continue;
    }

    if (c.sks === 5) {
      // 5 SKS -> 3 + 2
      const s1 = createSession(c, 3 * THEORY_SKS_TICKS, null, enrolledNIMs, 0);
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, null, enrolledNIMs, 1);
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
      continue;
    }

    // Odd N >= 5 -> largest odd + even
    const oddPart = Math.floor(c.sks / 2) + 1;
    const evenPart = c.sks - oddPart;
    const s1 = createSession(c, oddPart * THEORY_SKS_TICKS, null, enrolledNIMs, 0);
    const s2 = createSession(c, evenPart * THEORY_SKS_TICKS, null, enrolledNIMs, 1);
    linkSiblings(s1, s2);
    sessions.push(s1, s2);
  }

  return sessions;
}

function createSession(
  c: Course,
  durationTicks: number,
  siblingId: string | null,
  enrolledNIMs: string[],
  partIndex: number,
): Session {
  return {
    sessionId: `${c.courseId}#p${partIndex}`,
    courseId: c.courseId,
    lecturerId: c.lecturerId,
    isLab: c.isLab,
    sks: c.sks,
    durationTicks,
    siblingId,
    enrolledNIMs,
  };
}

function linkSiblings(a: Session, b: Session): void {
  a.siblingId = b.sessionId;
  b.siblingId = a.sessionId;
}
