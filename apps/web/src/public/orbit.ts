export const destinations = [
  { path: "/tentang-sistem", number: "01", label: "Tentang Sistem", cue: "Misi", signature: "Turun ke atmosfer", anchor: [111, 117], angle: -2.27, radius: 307, tilt: 0.58, period: 38 },
  { path: "/ekosistem", number: "02", label: "Ekosistem", cue: "Peran", signature: "Sinkronisasi orbit", anchor: [691, 157], angle: -0.54, radius: 281, tilt: 0.7, period: 46 },
  { path: "/cara-kerja", number: "03", label: "Cara Kerja", cue: "Alur", signature: "Transfer orbital", anchor: [111, 586], angle: 2.4, radius: 307, tilt: 0.82, period: 55 },
  { path: "/demo", number: "04", label: "Workspace", cue: "Akun demo", signature: "Gerbang orbital", anchor: [691, 625], angle: 0.86, radius: 292, tilt: 0.7, period: 63 },
] as const;

export type Destination = (typeof destinations)[number];
export type PublicPath = Destination["path"] | "/";
export type Motion = "full" | "compact" | "minimal" | "off" | "static";
