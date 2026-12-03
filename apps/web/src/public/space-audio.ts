import type { PublicPath } from "./orbit";

export type AmbienceLayer = "space" | "planet" | "orbit" | "satellite" | "celestial";

export type AmbiencePrefs = {
  enabled: boolean;
  volume: number;
  layers: Record<AmbienceLayer, boolean>;
};

export type AmbienceSceneState = {
  phase: number;
  dive: number;
  motion: boolean;
  zoom: number;
  aim: readonly [number, number];
  selected?: PublicPath | undefined;
  hovered?: PublicPath | undefined;
};

export const defaultAmbiencePrefs = (): AmbiencePrefs => ({
  enabled: true,
  volume: 0.45,
  layers: {
    space: true,
    planet: true,
    orbit: true,
    satellite: true,
    celestial: true,
  },
});

const SATELLITE_NOTES: Record<PublicPath, number> = {
  "/": 440,
  "/tentang-sistem": 523.25, // C5 — Core atmosphere
  "/ekosistem": 587.33,      // D5 — Role constellation
  "/cara-kerja": 659.25,     // E5 — Hohmann transfer
  "/demo": 783.99,           // G5 — Workspace gateway
};

const CELESTIAL_NOTES = [1046.5, 1174.66, 1318.51, 1567.98, 1760] as const;

function clamp01(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}

function clampPan(n: number): number {
  return Number.isFinite(n) ? Math.max(-0.85, Math.min(0.85, n)) : 0;
}

function resolveAudioCtor(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as Window & { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  return w.AudioContext ?? w.webkitAudioContext;
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Warm brown/pink filtered cosmic radiation noise.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
  }
  return buffer;
}

/**
 * Procedural Web Audio synthesizer generating 5 spatial ambience layers:
 * deep space void, planetary core, orbital motion, satellites, and celestial sky.
 * Initializes AudioContext lazily on user interaction with zero external assets.
 */
