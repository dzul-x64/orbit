import { describe, expect, it } from "bun:test";
import { classifyDeviceTier, type DeviceCapabilities } from "../../src/public/device-tier";
import { bakeCallCount, bakeGlobeSurface, bodyEuler, CARA_KERJA_LAYERS, EKOSISTEM_ROLE_RINGS, WORKSPACE_ROLE_RINGS } from "../../src/public/spatial-art";
import { createSpaceAmbience, defaultAmbiencePrefs } from "../../src/public/space-audio";
import { createFlatProjector, type SceneFrame } from "../../src/public/spatial";
import { renderSky } from "../../src/public/sky";

const baseCaps = (overrides: Partial<DeviceCapabilities> = {}): DeviceCapabilities => ({
  webgl2: true,
  softwareRenderer: false,
  maxTextureSize: 8192,
  cores: 8,
  memoryGB: 8,
  saveData: false,
  coarsePointer: false,
  ...overrides,
});

describe("classifyDeviceTier (adaptive device capability detection)", () => {
  it("picks 3d for high-spec desktop with hardware WebGL2", () => {
    expect(classifyDeviceTier(baseCaps({ cores: 12, memoryGB: 16 }))).toBe("3d");
    expect(classifyDeviceTier(baseCaps({ cores: 8, memoryGB: undefined }))).toBe("3d");
  });

  it("picks simple for mid-spec laptops with hardware WebGL2", () => {
    expect(classifyDeviceTier(baseCaps({ cores: 4, memoryGB: 8 }))).toBe("simple");
    expect(classifyDeviceTier(baseCaps({ cores: 6, memoryGB: 4 }))).toBe("simple");
    expect(classifyDeviceTier(baseCaps({ cores: 4, memoryGB: undefined }))).toBe("simple");
  });

  it("picks 2d for low-spec, save-data, mobile coarse pointer, or software WebGL", () => {
    expect(classifyDeviceTier(baseCaps({ webgl2: false, maxTextureSize: 0 }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ softwareRenderer: true }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ saveData: true }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ cores: 2, memoryGB: 8 }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ cores: 8, memoryGB: 2 }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ cores: 4, memoryGB: 4 }))).toBe("2d");
    expect(classifyDeviceTier(baseCaps({ coarsePointer: true, cores: 4, memoryGB: 4 }))).toBe("2d");
  });
});

