export type Tier = "3d" | "simple" | "2d" | "static";
export type RendererPreference = "auto" | Tier;

export type DeviceCapabilities = {
  webgl2: boolean;
  softwareRenderer: boolean;
  maxTextureSize: number;
  cores?: number | undefined;
  memoryGB?: number | undefined;
  saveData: boolean;
  coarsePointer: boolean;
};

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render|lavapipe/i;

/**
 * Classifies a device into the lightest-adequate visual tier:
 * - "2d": low-spec, save-data, no WebGL2, or software rasterizer (lowest GPU/CPU cost).
 * - "simple": mid-spec hardware WebGL2 (lightweight 3D without bump maps or MSAA).
 * - "3d": high-spec hardware WebGL2 desktop/workstation (>= 8 cores & >= 8 GB RAM when reported).
 */
export function classifyDeviceTier(caps: DeviceCapabilities): Exclude<Tier, "static"> {
  if (!caps.webgl2 || caps.softwareRenderer || caps.saveData || caps.maxTextureSize < 2048) {
    return "2d";
  }

  const cores = caps.cores;
  const memoryGB = caps.memoryGB;

  if ((cores !== undefined && cores <= 2) || (memoryGB !== undefined && memoryGB <= 2)) {
    return "2d";
  }
  if (memoryGB !== undefined && memoryGB <= 4 && cores !== undefined && cores <= 4) {
    return "2d";
  }
  if (caps.coarsePointer && (memoryGB === undefined || memoryGB <= 4) && (cores === undefined || cores <= 4)) {
    return "2d";
  }

  const highCores = (cores ?? 4) >= 8;
  const highMemory = memoryGB === undefined || memoryGB >= 8;
  if (!caps.coarsePointer && caps.maxTextureSize >= 4096 && highCores && highMemory) {
    return "3d";
  }

  return "simple";
}

/**
 * Probes current browser hardware/WebGL2 capabilities using a short-lived probe
 * canvas that immediately releases its context. Safe in headless/SSR environments.
 */
export function probeDeviceCapabilities(): DeviceCapabilities {
  const nav = typeof navigator !== "undefined"
    ? (navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } })
    : undefined;
  const cores = typeof nav?.hardwareConcurrency === "number" ? nav.hardwareConcurrency : undefined;
  const memoryGB = typeof nav?.deviceMemory === "number" ? nav.deviceMemory : undefined;
  const saveData = Boolean(nav?.connection?.saveData);
  const coarsePointer = typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(pointer: coarse)").matches
    : false;

  if (typeof document === "undefined") {
    return { webgl2: false, softwareRenderer: false, maxTextureSize: 0, cores, memoryGB, saveData, coarsePointer };
  }

  let webgl2 = false;
  let softwareRenderer = false;
  let maxTextureSize = 0;

  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2", {
      alpha: true,
      depth: true,
      stencil: false,
      powerPreference: "low-power",
    });
    if (gl && !gl.isContextLost() && gl.getContextAttributes()?.depth && gl.getParameter(gl.DEPTH_BITS)) {
      webgl2 = true;
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        const rendererStr = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "");
        softwareRenderer = SOFTWARE_RENDERER_RE.test(rendererStr);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    webgl2 = false;
  }

  return { webgl2, softwareRenderer, maxTextureSize, cores, memoryGB, saveData, coarsePointer };
}

export function detectDeviceTier(): Exclude<Tier, "static"> {
  return classifyDeviceTier(probeDeviceCapabilities());
}
