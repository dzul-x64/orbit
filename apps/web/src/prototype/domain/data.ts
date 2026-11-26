// @impl:I18N-01
import type { Course, DemoPage, DemoState, Role } from "./models";

export interface RoleInfo {
  name: string;
  desc: string;
  nav: DemoPage[];
}

export const ROLES: Record<Role, RoleInfo> = {
  MAHASISWA: {
    name: "Student",
    desc: "Personal schedule",
    nav: ["Schedule", "Changes", "Other"],
  },
  DOSEN: {
    name: "Lecturer",
    desc: "Manage teaching schedule",
    nav: ["Schedule", "Requests", "Preferences", "Other"],
  },
  KAPRODI: {
    name: "Head of Study Program",
    desc: "Review & approval",
    nav: ["Approvals", "Schedule", "Statistics", "Other"],
  },
  BAAK: {
    name: "BAAK",
    desc: "Academic operations",
    nav: ["Home", "Data", "Schedule", "Other"],
  },
};

export const SYMBOLS = {
  Schedule: "▦",
  Changes: "↺",
  Other: "☰",
  Requests: "⇄",
  Preferences: "◫",
  Approvals: "✓",
  Statistics: "▥",
  Home: "⌂",
  Data: "▤",
} as const;

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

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
      type: "Incidental",
      status: "Awaiting approval",
      from: "Monday · 07.00–08.40 · GK1-101",
      to: "Wednesday · 10.00–11.40 · GK1-102",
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