function createFakeDOMForGlobe() {
  const canvases: { width: number; height: number; imageData?: ImageData }[] = [];
  const makeCtx = (w: number, h: number, owner: { width: number; height: number; imageData?: ImageData }) => ({
    createImageData(cw: number, ch: number) {
      return { width: cw, height: ch, data: new Uint8ClampedArray(cw * ch * 4) } as ImageData;
    },
    putImageData(img: ImageData) {
      owner.imageData = img;
    },
    getImageData() {
      return owner.imageData ?? { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
  });
  const origDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement(tag: string) {
      if (tag !== "canvas") throw new Error("unexpected tag " + tag);
      const canvas: {
        width: number;
        height: number;
        imageData?: ImageData;
        getContext: (k: string) => unknown;
      } = {
        width: 0,
        height: 0,
        getContext(k: string) {
          return k === "2d" ? makeCtx(this.width, this.height, this) : null;
        },
      };
      canvases.push(canvas);
      return canvas;
    },
  };
  return {
    canvases,
    restore() {
      if (origDoc === undefined) delete (globalThis as { document?: unknown }).document;
      else (globalThis as { document?: unknown }).document = origDoc;
    },
  };
}

describe("2D axial (melintang) globe rotation & key-light consistency", () => {
  it("shifts equator features horizontally over elapsed time while keeping corners transparent", () => {
    const dom = createFakeDOMForGlobe();
    try {
      const before = bakeCallCount();
      const globe = bakeGlobeSurface(0, 64);
      expect(globe).toBeDefined();
      expect(bakeCallCount() - before).toBe(1);

      const discCanvas = globe!.canvas as unknown as { imageData: ImageData };
      // Corner pixel stays transparent (no rectangular bleed).
      expect(discCanvas.imageData.data[3]).toBe(0);

      // Snapshot equatorial horizontal band at t=0.
      const row = 32;
      const snapshotRow = () => Array.from(
        discCanvas.imageData.data.slice((row * 64 + 16) * 4, (row * 64 + 48) * 4),
      );
      const at0 = snapshotRow();
      globe!.renderSpin(bodyEuler(0, 20000).y);
      const atLater = snapshotRow();
      expect(atLater).not.toEqual(at0);
      // Key-light direction must keep sunlit upper-left brighter than lower-right shadow rim.
      const litIdx = (18 * 64 + 22) * 4;
      const darkIdx = (46 * 64 + 44) * 4;
      const litLuma = discCanvas.imageData.data[litIdx]! + discCanvas.imageData.data[litIdx + 1]!;
      const darkLuma = discCanvas.imageData.data[darkIdx]! + discCanvas.imageData.data[darkIdx + 1]!;
      expect(litLuma).toBeGreaterThan(darkLuma);
    } finally {
      dom.restore();
    }
  });

  it("createFlatProjector does not call CanvasRenderingContext2D.rotate on discs", () => {
    const dom = createFakeDOMForGlobe();
    try {
      const p = createFlatProjector();
      p.resize(1440, 810);
      const ops: string[] = [];
      const ctx = {
        save() { ops.push("save"); },
        restore() { ops.push("restore"); },
        setTransform() {},
        clearRect() {},
        beginPath() {},
        arc() {},
        ellipse() {},
        translate() { ops.push("translate"); },
        rotate() { ops.push("rotate"); },
        moveTo() {},
        lineTo() {},
        closePath() {},
        fill() {},
        stroke() {},
        drawImage() { ops.push("drawImage"); },
        set fillStyle(_: unknown) {},
        set strokeStyle(_: unknown) {},
        set lineWidth(_: unknown) {},
      } as unknown as CanvasRenderingContext2D;

      const frame: SceneFrame = { elapsed: 12000, aim: [0, 0], dive: 0, motion: true };
      const nodes = p.render(frame, ctx, 1440, 810);
      expect(ops.filter((o) => o === "drawImage")).toHaveLength(nodes.filter((n) => n.visible).length + 1);
      expect(ops).not.toContain("rotate");
    } finally {
      dom.restore();
    }
  });
});

describe("createSpaceAmbience (procedural cosmic & celestial audio)", () => {
  it("handles headless environments without AudioContext safely", () => {
    const audio = createSpaceAmbience();
    expect(audio.isRunning()).toBe(false);
    audio.unlock();
    audio.sync({ phase: 5000, dive: 0.4, motion: true, zoom: 1.2, aim: [0.1, -0.1], selected: "/tentang-sistem" });
    audio.cueHover("/ekosistem", 0.3);
    audio.cueTravel("/demo", -0.2);
    audio.setVisible(false);
    audio.dispose();
    expect(audio.isRunning()).toBe(false);
  });

  it("builds 5 cosmic/celestial layers, cues satellite signals, and cleans up with Web Audio API", () => {
    let oscCount = 0;
    let closed = false;
    let suspended = false;
    const param = () => ({
      setValueAtTime() {},
      setTargetAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    class FakeAudioContext {
      state: AudioContextState = "running";
      sampleRate = 48000;
      currentTime = 0;
      destination = {};
      createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
      createDynamicsCompressor() { return { threshold: param(), ratio: param(), connect() {} }; }
      createDelay() { return { delayTime: param(), connect() {} }; }
      createBiquadFilter() { return { type: "lowpass", frequency: param(), Q: param(), connect() {} }; }
      createStereoPanner() { return { pan: param(), connect() {}, disconnect() {} }; }
      createOscillator() {
        oscCount++;
        return {
          type: "sine",
          frequency: param(),
          connect() {},
          disconnect() {},
          start() {},
          stop() {},
          onended: null as null | (() => void),
        };
      }
      createBuffer(_ch: number, len: number) {
        const arr = new Float32Array(len);
        return { getChannelData: () => arr };
      }
      createBufferSource() {
        return { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {} };
      }
      suspend() { suspended = true; this.state = "suspended"; return Promise.resolve(); }
      resume() { suspended = false; this.state = "running"; return Promise.resolve(); }
      close() { closed = true; this.state = "closed"; return Promise.resolve(); }
    }

    const origWin = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { AudioContext: FakeAudioContext };
    try {
      const prefs = defaultAmbiencePrefs();
      const audio = createSpaceAmbience(prefs);
      audio.unlock();
      expect(audio.isRunning()).toBe(true);
      // 11 continuous oscillators across deep space, planet, orbit, satellites, celestial + solar wind LFO
      const baseOscs = oscCount;
      expect(baseOscs).toBeGreaterThanOrEqual(11);

      audio.sync({ phase: 12000, dive: 0.5, motion: true, zoom: 1.4, aim: [0.2, 0], hovered: "/cara-kerja" });
      audio.cueHover("/cara-kerja", -0.4);
      audio.cueTravel("/demo", 0.5);
      expect(oscCount).toBeGreaterThan(baseOscs);

      audio.setVisible(false);
      // After timer fade-out or dispose, cleanup closes cleanly.
      audio.dispose();
      expect(closed).toBe(true);
      expect(suspended || closed).toBe(true);
    } finally {
      if (origWin === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = origWin;
    }
  });
});

describe("renderSky (physics-based deep sky scenery)", () => {
  const makeMockCtx = (ops: string[], arcCalls: [number, number][], texts: string[]) => {
    const grad = () => ({ addColorStop() {} });
    return {
      save() { ops.push("save"); },
      restore() { ops.push("restore"); },
      translate() {},
      rotate() {},
      scale() {},
      fillRect() { ops.push("fillRect"); },
      beginPath() {},
      arc(x: number, y: number) { ops.push("arc"); arcCalls.push([x, y]); },
      ellipse() { ops.push("ellipse"); },
      moveTo() {},
      lineTo() {},
      closePath() { ops.push("closePath"); },
      quadraticCurveTo() { ops.push("quad"); },
      fill() { ops.push("fill"); },
      stroke() { ops.push("stroke"); },
      fillText(text: string) { ops.push("fillText"); texts.push(text); },
      drawImage() { ops.push("drawImage"); },
      createRadialGradient: grad,
      createLinearGradient: grad,
      fillStyle: "",
      strokeStyle: "",
      font: "",
      textAlign: "left",
      lineWidth: 1,
      lineCap: "butt",
    } as unknown as CanvasRenderingContext2D;
  };

  it("renders blackbody stars, Plummer clusters, multi-variant pulsars/BHs/comets, and equatorial grid across elapsed time", () => {
    const ops: string[] = [];
    const arcCalls: [number, number][] = [];
    const texts: string[] = [];

    expect(() => renderSky(makeMockCtx(ops, arcCalls, texts), 1280, 720, [0.1, -0.05], 1.15, 0)).not.toThrow();
    const firstLen = arcCalls.length;
    const firstSnapshot = arcCalls.slice();
    arcCalls.length = 0;

    expect(() => renderSky(makeMockCtx(ops, arcCalls, texts), 1280, 720, [0.1, -0.05], 1.15, 18000)).not.toThrow();
    expect(ops).toContain("fillRect");
    expect(ops).toContain("ellipse");
    expect(ops).toContain("quad");
    expect(ops).toContain("closePath");
    expect(arcCalls.length).toBe(firstLen);
    // Comet & pulsar kinematics move sky coordinates as elapsed advances.
    expect(arcCalls).not.toEqual(firstSnapshot);
  });

  it("only draws sky phenomenon labels on distant hover away from ORBIT center", () => {
    const opsCenter: string[] = [];
    const textsCenter: string[] = [];
    renderSky(makeMockCtx(opsCenter, [], textsCenter), 1280, 720, [0, 0], 1, 0, { x: 640, y: 360 });
    expect(textsCenter.some((t) => t.includes("Pulsar") || t.includes("Galaksi"))).toBe(false);

    const opsFar: string[] = [];
    const textsFar: string[] = [];
    // Hover directly over NW Millisecond Pulsar (-505, -108 relative to center (640, 360) -> (135, 252))
    renderSky(makeMockCtx(opsFar, [], textsFar), 1280, 720, [0, 0], 1, 0, { x: 135, y: 252 });
    expect(textsFar).toContain("Pulsar Milidetik");
  });
});

describe("Ekosistem 4 role rings & Cara Kerja 4 interactive satellite layers", () => {
  it("defines 4 concentric celestial role rings for Ekosistem and 4 outer-to-inner strata for Cara Kerja", () => {
    expect(EKOSISTEM_ROLE_RINGS).toHaveLength(4);
    for (let i = 1; i < EKOSISTEM_ROLE_RINGS.length; i++) {
      expect(EKOSISTEM_ROLE_RINGS[i]!.inner).toBeGreaterThan(EKOSISTEM_ROLE_RINGS[i - 1]!.outer);
    }

    expect(WORKSPACE_ROLE_RINGS).toHaveLength(4);
    for (let i = 1; i < WORKSPACE_ROLE_RINGS.length; i++) {
      expect(WORKSPACE_ROLE_RINGS[i]!.radius).toBeGreaterThan(WORKSPACE_ROLE_RINGS[i - 1]!.radius);
    }
    // Workspace uses retrograde asteroid streams contrasting Ekosistem's prograde ice rings.
    expect(WORKSPACE_ROLE_RINGS[0]!.speed).toBeLessThan(0);
    expect(EKOSISTEM_ROLE_RINGS[0]!.speed).toBeGreaterThan(0);

    expect(CARA_KERJA_LAYERS).toHaveLength(4);
    expect(CARA_KERJA_LAYERS[0]!.factor).toBeGreaterThan(1);
    expect(CARA_KERJA_LAYERS[3]!.factor).toBeLessThan(1);
    for (let i = 1; i < CARA_KERJA_LAYERS.length; i++) {
      expect(CARA_KERJA_LAYERS[i]!.factor).toBeLessThan(CARA_KERJA_LAYERS[i - 1]!.factor);
    }
  });

  it("renders Ekosistem 4 rings and Cara Kerja 4 interactive stage layers in flat projector while preserving 5 planet arcs", () => {
    const projector = createFlatProjector();
    projector.resize(1280, 720);
    const makeCtx = () => {
      const arcs: unknown[] = [];
      const ellipses: unknown[][] = [];
      const strokes: string[] = [];
      return {
        arcs,
        ellipses,
        strokes,
        beginPath() {},
        arc(...a: unknown[]) { arcs.push(a); },
        ellipse(...a: unknown[]) { ellipses.push(a); },
        moveTo() {},
        lineTo() {},
        fill() {},
        stroke() { strokes.push(this.strokeStyle); },
        drawImage() {},
        createRadialGradient() { return { addColorStop() {} }; },
        setTransform() {},
        clearRect() {},
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
      };
    };

    const ctxRest = makeCtx();
    projector.render(
      { elapsed: 5000, aim: [0, 0], zoom: 1, dive: 0, motion: true },
      ctxRest as unknown as CanvasRenderingContext2D,
      1280,
      720,
    );
    expect(ctxRest.arcs.length).toBe(5);
    // Dust particles + 4 sub-satellites draw multiple ellipses around Ekosistem.
    expect(ctxRest.ellipses.length).toBeGreaterThan(4);

    // Diving into Cara Kerja activates each of the 4 layers distinctly.
    const baseline = makeCtx();
    projector.render(
      { elapsed: 5000, aim: [0, 0], zoom: 1, selected: "/cara-kerja", dive: 1, motion: true },
      baseline as unknown as CanvasRenderingContext2D,
      1280,
      720,
    );
    const hotCore = makeCtx();
    projector.render(
      { elapsed: 5000, aim: [0, 0], zoom: 1, selected: "/cara-kerja", dive: 1, motion: true, stageLayer: 4 },
      hotCore as unknown as CanvasRenderingContext2D,
      1280,
      720,
    );
    expect(hotCore.ellipses.length).toBeGreaterThan(baseline.ellipses.length);

    // Diving into /demo draws 4 rocky asteroid role rings without the old gateway portal arc.
    const demoCtx = makeCtx();
    projector.render(
      { elapsed: 5000, aim: [0, 0], zoom: 1, selected: "/demo", dive: 1, motion: true },
      demoCtx as unknown as CanvasRenderingContext2D,
      1280,
      720,
    );
    expect(demoCtx.arcs.length).toBeLessThanOrEqual(5);
  });
});

