import { describe, expect, it } from "bun:test";
import { createDemo, nextOperationId } from "../../src/demo/index.ts";
import { createSpaceAmbience, defaultAmbiencePrefs } from "../../src/public/space-audio.ts";

describe("AUD-01 & AUD-02 SpaceAmbience safety and layer gating", () => {
  it("AUD-01: disabled layer sends zero dry or wet chimes to reverb/master", () => {
    const connections: { from: MockGainNode | string; to: MockGainNode | string }[] = [];
    class MockGainNode {
      gain = { value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
      targets: (MockGainNode | string)[] = [];
      constructor(public id: number) {}
      connect(dest: MockGainNode | { label?: string }) {
        const target = dest instanceof MockGainNode ? dest : (dest.label ?? "dest");
        this.targets.push(target);
        connections.push({ from: this, to: target });
      }
      disconnect() {}
    }

    let gainSeq = 0;
    const allGains: MockGainNode[] = [];
    let chimeOscCount = 0;

    class MockAudioContext {
      state: AudioContextState = "running";
      currentTime = 0;
      sampleRate = 8000;
      destination = { label: "destination" };
      createDynamicsCompressor() {
        return { label: "compressor", threshold: { setValueAtTime() {} }, ratio: { setValueAtTime() {} }, connect() {} };
      }
      createGain() {
        const g = new MockGainNode(++gainSeq);
        allGains.push(g);
        return g;
      }
      createDelay() {
        return { label: "delay", delayTime: { setValueAtTime() {} }, connect() {} };
      }
      createBiquadFilter() {
        return { label: "filter", type: "lowpass", frequency: { setValueAtTime() {}, setTargetAtTime() {} }, Q: { setValueAtTime() {} }, connect() {} };
      }
      createStereoPanner() {
        return {
          label: "panner",
          pan: { setValueAtTime() {}, setTargetAtTime() {} },
          connect() {},
          disconnect() {},
        };
      }
      createOscillator() {
        chimeOscCount += 1;
        return { type: "sine", frequency: { setValueAtTime() {} }, connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
      }
      createBuffer(_c: number, l: number) { return { getChannelData: () => new Float32Array(l) }; }
      createBufferSource() { return { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {} }; }
      suspend() { this.state = "suspended"; return Promise.resolve(); }
      resume() { this.state = "running"; return Promise.resolve(); }
      close() { this.state = "closed"; return Promise.resolve(); }
    }

    const origWin = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { AudioContext: MockAudioContext };
    try {
      const prefs = defaultAmbiencePrefs();
      prefs.layers.celestial = false;
      const audio = createSpaceAmbience(prefs);
      audio.unlock();

      // Reverb send is the gain connected to "delay"; layer faders are gains connecting to BOTH "compressor" and reverbSend.
      const reverbNode = allGains.find((g) => g.targets.filter((t) => t === "delay").length === 2)!;
      const wetLayerFaders = allGains.filter((g) => g.targets.includes("compressor") && g.targets.includes(reverbNode));
      expect(wetLayerFaders.length).toBe(4); // planet, orbit, satellite, celestial
      const satelliteGain = wetLayerFaders[2]!;
      const celestialGain = wetLayerFaders[3]!;

      const beforeChimeConnections = connections.length;
      chimeOscCount = 0;
      audio.cueTravel("/demo", 0.25);

      const newConns = connections.slice(beforeChimeConnections);
      expect(chimeOscCount).toBe(1);
      // Chime must route into satelliteGain (post-fader), never directly into reverbNode or celestialGain.
      expect(newConns.some((c) => c.to === reverbNode)).toBe(false);
      expect(newConns.some((c) => c.to === celestialGain)).toBe(false);
      expect(newConns.some((c) => c.to === satelliteGain)).toBe(true);
      audio.dispose();
    } finally {
      if (origWin === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = origWin;
    }
  });

  it("AUD-02: transactional init closes leaked AudioContext and isolates navigation cues on node throw", () => {
    let closedCount = 0;
    let initAttempts = 0;

    class BrokenPannerContext {
      state: AudioContextState = "running";
      currentTime = 0;
      sampleRate = 8000;
      destination = {};
      constructor() { initAttempts += 1; }
      createDynamicsCompressor() { return { threshold: { setValueAtTime() {} }, ratio: { setValueAtTime() {} }, connect() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} }; }
      createDelay() { return { delayTime: { setValueAtTime() {} }, connect() {} }; }
      createBiquadFilter() { return { type: "lowpass", frequency: { setValueAtTime() {} }, connect() {} }; }
      createStereoPanner() { throw new Error("StereoPanner unsupported"); }
      close() { closedCount += 1; return Promise.resolve(); }
    }

    const origWin = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = { AudioContext: BrokenPannerContext };
    try {
      const audio = createSpaceAmbience(defaultAmbiencePrefs());
      expect(() => audio.unlock()).not.toThrow();
      expect(() => audio.cueTravel("/demo", 0)).not.toThrow();
      expect(() => audio.cueTravel("/ekosistem", 0)).not.toThrow();
      expect(audio.isRunning()).toBe(false);
      // Capped retries (MAX_INIT_ATTEMPTS = 2) and each partial context closed cleanly.
      expect(initAttempts).toBe(2);
      expect(closedCount).toBe(2);
      expect(audio.isAvailable()).toBe(false);
      audio.dispose();
    } finally {
      if (origWin === undefined) delete (globalThis as { window?: unknown }).window;
      else (globalThis as { window?: unknown }).window = origWin;
    }
  });
});

describe("WS-01..WS-04 & WS-12 demo adapter hardening", () => {
  it("WS-02 & WS-01: reset increments epoch and actorId guard blocks cross-tab account mismatch", async () => {
    const map = new Map<string, string>();
    const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
    const demo = createDemo(storage);
    expect(demo.getEpoch()).toBe(0);
    demo.switchAccount("dosen");
    const evalRes = demo.evaluate({ sessionId: "if-201-a", week: 5, scope: "INCIDENTAL" }, { weekday: 2, start: 785, roomId: "GK1-102" });
    expect(evalRes.ok).toBe(true);

    const mismatched = await demo.mutate(
      { kind: "submit", selection: { sessionId: "if-201-a", week: 5, scope: "INCIDENTAL" }, target: { weekday: 2, start: 785, roomId: "GK1-102" }, expectedVersion: evalRes.version },
      { actorId: "kaprodi", delayMs: 0 },
    );
    expect(mismatched.ok).toBe(false);
    if (!mismatched.ok) expect(mismatched.code).toBe("SESSION_CHANGED");

    demo.reset();
    expect(demo.getEpoch()).toBe(1);
    expect(demo.getAccount()).toBeNull();
  });

  it("WS-03 & WS-04: rejects malformed partial JSON and reports storage read/write faults", () => {
    const map = new Map<string, string>();
    map.set("orbit-demo-v1", JSON.stringify({
      schema: 1,
      state: { semester: { id: "2026-ganjil", weeks: 16, startDate: "2026-08-31" }, version: 0 },
      accountId: "unknown-id",
      sessionRevision: 1,
      now: "not-a-date",
      scenario: "normal",
      receipts: [null],
    }));
    const demo = createDemo({
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => { map.set(k, v); },
    });
    // Should reject partial invalid snapshot cleanly and surface warning rather than crashing.
    expect(demo.getAccount()).toBeNull();
    expect(demo.storageWarning()).toBeTruthy();
    demo.switchAccount("baak");
    expect(demo.getView().schedule.length).toBeGreaterThan(0);

    // Write failure must throw cleanly and expose warning rather than silently succeeding.
    const readonlyDemo = createDemo({
      getItem: () => null,
      setItem: () => { throw new Error("QuotaExceededError"); },
    });
    expect(() => readonlyDemo.switchAccount("dosen")).toThrow();
    expect(readonlyDemo.storageWarning()).toContain("Gagal menyimpan");
  });

  it("WS-12: nextOperationId produces unique IDs even when crypto.randomUUID is unavailable", () => {
    const origCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, "crypto", {
      value: { randomUUID: undefined },
      configurable: true,
    });
    try {
      const a = nextOperationId();
      const b = nextOperationId();
      expect(a).toMatch(/^demo-op-/);
      expect(b).toMatch(/^demo-op-/);
      expect(a).not.toBe(b);
    } finally {
      Object.defineProperty(globalThis, "crypto", { value: origCrypto, configurable: true });
    }
  });
});
