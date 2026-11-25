import type { Course, DemoPage, DemoState, Role } from "./models";

export interface RoleInfo {
  name: string;
  desc: string;
  nav: DemoPage[];
}

export const ROLES: Record<Role, RoleInfo> = {
  MAHASISWA: {
    name: "Mahasiswa",
    desc: "Jadwal personal",
    nav: ["Jadwal", "Perubahan", "Lainnya"],
  },
  DOSEN: {
    name: "Dosen",
    desc: "Kelola jadwal mengajar",
    nav: ["Jadwal", "Pengajuan", "Preferensi", "Lainnya"],
  },
  KAPRODI: {
    name: "Kaprodi",
    desc: "Review & persetujuan",
    nav: ["Persetujuan", "Jadwal", "Statistik", "Lainnya"],
  },
  BAAK: {
    name: "BAAK",
    desc: "Operasional akademik",
    nav: ["Beranda", "Data", "Jadwal", "Lainnya"],
  },
};

export const SYMBOLS = {
  Jadwal: "▦",
  Perubahan: "↺",
  Lainnya: "☰",
  Pengajuan: "⇄",
  Preferensi: "◫",
  Persetujuan: "✓",
  Statistik: "▥",
  Beranda: "⌂",
  Data: "▤",
} as const;

export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"] as const;

export const COURSES: Course[] = [
  { n: "Basis Data", d: 0, start: 420, dur: 100, r: "GK1-101", code: "IF201" },
  { n: "Rekayasa Perangkat Lunak", d: 0, start: 550, dur: 100, r: "GK1-102", code: "IF203" },
  { n: "Statistika", d: 0, start: 780, dur: 100, r: "GK1-103", code: "IF205" },
  { n: "Pemrograman Berorientasi Objek", d: 1, start: 480, dur: 150, r: "GK1-102", code: "IF204" },
  { n: "Praktikum Jaringan", d: 2, start: 480, dur: 170, r: "LAB-01", code: "IF206" },
  { n: "Sistem Operasi", d: 3, start: 780, dur: 100, r: "GK1-101", code: "IF207" },
  { n: "Algoritma", d: 4, start: 420, dur: 150, r: "GK1-103", code: "IF101" },
];

export const INITIAL_STATE: DemoState = {
  role: null,
  page: "landing",
  week: 5,
  day: 0,
  mode: "weekly",
  tickets: [
    {
      id: 1,
      name: "Basis Data — RA",
      type: "Insidental",
      status: "Menunggu persetujuan",
      from: "Senin · 07.00–08.40 · GK1-101",
      to: "Rabu · 10.00–11.40 · GK1-102",
    },
  ],
  allocated: 297,
  committed: [],
  staged: [],
  redo: [],
  notesRead: false,
  job: false,
  review: false,
  published: false,
  notificationFilter: "all",
  pref: [],
  pending: null,
};

export const SEED = 20261018;
export const TOTAL_WEEKS = 16;
export const START_MINUTE = 420;
export const END_MINUTE = 1080;