export function createSpaceAmbience(initial: AmbiencePrefs = defaultAmbiencePrefs()) {
  let prefs: AmbiencePrefs = {
    enabled: initial.enabled,
    volume: clamp01(initial.volume),
    layers: { ...initial.layers },
  };
  let visible = true;
  let disposed = false;
  let lastState: AmbienceSceneState = { phase: 0, dive: 0, motion: true, zoom: 1, aim: [0, 0] };

  let ctx: AudioContext | undefined;
  let masterGain: GainNode | undefined;
  let spaceGain: GainNode | undefined;
  let planetGain: GainNode | undefined;
  let planetFilter: BiquadFilterNode | undefined;
  let orbitGain: GainNode | undefined;
  let orbitFilter: BiquadFilterNode | undefined;
  let orbitPan: StereoPannerNode | undefined;
  let satelliteGain: GainNode | undefined;
  let satellitePan: StereoPannerNode | undefined;
  let celestialGain: GainNode | undefined;
  let celestialPan: StereoPannerNode | undefined;
  let reverbSend: GainNode | undefined;

  const activeSources: AudioScheduledSourceNode[] = [];
  let twinkleTimer: ReturnType<typeof setInterval> | undefined;
  const hoverCooldown = new Map<PublicPath, number>();
  let celestialIdx = 0;

  function applyGains(immediate = false) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const tc = immediate ? 0.01 : 0.18;
    const active = prefs.enabled && visible && !disposed;
    const master = active ? prefs.volume : 0;

    masterGain.gain.setTargetAtTime(master, now, tc);
    spaceGain?.gain.setTargetAtTime(prefs.layers.space ? 0.42 : 0, now, tc);

    const coreApproach = lastState.selected === "/tentang-sistem" ? Math.max(0.25, lastState.dive) : lastState.dive * 0.45;
    const planetBase = prefs.layers.planet ? 0.24 + coreApproach * 0.16 : 0;
    planetGain?.gain.setTargetAtTime(planetBase, now, 0.25);
    planetFilter?.frequency.setTargetAtTime(280 + coreApproach * 320, now, 0.25);

    const motionScale = lastState.motion ? 1 : 0.22;
    const zoomScale = 0.75 + Math.min(1.5, Math.max(0.4, lastState.zoom)) * 0.2;
    const orbitBase = prefs.layers.orbit ? 0.16 * motionScale * zoomScale : 0;
    orbitGain?.gain.setTargetAtTime(orbitBase, now, 0.25);
    orbitPan?.pan.setTargetAtTime(clampPan(Math.sin(lastState.phase * 0.00022) * 0.52), now, 0.2);
    orbitFilter?.frequency.setTargetAtTime(220 + Math.cos(lastState.phase * 0.00031) * 55 + lastState.dive * 90, now, 0.25);

    const satTarget = lastState.hovered ?? lastState.selected;
    const satBoost = satTarget && satTarget !== "/" ? 1.35 : 1;
    satelliteGain?.gain.setTargetAtTime(prefs.layers.satellite ? 0.14 * satBoost : 0, now, 0.25);
    if (satellitePan) {
      const targetPan = satTarget ? ((Object.keys(SATELLITE_NOTES).indexOf(satTarget) - 2.5) / 2.5) * 0.45 : 0;
      satellitePan.pan.setTargetAtTime(clampPan(targetPan), now, 0.35);
    }

    celestialGain?.gain.setTargetAtTime(prefs.layers.celestial ? 0.13 : 0, now, 0.25);
    celestialPan?.pan.setTargetAtTime(clampPan(lastState.aim[0] * 1.4), now, 0.25);
  }

  function triggerChime(freq: number, panValue: number, gainPeak: number, attack: number, decay: number, targetGain: GainNode | undefined) {
    if (!ctx || !targetGain || !prefs.enabled || !visible || disposed || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const pan = ctx.createStereoPanner();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    pan.pan.setValueAtTime(clampPan(panValue), now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);

    osc.connect(pan);
    pan.connect(env);
    env.connect(targetGain);
    if (reverbSend) env.connect(reverbSend);

    osc.start(now);
    osc.stop(now + attack + decay + 0.05);
    osc.onended = () => {
      osc.disconnect();
      pan.disconnect();
      env.disconnect();
    };
  }

  function ensureGraph() {
    if (ctx || disposed) return Boolean(ctx);
    const Ctor = resolveAudioCtor();
    if (!Ctor) return false;

    try {
      ctx = new Ctor();
    } catch {
      return false;
    }

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.ratio.setValueAtTime(3, ctx.currentTime);

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, ctx.currentTime);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Stereo cosmic delay tail for ambient depth across planets, orbit, satellites, and sky.
    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.setValueAtTime(0.37, ctx.currentTime);
    delayR.delayTime.setValueAtTime(0.53, ctx.currentTime);
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.setValueAtTime(0.28, ctx.currentTime);
    fbR.gain.setValueAtTime(0.26, ctx.currentTime);
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.setValueAtTime(1350, ctx.currentTime);
    const wetPanL = ctx.createStereoPanner();
    const wetPanR = ctx.createStereoPanner();
    wetPanL.pan.setValueAtTime(-0.55, ctx.currentTime);
    wetPanR.pan.setValueAtTime(0.55, ctx.currentTime);

    reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.32, ctx.currentTime);
    reverbSend.connect(delayL);
    reverbSend.connect(delayR);
    delayL.connect(damp);
    delayR.connect(damp);
    damp.connect(fbL);
    damp.connect(fbR);
    fbL.connect(delayR);
    fbR.connect(delayL);
    delayL.connect(wetPanL);
    delayR.connect(wetPanR);
    wetPanL.connect(compressor);
    wetPanR.connect(compressor);

    const startOsc = (type: OscillatorType, freq: number, gainValue: number, dest: AudioNode) => {
      const osc = ctx!.createOscillator();
      const g = ctx!.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx!.currentTime);
      g.gain.setValueAtTime(gainValue, ctx!.currentTime);
      osc.connect(g);
      g.connect(dest);
      osc.start();
      activeSources.push(osc);
      return osc;
    };

    // 1. Deep space bed (sub drone + solar wind noise).
    spaceGain = ctx.createGain();
    spaceGain.connect(compressor);
    startOsc("sine", 55.0, 0.24, spaceGain);
    startOsc("sine", 55.28, 0.16, spaceGain);
    startOsc("sine", 82.41, 0.08, spaceGain);

    const wind = ctx.createBufferSource();
    wind.buffer = createNoiseBuffer(ctx);
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.setValueAtTime(160, ctx.currentTime);
    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.setValueAtTime(0.065, ctx.currentTime);
    windLfoGain.gain.setValueAtTime(65, ctx.currentTime);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.18, ctx.currentTime);
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(spaceGain);
    wind.start();
    windLfo.start();
    activeSources.push(wind, windLfo);

    // 2. Planetary core pad.
    planetGain = ctx.createGain();
    planetFilter = ctx.createBiquadFilter();
    planetFilter.type = "lowpass";
    planetFilter.frequency.setValueAtTime(280, ctx.currentTime);
    planetFilter.Q.setValueAtTime(1.1, ctx.currentTime);
    planetFilter.connect(planetGain);
    planetGain.connect(compressor);
    planetGain.connect(reverbSend);
    startOsc("triangle", 110.0, 0.18, planetFilter);
    startOsc("sine", 164.81, 0.12, planetFilter);
    startOsc("sine", 246.94, 0.06, planetFilter);

    // 3. Orbital track motion resonance.
    orbitGain = ctx.createGain();
    orbitFilter = ctx.createBiquadFilter();
    orbitFilter.type = "bandpass";
    orbitFilter.frequency.setValueAtTime(240, ctx.currentTime);
    orbitFilter.Q.setValueAtTime(1.8, ctx.currentTime);
    orbitPan = ctx.createStereoPanner();
    orbitFilter.connect(orbitPan);
    orbitPan.connect(orbitGain);
    orbitGain.connect(compressor);
    orbitGain.connect(reverbSend);
    startOsc("triangle", 146.83, 0.14, orbitFilter);
    startOsc("sine", 220.0, 0.11, orbitFilter);

    // 4. Satellite telemetry bed.
    satelliteGain = ctx.createGain();
    satellitePan = ctx.createStereoPanner();
    satellitePan.connect(satelliteGain);
    satelliteGain.connect(compressor);
    satelliteGain.connect(reverbSend);
    startOsc("sine", 293.66, 0.08, satellitePan);
    startOsc("sine", 329.63, 0.07, satellitePan);
    startOsc("sine", 440.0, 0.05, satellitePan);

    // 5. Celestial sky bed + subtle star/comet shimmer.
    celestialGain = ctx.createGain();
    celestialPan = ctx.createStereoPanner();
    const skyFilter = ctx.createBiquadFilter();
    skyFilter.type = "highpass";
    skyFilter.frequency.setValueAtTime(420, ctx.currentTime);
    skyFilter.connect(celestialPan);
    celestialPan.connect(celestialGain);
    celestialGain.connect(compressor);
    celestialGain.connect(reverbSend);
    startOsc("sine", 659.25, 0.045, skyFilter);
    startOsc("sine", 880.0, 0.032, skyFilter);

    twinkleTimer = setInterval(() => {
      if (!prefs.layers.celestial || !prefs.enabled || !visible || ctx?.state !== "running") return;
      const freq = CELESTIAL_NOTES[celestialIdx % CELESTIAL_NOTES.length]!;
      const pan = ((celestialIdx * 0.618) % 1) * 1.4 - 0.7;
      celestialIdx++;
      triggerChime(freq, pan, 0.045, 0.55, 2.8, celestialGain);
    }, 4800);

    applyGains(true);
    return true;
  }

  function updateContextState() {
    if (!ctx || disposed) return;
    const shouldRun = prefs.enabled && visible;
    if (shouldRun && ctx.state === "suspended") {
      void ctx.resume().then(() => applyGains()).catch(() => {});
    } else if (!shouldRun && ctx.state === "running") {
      applyGains();
      setTimeout(() => {
        if (ctx && !disposed && (!prefs.enabled || !visible) && ctx.state === "running") {
          void ctx.suspend().catch(() => {});
        }
      }, 240);
    } else {
      applyGains();
    }
  }

  return {
    unlock() {
      if (disposed || !prefs.enabled) return;
      if (!ensureGraph()) return;
      updateContextState();
    },
    setPrefs(next: AmbiencePrefs) {
      prefs = {
        enabled: next.enabled,
        volume: clamp01(next.volume),
        layers: { ...next.layers },
      };
      if (prefs.enabled && visible && !ctx) {
        ensureGraph();
      }
      updateContextState();
    },
    setVisible(nextVisible: boolean) {
      if (visible === nextVisible) return;
      visible = nextVisible;
      updateContextState();
    },
    sync(state: AmbienceSceneState) {
      lastState = state;
      if (ctx && prefs.enabled && visible) applyGains();
    },
    cueHover(path: PublicPath, pan = 0) {
      if (!prefs.enabled || !prefs.layers.satellite || !visible || disposed) return;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const prev = hoverCooldown.get(path) ?? -Infinity;
      if (now - prev < 220) return;
      hoverCooldown.set(path, now);
      triggerChime(SATELLITE_NOTES[path], pan, 0.055, 0.03, 0.65, satelliteGain);
    },
    cueTravel(path: PublicPath, pan = 0) {
      if (!prefs.enabled || !prefs.layers.satellite || !visible || disposed) return;
      if (!ctx) ensureGraph();
      const base = SATELLITE_NOTES[path];
      triggerChime(base, pan, 0.08, 0.04, 1.35, satelliteGain);
      triggerChime(base * 1.5, pan * 0.5, 0.045, 0.09, 1.65, celestialGain);
    },
    isRunning(): boolean {
      return Boolean(ctx && ctx.state === "running" && prefs.enabled && visible && !disposed);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (twinkleTimer !== undefined) {
        clearInterval(twinkleTimer);
        twinkleTimer = undefined;
      }
      for (const src of activeSources) {
        try { src.stop(); } catch {}
        try { src.disconnect(); } catch {}
      }
      activeSources.length = 0;
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = undefined;
      }
    },
  };
}
