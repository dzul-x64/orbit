// @test:CHOREOGRAPHY
import { describe, expect, it, beforeEach, afterEach } from "bun:test";
import type { PublicPath } from "../../src/public/orbit";

let doc: any;
let created: any[] = [];
let animateArgs: any[] = [];
let cancelCalled = false;
let rafQueue: ((now: number) => void)[] = [];
let targets: Record<string, any> = {};

function rect(l = 100, t = 200, w = 300, h = 120) {
  return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t };
}

function fakeDiv(tagName = "DIV", r = rect()) {
  const style: Record<string, string> = {};
  const el: any = {
    tagName,
    getBoundingClientRect: () => r,
    className: "",
    attrs: {},
    setAttribute: (k: string, v: string) => { el.attrs[k] = String(v); },
    getAttribute: (k: string) => el.attrs[k],
    style: new Proxy({}, {
      set: (_t: any, k: string, v: string) => { style[k] = String(v); return true; },
      get: (_t: any, k: string) => style[k],
    }),
    appendChild: (c: any) => { created.push(c); return c; },
    remove: () => {},
    animate: (...args: any[]) => { animateArgs.push(args); cancelCalled = false; return { cancel: () => { cancelCalled = true; } }; },
  };
  return el;
}

function svgEl(tagName: string) {
  const attrs: Record<string, string> = {};
  const style: Record<string, string> = {};
  const el: any = {
    tagName,
    className: "",
    style: new Proxy({}, {
      set: (_t: any, k: string, v: string) => { style[k] = String(v); return true; },
      get: (_t: any, k: string) => style[k],
    }),
    setAttribute: (k: string, v: string) => { attrs[k] = String(v); },
    getAttribute: (k: string) => attrs[k],
    appendChild: (c: any) => { created.push(c); return c; },
    remove: () => {},
    animate: (...args: any[]) => { animateArgs.push(args); cancelCalled = false; return { cancel: () => { cancelCalled = true; } }; },
  };
  return el;
}

function find(tag: string) {
  return created.find((e: any) => e.tagName === tag);
}

beforeEach(() => {
  created = [];
  animateArgs = [];
  cancelCalled = false;
  targets = {};
  rafQueue = [];
  doc = {
    getElementById: (id: string) => targets[id] ?? null,
    body: fakeDiv("BODY"),
    createElement: () => fakeDiv("DIV"),
    createElementNS: (_ns: string, tag: string) => svgEl(tag),
  };
  globalThis.document = doc;
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.window = {
    matchMedia: globalThis.matchMedia,
    innerWidth: 1440,
    innerHeight: 900,
  };
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => { rafQueue.push(cb); return 1; };
  globalThis.cancelAnimationFrame = () => {};
});
afterEach(() => {
  delete (globalThis as any).document;
  delete (globalThis as any).matchMedia;
  delete (globalThis as any).window;
  delete (globalThis as any).requestAnimationFrame;
  delete (globalThis as any).cancelAnimationFrame;
});

function flushRaf(now = performance.now() + 700) {
  const q = rafQueue.splice(0, rafQueue.length);
  for (const cb of q) cb(now);
}

async function load() {
  const mod = await import("../../src/public/choreography");
  return mod.choreograph;
}

