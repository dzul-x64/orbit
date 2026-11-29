export const destinations = [
  { path: "/tentang-sistem", number: "01", label: "Tentang Sistem", cue: "Misi", signature: "Turun ke atmosfer", anchor: [111, 117], angle: -2.27, radius: 307, tilt: 0.58, period: 38 },
  { path: "/ekosistem", number: "02", label: "Ekosistem", cue: "Peran", signature: "Sinkronisasi orbit", anchor: [691, 157], angle: -0.54, radius: 281, tilt: 0.7, period: 46 },
  { path: "/cara-kerja", number: "03", label: "Cara Kerja", cue: "Alur", signature: "Transfer orbital", anchor: [111, 586], angle: 2.4, radius: 307, tilt: 0.82, period: 55 },
  { path: "/demo", number: "04", label: "Workspace", cue: "Akun demo", signature: "Gerbang orbital", anchor: [691, 625], angle: 0.86, radius: 292, tilt: 0.7, period: 63 },
] as const;

export type Destination = (typeof destinations)[number];
export type PublicPath = Destination["path"] | "/";
export type Renderer = "3d" | "2d" | "static";
export type Motion = "full" | "compact" | "minimal" | "off";

export const epoch = typeof performance === "undefined" ? 0 : performance.now();

export function orbitPoint(satellite: Destination, elapsed: number, tier: Renderer, yaw = 0, pitch = 0) {
  const theta = satellite.angle + elapsed / (satellite.period * 1000) * (2 * Math.PI);
  const planeY = Math.sin(theta) * satellite.radius;
  const x = Math.cos(theta) * satellite.radius;
  const y = planeY * Math.cos(satellite.tilt + pitch);
  const z = planeY * Math.sin(satellite.tilt + pitch);
  const depth = tier === "3d" ? z * Math.cos(yaw) - x * Math.sin(yaw) : 0;
  const side = tier === "3d" ? x * Math.cos(yaw) + z * Math.sin(yaw) : x;
  const scale = 880 / (880 - depth);
  return { x: 400 + side * scale, y: 360 + y * scale, depth, scale };
}
