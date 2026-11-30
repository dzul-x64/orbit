// @test:PUBLIC-SYNC
import { describe, expect, it } from "bun:test";
import { createFlatProjector, type SceneFrame, type SceneNode } from "../../src/public/spatial";
import { destinations } from "../../src/public/orbit";
import { endpointAnchorId } from "../../src/public/journey";

const frame = (overrides: Partial<SceneFrame> = {}): SceneFrame => ({
  elapsed: 12000,
  aim: [0, 0],
  dive: 0,
  motion: true,
  ...overrides,
});

function mockContext() {
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    beginPath() {},
    arc() {},
    ellipse() {},
    translate() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createPattern() { return null; },
    get fillStyle() { return ""; },
    set fillStyle(_: unknown) {},
    get strokeStyle() { return ""; },
    set strokeStyle(_: unknown) {},
    get lineWidth() { return 0; },
    set lineWidth(_: unknown) {},
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe("endpointAnchorId (Ekosistem sinkron — identitas source→target)", () => {
  it("maps exactly the four non-landing destinations to four distinct role anchors", () => {
    const paths = Object.keys(endpointAnchorId);
    expect(paths.sort()).toEqual(destinations.map((d) => d.path).sort());
    const values = Object.values(endpointAnchorId);
    expect(new Set(values).size).toBe(4);
    for (const v of values) expect(v).toMatch(/^pub-role-anchor-(baak|kaprodi|dosen|mahasiswa)$/);
  });

  it("resolves four actual projected bodies to four targets without swapping identity", () => {
    const p = createFlatProjector();
    p.resize(1440, 900);
    const nodes = p.render(frame({ selected: "/ekosistem", dive: 0 }), mockContext(), 1440, 900) as SceneNode[];
    expect(nodes).toHaveLength(4);
    expect(nodes.map((node) => node.path).sort()).toEqual(destinations.map((d) => d.path).sort());

    const pairs = nodes.map((node) => {
      const anchorId = endpointAnchorId[node.path];
      expect(anchorId).toBeDefined();
      return { path: node.path, anchorId, x: node.x, y: node.y, radius: node.radius };
    });
    expect(new Set(pairs.map((pair) => pair.path)).size).toBe(4);
    expect(new Set(pairs.map((pair) => pair.anchorId)).size).toBe(4);
    // Form: each actually painted body projects a finite, positive radius so
    // the four sync dots are body-sized silhouettes, not identical dots.
    const radii = new Map<string, number>();
    for (const pair of pairs) {
      expect(Number.isFinite(pair.radius) && pair.radius! > 0).toBe(true);
      radii.set(pair.path, pair.radius!);
    }
    expect(radii.size).toBe(4);
    for (const pair of pairs) {
      expect(Number.isFinite(pair.x)).toBe(true);
      expect(Number.isFinite(pair.y)).toBe(true);
      expect(pair.x).toBeGreaterThanOrEqual(0);
      expect(pair.x).toBeLessThanOrEqual(1440);
      expect(pair.y).toBeGreaterThanOrEqual(0);
      expect(pair.y).toBeLessThanOrEqual(900);
    }
  });
});