describe("choreograph", () => {
  it("no-op untuk landing, Ekosistem dan About (tanpa overlay fixed)", async () => {
    const choreograph = await load();
    for (const path of ["/", "/ekosistem", "/tentang-sistem"] as PublicPath[]) {
      const cleanup = choreograph(path, { x: 10, y: 10, radius: 5 });
      expect(typeof cleanup).toBe("function");
      cleanup();
      expect(created.length).toBe(0);
      expect(animateArgs.length).toBe(0);
    }
  });

  it("tidak membuat overlay saat target hilang", async () => {
    const choreograph = await load();
    const cleanup = choreograph("/tentang-sistem", { x: 10, y: 10, radius: 5 });
    cleanup();
    expect(created.length).toBe(0);
    expect(animateArgs.length).toBe(0);
  });

  it("reduced motion: tidak animate, tidak overlay", async () => {
    globalThis.matchMedia = () => ({ matches: true });
    const choreograph = await load();
    targets["pub-about-heading"] = fakeDiv("DIV", rect(300, 400, 260, 90));
    const cleanup = choreograph("/tentang-sistem", { x: 50, y: 60, radius: 20 });
    cleanup();
    expect(animateArgs.length).toBe(0);
    expect(created.length).toBe(0);
  });

  it("About: target ada tapi tidak ada overlay fixed; underline milik CSS ::after pada #pub-about-heading", async () => {
    targets["pub-about-heading"] = fakeDiv("DIV", rect(300, 400, 260, 90));
    const choreograph = await load();
    const cleanup = choreograph("/tentang-sistem", { x: 50, y: 60, radius: 20 });
    expect(typeof cleanup).toBe("function");
    expect(created.length).toBe(0);
    expect(animateArgs.length).toBe(0);
    cleanup(); // no-op, tidak melempar
  });

  it("Workflow: jejak melalui submission, review, cabang mundur, berhenti di revision", async () => {
    targets["pub-stage-persiapan-data"] = fakeDiv("DIV", rect(100, 200, 120, 60)); // submission: "Persiapan data"
    targets["pub-stage-peninjauan-kaprodi"] = fakeDiv("DIV", rect(400, 300, 140, 50)); // review: "Peninjauan Kaprodi"
    targets["pub-transfer-revision"] = fakeDiv("DIV", rect(700, 250, 100, 40)); // revision
    const choreograph = await load();
    choreograph("/cara-kerja", { x: 10, y: 10, radius: 5 });
    expect(doc.getElementById("pub-transfer-revision")).toBe(targets["pub-transfer-revision"]);
    const svg = find("svg");
    const path = find("path");
    expect(svg).toBeDefined();
    expect(svg.getAttribute("class")).toContain("pub-choreo-overlay");
    expect(svg.getAttribute("class")).toContain("pub-cara-kerja-overlay");
    expect(path).toBeDefined();
    // Jejak domain: submission -> review -> mundur ke submission -> revision.
    const sr = targets["pub-stage-persiapan-data"].getBoundingClientRect();
    const rr = targets["pub-stage-peninjauan-kaprodi"].getBoundingClientRect();
    const vr = targets["pub-transfer-revision"].getBoundingClientRect();
    const scx = sr.left + sr.width / 2;
    const scy = sr.top + sr.height / 2;
    const rcx = rr.left + rr.width / 2;
    const rcy = rr.top + rr.height / 2;
    const vcx = vr.left + vr.width / 2;
    const vcy = vr.top + vr.height / 2;
    expect(path.getAttribute("d")).toBe(`M${scx} ${scy}L${rcx} ${rcy}L${scx} ${scy}L${vcx} ${vcy}`);
    const len = Math.hypot(rcx - scx, rcy - scy) * 2 + Math.hypot(vcx - scx, vcy - scy);
    const kf = animateArgs[0][0];
    expect(kf[0]["stroke-dashoffset"]).toBe(`${len}`);
    expect(kf[1]["stroke-dashoffset"]).toBe("0");
    expect(animateArgs[0][1].duration).toBe(600);
    flushRaf();
    flushRaf();
    expect(path.getAttribute("stroke-dashoffset")).toBe("0");
  });

  it("Demo: elips melewati lubang konsentrik dan mendarat di sekitar pintu masuk chooser", async () => {
    targets["pub-gateway-chooser"] = fakeDiv("DIV", rect(600, 500, 400, 320));
    const choreograph = await load();
    choreograph("/demo", { x: 100, y: 200, radius: 30 });
    expect(doc.getElementById("pub-gateway-chooser")).toBe(targets["pub-gateway-chooser"]);
    const svg = find("svg");
    const ellipse = find("ellipse");
    const circles = created.filter((e: any) => e.tagName === "circle");
    expect(svg).toBeDefined();
    expect(svg.getAttribute("class")).toContain("pub-choreo-overlay");
    expect(svg.getAttribute("class")).toContain("pub-demo-overlay");
    expect(ellipse).toBeDefined();
    expect(circles.length).toBe(2); // lubang konsentrik r=40, r=80
    // keyframes: source -> sekitar chooser
    const kf = animateArgs[0][0];
    expect(kf[0].cx).toBe("100");
    expect(kf[0].cy).toBe("200");
    expect(kf[0].rx).toBe("30");
    expect(kf[0].ry).toBe("30");
    expect(kf[1].cx).toBe("800");  // 600 + 400/2
    expect(kf[1].cy).toBe("660");  // 500 + 320/2
    expect(kf[1].rx).toBe("224");  // 400/2 + 24
    expect(kf[1].ry).toBe("184");  // 320/2 + 24
    expect(animateArgs[0][1].duration).toBe(600);
    flushRaf();
    flushRaf();
    expect(Number(ellipse.getAttribute("cx"))).toBe(800);
    expect(Number(ellipse.getAttribute("cy"))).toBe(660);
    expect(Number(ellipse.getAttribute("rx"))).toBe(224);
    expect(Number(ellipse.getAttribute("ry"))).toBe(184);
  });

  it("interrupt: cleanup membatalkan animasi dan menghapus overlay; retarget membuat animasi baru", async () => {
    targets["pub-stage-persiapan-data"] = fakeDiv("DIV", rect(100, 200, 120, 60));
    targets["pub-stage-peninjauan-kaprodi"] = fakeDiv("DIV", rect(400, 300, 140, 50));
    targets["pub-transfer-revision"] = fakeDiv("DIV", rect(700, 250, 100, 40));
    const choreograph = await load();
    const cleanup = choreograph("/cara-kerja", { x: 10, y: 10, radius: 5 });
    expect(created.length).toBeGreaterThan(0);
    expect(animateArgs.length).toBe(1);
    cleanup();
    expect(cancelCalled).toBe(true);
    // retarget setelah cleanup -> animasi baru, overlay baru
    cancelCalled = false;
    const cleanup2 = choreograph("/cara-kerja", { x: 10, y: 10, radius: 5 });
    expect(animateArgs.length).toBe(2);
    cleanup2();
    expect(cancelCalled).toBe(true);
  });
});
