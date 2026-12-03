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

  let activeSources: AudioScheduledSourceNode[] = [];
  let twinkleTimer: ReturnType<typeof setInterval> | undefined;
  let suspendTimer: ReturnType<typeof setTimeout> | undefined;
  let lastContinuousSyncMs = -Infinity;
  let lastContinuousSignature = "";
  const hoverCooldown = new Map<PublicPath, number>();
  let celestialIdx = 0;
  let failedInitAttempts = 0;
  const MAX_INIT_ATTEMPTS = 2;

  function ensureTwinkleTimer() {
    if (twinkleTimer !== undefined || disposed || !ctx) return;
    twinkleTimer = setInterval(() => {
      if (!prefs.layers.celestial || !prefs.enabled || !visible || ctx?.state !== "running") return;
      const freq = CELESTIAL_NOTES[celestialIdx % CELESTIAL_NOTES.length]!;
      const pan = ((celestialIdx * 0.618) % 1) * 1.4 - 0.7;
      celestialIdx++;
      try {
        triggerChime("celestial", freq, pan, 0.045, 0.55, 2.8, celestialGain);
      } catch {
        // Best-effort ambient shimmer.
      }
    }, 4800);
  }

  function stopTwinkleTimer() {
    if (twinkleTimer !== undefined) {
      clearInterval(twinkleTimer);
      twinkleTimer = undefined;
    }
  }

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

  function triggerChime(
    layer: AmbienceLayer,
    freq: number,
    panValue: number,
    gainPeak: number,
    attack: number,
    decay: number,
    targetGain: GainNode | undefined,
  ) {
    if (
      !ctx ||
      !targetGain ||
      !prefs.enabled ||
      !prefs.layers[layer] ||
      prefs.volume <= 0 ||
      !visible ||
      disposed ||
      ctx.state !== "running"
    ) {
      return;
    }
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

    // Connect strictly into targetGain so layer gain (0 when disabled) and
    // masterGain both dry-gate and wet/reverb-gate the chime output (AUD-01).
    osc.connect(pan);
    pan.connect(env);
    env.connect(targetGain);

    osc.start(now);
    osc.stop(now + attack + decay + 0.05);
    osc.onended = () => {
      try { osc.disconnect(); } catch {}
      try { pan.disconnect(); } catch {}
      try { env.disconnect(); } catch {}
    };
  }

  function ensureGraph(): boolean {
    if (ctx) return true;
    if (disposed || failedInitAttempts >= MAX_INIT_ATTEMPTS) return false;
    const Ctor = resolveAudioCtor();
    if (!Ctor) {
      failedInitAttempts = MAX_INIT_ATTEMPTS;
      return false;
    }

    let localCtx: AudioContext | undefined;
    const localSources: AudioScheduledSourceNode[] = [];
    let localTimer: ReturnType<typeof setInterval> | undefined;

    try {
      localCtx = new Ctor();
      const compressor = localCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, localCtx.currentTime);
      compressor.ratio.setValueAtTime(3, localCtx.currentTime);

      const localMaster = localCtx.createGain();
      localMaster.gain.setValueAtTime(0, localCtx.currentTime);
      compressor.connect(localMaster);
      localMaster.connect(localCtx.destination);

      // Stereo cosmic delay tail for ambient depth across planets, orbit, satellites, and sky.
      const delayL = localCtx.createDelay(1.0);
      const delayR = localCtx.createDelay(1.0);
      delayL.delayTime.setValueAtTime(0.37, localCtx.currentTime);
      delayR.delayTime.setValueAtTime(0.53, localCtx.currentTime);
      const fbL = localCtx.createGain();
      const fbR = localCtx.createGain();
      fbL.gain.setValueAtTime(0.28, localCtx.currentTime);
      fbR.gain.setValueAtTime(0.26, localCtx.currentTime);
      const damp = localCtx.createBiquadFilter();
      damp.type = "lowpass";
      damp.frequency.setValueAtTime(1350, localCtx.currentTime);
      const wetPanL = localCtx.createStereoPanner();
      const wetPanR = localCtx.createStereoPanner();
      wetPanL.pan.setValueAtTime(-0.55, localCtx.currentTime);
      wetPanR.pan.setValueAtTime(0.55, localCtx.currentTime);

      const localReverb = localCtx.createGain();
      localReverb.gain.setValueAtTime(0.32, localCtx.currentTime);
      localReverb.connect(delayL);
      localReverb.connect(delayR);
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
        const osc = localCtx!.createOscillator();
        const g = localCtx!.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, localCtx!.currentTime);
        g.gain.setValueAtTime(gainValue, localCtx!.currentTime);
        osc.connect(g);
        g.connect(dest);
        osc.start();
        localSources.push(osc);
        return osc;
      };

      // 1. Deep space bed (sub drone + solar wind noise).
      const localSpaceGain = localCtx.createGain();
      localSpaceGain.connect(compressor);
      startOsc("sine", 55.0, 0.24, localSpaceGain);
      startOsc("sine", 55.28, 0.16, localSpaceGain);
      startOsc("sine", 82.41, 0.08, localSpaceGain);

      const wind = localCtx.createBufferSource();
      wind.buffer = createNoiseBuffer(localCtx);
      wind.loop = true;
      const windFilter = localCtx.createBiquadFilter();
      windFilter.type = "lowpass";
      windFilter.frequency.setValueAtTime(160, localCtx.currentTime);
      const windLfo = localCtx.createOscillator();
      const windLfoGain = localCtx.createGain();
      windLfo.frequency.setValueAtTime(0.065, localCtx.currentTime);
      windLfoGain.gain.setValueAtTime(65, localCtx.currentTime);
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);
      const windGain = localCtx.createGain();
      windGain.gain.setValueAtTime(0.18, localCtx.currentTime);
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(localSpaceGain);
      wind.start();
      windLfo.start();
      localSources.push(wind, windLfo);

      // 2. Planetary core pad.
      const localPlanetGain = localCtx.createGain();
      const localPlanetFilter = localCtx.createBiquadFilter();
      localPlanetFilter.type = "lowpass";
      localPlanetFilter.frequency.setValueAtTime(280, localCtx.currentTime);
      localPlanetFilter.Q.setValueAtTime(1.1, localCtx.currentTime);
      localPlanetFilter.connect(localPlanetGain);
      localPlanetGain.connect(compressor);
      localPlanetGain.connect(localReverb);
      startOsc("triangle", 110.0, 0.18, localPlanetFilter);
      startOsc("sine", 164.81, 0.12, localPlanetFilter);
      startOsc("sine", 246.94, 0.06, localPlanetFilter);

      // 3. Orbital track motion resonance.
      const localOrbitGain = localCtx.createGain();
      const localOrbitFilter = localCtx.createBiquadFilter();
      localOrbitFilter.type = "bandpass";
      localOrbitFilter.frequency.setValueAtTime(240, localCtx.currentTime);
      localOrbitFilter.Q.setValueAtTime(1.8, localCtx.currentTime);
      const localOrbitPan = localCtx.createStereoPanner();
      localOrbitFilter.connect(localOrbitPan);
      localOrbitPan.connect(localOrbitGain);
      localOrbitGain.connect(compressor);
      localOrbitGain.connect(localReverb);
      startOsc("triangle", 146.83, 0.14, localOrbitFilter);
      startOsc("sine", 220.0, 0.11, localOrbitFilter);

      // 4. Satellite telemetry bed.
      const localSatelliteGain = localCtx.createGain();
      const localSatellitePan = localCtx.createStereoPanner();
      localSatellitePan.connect(localSatelliteGain);
      localSatelliteGain.connect(compressor);
      localSatelliteGain.connect(localReverb);
      startOsc("sine", 293.66, 0.08, localSatellitePan);
      startOsc("sine", 329.63, 0.07, localSatellitePan);
      startOsc("sine", 440.0, 0.05, localSatellitePan);

      // 5. Celestial sky bed + subtle star/comet shimmer.
      const localCelestialGain = localCtx.createGain();
      const localCelestialPan = localCtx.createStereoPanner();
      const skyFilter = localCtx.createBiquadFilter();
      skyFilter.type = "highpass";
      skyFilter.frequency.setValueAtTime(420, localCtx.currentTime);
      skyFilter.connect(localCelestialPan);
      localCelestialPan.connect(localCelestialGain);
      localCelestialGain.connect(compressor);
      localCelestialGain.connect(localReverb);
      startOsc("sine", 659.25, 0.045, skyFilter);
      startOsc("sine", 880.0, 0.032, skyFilter);

      if (prefs.enabled && visible) ensureTwinkleTimer();

      // Commit graph references only after transactional setup succeeds (AUD-02).
      ctx = localCtx;
      masterGain = localMaster;
      spaceGain = localSpaceGain;
      planetGain = localPlanetGain;
      planetFilter = localPlanetFilter;
      orbitGain = localOrbitGain;
      orbitFilter = localOrbitFilter;
      orbitPan = localOrbitPan;
      satelliteGain = localSatelliteGain;
      satellitePan = localSatellitePan;
      celestialGain = localCelestialGain;
      celestialPan = localCelestialPan;
      twinkleTimer = localTimer;
      activeSources = localSources;
      failedInitAttempts = 0;

      applyGains(true);
      return true;
    } catch {
      failedInitAttempts += 1;
      if (localTimer !== undefined) clearInterval(localTimer);
      for (const src of localSources) {
        try { src.stop(); } catch {}
        try { src.disconnect(); } catch {}
      }
      if (localCtx) {
        try { void localCtx.close().catch(() => {}); } catch {}
      }
      return false;
    }
  }

  function updateContextState() {
    if (!ctx || disposed) return;
    if (suspendTimer !== undefined) {
      clearTimeout(suspendTimer);
      suspendTimer = undefined;
    }
    const shouldRun = prefs.enabled && visible;
    if (shouldRun) {
      ensureTwinkleTimer();
      if (ctx.state === "suspended") {
        void ctx.resume().then(() => applyGains()).catch(() => {});
      } else {
        applyGains();
      }
    } else {
      stopTwinkleTimer();
      if (ctx.state === "running") {
        applyGains();
        suspendTimer = setTimeout(() => {
          suspendTimer = undefined;
          if (ctx && !disposed && (!prefs.enabled || !visible) && ctx.state === "running") {
            void ctx.suspend().catch(() => {});
          }
        }, 240);
      } else {
        applyGains();
      }
    }
  }

  return {
    unlock() {
      try {
        if (disposed || !prefs.enabled) return;
        if (!ensureGraph()) return;
        updateContextState();
      } catch {
        // Decorative audio must never block primary interaction.
      }
    },
    setPrefs(next: AmbiencePrefs) {
      try {
        prefs = {
          enabled: next.enabled,
          volume: clamp01(next.volume),
          layers: { ...next.layers },
        };
        if (prefs.enabled && visible && !ctx) {
          ensureGraph();
        }
        updateContextState();
      } catch {
        // Keep preferences resilient even if AudioContext throws.
      }
    },
    setVisible(nextVisible: boolean) {
      try {
        if (visible === nextVisible) return;
        visible = nextVisible;
        updateContextState();
      } catch {
        // Ignore transient visibility audio errors.
      }
    },
    sync(state: AmbienceSceneState) {
      try {
        lastState = state;
        if (!ctx || !prefs.enabled || !visible) return;
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        const discrete = `${state.selected ?? ""}|${state.hovered ?? ""}|${state.motion}|${state.dive > 0}`;
        if (discrete !== lastContinuousSignature || now - lastContinuousSyncMs >= 48) {
          lastContinuousSignature = discrete;
          lastContinuousSyncMs = now;
          applyGains();
        }
      } catch {
        // Ignore transient sync errors.
      }
    },
    cueHover(path: PublicPath, pan = 0) {
      try {
        if (!prefs.enabled || !prefs.layers.satellite || !visible || disposed) return;
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        const prev = hoverCooldown.get(path) ?? -Infinity;
        if (now - prev < 220) return;
        hoverCooldown.set(path, now);
        triggerChime("satellite", SATELLITE_NOTES[path], pan, 0.055, 0.03, 0.65, satelliteGain);
      } catch {
        // Ignore cue errors.
      }
    },
    cueTravel(path: PublicPath, pan = 0) {
      try {
        if (!prefs.enabled || !visible || disposed) return;
        if (!prefs.layers.satellite && !prefs.layers.celestial) return;
        if (!ctx && !ensureGraph()) return;
        const base = SATELLITE_NOTES[path];
        if (prefs.layers.satellite) {
          triggerChime("satellite", base, pan, 0.08, 0.04, 1.35, satelliteGain);
        }
        if (prefs.layers.celestial) {
          triggerChime("celestial", base * 1.5, pan * 0.5, 0.045, 0.09, 1.65, celestialGain);
        }
      } catch {
        // Ignore cue errors so navigation always succeeds (AUD-02).
      }
    },
    isAvailable(): boolean {
      return !disposed && failedInitAttempts < MAX_INIT_ATTEMPTS && (Boolean(ctx) || Boolean(resolveAudioCtor()));
    },
    isRunning(): boolean {
      return Boolean(ctx && ctx.state === "running" && prefs.enabled && visible && !disposed);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (suspendTimer !== undefined) {
        clearTimeout(suspendTimer);
        suspendTimer = undefined;
      }
      stopTwinkleTimer();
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
