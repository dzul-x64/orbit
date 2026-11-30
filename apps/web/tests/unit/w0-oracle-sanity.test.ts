import { describe, test, expect } from "bun:test";

// W0 adversarial oracle sanity (no browser). Reproduces the defective rehearsal oracle,
// then shows the corrected oracle rejects the same evidence.
const norm = (u: string) => String(u).replace(/\/$/, "");
const BASE = "http://127.0.0.1:4173";

describe("W0 oracle sanity (X01/X02)", () => {
  test("old endpoint oracle accepts landing captured under another route's filename (wrong route)", () => {
    // Rehearsal defect: openPage defaults to "/", route interpolated only into filename.
    const observedUrl = BASE + "/"; // actually landing
    const file = "ep-ekosistem-1440x900-3d.png"; // named ekosistem
    const old = { file, observedUrl, actual: "3d", phase: null, phaseProof: false };
    // Old validator: status ok + actual tier + file present  => ACCEPTS (wrong).
    const oldAccept = old.actual === "3d" && Boolean(old.file);
    expect(oldAccept).toBe(true); // witness: defective oracle passes on wrong route
    // Corrected validator: observed URL must equal expected route.
    const routeMatch = norm(observedUrl) === norm(new URL("/ekosistem", BASE).href);
    expect(routeMatch).toBe(false); // corrected oracle rejects
  });

  test("new endpoint oracle binds evidence to observed route (right route)", () => {
    const observedUrl = BASE + "/ekosistem";
    const routeMatch = norm(observedUrl) === norm(new URL("/ekosistem", BASE).href);
    expect(routeMatch).toBe(true);
  });

  test("old phase oracle (phase === 0) misjudges real journey phase", () => {
    const oldPhaseProof = (phase: number | null) => phase === 0;
    expect(oldPhaseProof(5)).toBe(false);   // real mid-flight wrongly rejected
    expect(oldPhaseProof(0)).toBe(true);    // forced zero wrongly accepted
    const newPhaseProof = (phase: number | null) => Number.isFinite(phase);
    expect(newPhaseProof(5)).toBe(true);    // real observed phase accepted
    expect(newPhaseProof(null)).toBe(false);
  });
});
