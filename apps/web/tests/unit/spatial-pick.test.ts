// @test:SPATIAL-PICK
import { describe, expect, it } from "bun:test";
import { pickBody, type PickCandidate, type PublicPath } from "../../src/public/spatial";

const core = { x: 400, y: 300, radius: 40, z: 0 };

function node(path: PublicPath, x: number, y: number, z: number, radius = 30, visible = true): PickCandidate {
  return { path, x, y, radius, visible, z };
}

describe("pickBody (common projected screen hit / depth rule)", () => {
  it("picks the nearest body on a screen hit, not the first in registry", () => {
    const near = node("/ekosistem", 400, 300, -0.5);   // nearer to camera
    const far = node("/tentang-sistem", 400, 300, 0.5); // farther, same screen spot
    expect(pickBody([near, far], core, 400, 300)).toBe("/ekosistem");
    // Reversed registry order must not change the picked body (depth, not order, wins).
    expect(pickBody([far, near], core, 400, 300)).toBe("/ekosistem");
  });

  it("returns undefined when no body contains the click", () => {
    const near = node("/ekosistem", 400, 300, -0.5);
    expect(pickBody([near], core, 900, 900)).toBeUndefined();
  });

  it("core occlusion blocks a body behind it but not one in front", () => {
    const behind = node("/ekosistem", 400, 300, 1);   // behind the core (farther)
    const inFront = node("/tentang-sistem", 400, 300, -1); // in front of the core (nearer)
    // Click inside the core radius.
    expect(pickBody([behind], core, 400, 300)).toBeUndefined();   // occluded by core
    expect(pickBody([inFront], core, 400, 300)).toBe("/tentang-sistem"); // in front, still pickable
    expect(pickBody([behind, inFront], core, 400, 300)).toBe("/tentang-sistem"); // nearest wins
  });

  it("an invisible (occluded) body is never picked", () => {
    const hidden = node("/cara-kerja", 400, 300, -0.5, 30, false);
    const visible = node("/demo", 500, 300, 0.5, 30, true);
    expect(pickBody([hidden, visible], core, 500, 300)).toBe("/demo");
    expect(pickBody([hidden, visible], core, 400, 300)).toBeUndefined();
  });

  it("respects the projected screen radius boundary", () => {
    const n = node("/demo", 400, 300, -0.5, 30);
    expect(pickBody([n], core, 429, 300)).toBe("/demo");   // inside radius (29 < 30)
    expect(pickBody([n], core, 430, 300)).toBeUndefined(); // exactly on edge is not a hit (>= radius)
    expect(pickBody([n], core, 431, 300)).toBeUndefined(); // outside radius
  });
});
