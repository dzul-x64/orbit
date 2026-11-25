import type { Session } from "../invariants/sks-splitter";

export type KrsDatum = {
  nim: string;
  courseId: string;
  className: string;
};

export type ConflictGraph = Map<string, Set<string>>;

/**
 * Bangun graf konflik statis (pseudo-code §4).
 *
 * Dua simpul A-B saling berhubung jika:
 *  - shareLecturer: lecturerId sama
 *  - shareStudent: >= 1 NIM overlap (enrolledNIMs, cross-check krsData per courseId)
 *  - isSibling: siblingId saling menunjuk (sessionId)
 *
 * Setiap session selalu ada sebagai kunci (bahkan set rong).
 *
 * Ponytail: saat ini krsData dicocokkan hanya via courseId (Session belum punya
 * field className). Tambahkan pencocokan className bila Session diperkaya.
 */
export function buildConflictGraph(sessions: Session[], krsData: KrsDatum[]): ConflictGraph {
  const graph: ConflictGraph = new Map();
  for (const s of sessions) {
    graph.set(s.sessionId, new Set());
  }

  const krsNimsByCourse = new Map<string, Set<string>>();
  for (const { nim, courseId } of krsData) {
    let set = krsNimsByCourse.get(courseId);
    if (set === undefined) {
      set = new Set<string>();
      krsNimsByCourse.set(courseId, set);
    }
    set.add(nim);
  }

  const nimSetBySession = new Map<string, Set<string>>();
  for (const s of sessions) {
    const krsNims = krsNimsByCourse.get(s.courseId) ?? new Set<string>();
    nimSetBySession.set(s.sessionId, new Set([...s.enrolledNIMs, ...krsNims]));
  }

  for (let i = 0; i < sessions.length; i++) {
    const a = sessions[i]!;
    const setA = nimSetBySession.get(a.sessionId)!;
    for (let j = i + 1; j < sessions.length; j++) {
      const b = sessions[j]!;
      const setB = nimSetBySession.get(b.sessionId)!;

      const shareLecturer = a.lecturerId === b.lecturerId;
      const shareStudent = [...setA].some((nim) => setB.has(nim));
      const isSibling = a.siblingId === b.sessionId || b.siblingId === a.sessionId;

      if (shareLecturer || shareStudent || isSibling) {
        graph.get(a.sessionId)?.add(b.sessionId);
        graph.get(b.sessionId)?.add(a.sessionId);
      }
    }
  }

  return graph;
}
