import type { DemoAccount, DemoScenario, OrbitState } from '../domain/model.ts';

export const DEMO_NOW = '2026-10-19T08:00:00+07:00';
export const DEMO_ACCOUNTS = [
  { id: 'dosen', role: 'DOSEN', name: 'Raka Pratama', username: 'raka.demo' },
  { id: 'kaprodi', role: 'KAPRODI', name: 'Nadia Kartika', username: 'nadia.demo' },
  { id: 'baak', role: 'BAAK', name: 'Dina Kusuma', username: 'dina.demo' },
  { id: 'mahasiswa', role: 'MAHASISWA', name: 'Alya Putri', username: 'demo-26001' },
  { id: 'mahasiswa-control', role: 'MAHASISWA', name: 'Bima Saputra', username: 'demo-26002' },
] as const satisfies readonly DemoAccount[];
export const DEMO_SCENARIOS = {
  normal: 'Normal', stale: 'Revisi usang', uncertain: 'Respons tidak pasti', conflict: 'Konflik baru',
  expiry: 'Lewati tenggat', failed: 'Operasi gagal',
} as const satisfies Record<DemoScenario, string>;

export function seedState(): OrbitState {
  return {
    version: 1, semester: { id: '2026-ganjil', name: 'Ganjil 2026/2027', startDate: '2026-09-21', weeks: 16, status: 'PUBLISHED', seed: 2609 },
    kaprodiId: 'kaprodi', tickets: [], notices: [], history: [], audit: [],
    rooms: [
      { id: 'GK1-101', name: 'GK1-101', capacity: 36, kind: 'TEORI', ownership: 'PRODI' },
      { id: 'GK1-102', name: 'GK1-102', capacity: 30, kind: 'TEORI', ownership: 'PRODI' },
      { id: 'GKU-203', name: 'GKU-203', capacity: 48, kind: 'TEORI', ownership: 'GKU' },
      { id: 'LAB-01', name: 'Lab Komputasi', capacity: 24, kind: 'LAB', ownership: 'PRODI' },
    ],
    blackouts: [
      ...[1, 2, 3, 4].map((weekday) => ({ weekday, start: 720, end: 780, label: 'Jeda ibadah dan istirahat (12.00–13.00 WIB).' })),
      { weekday: 5, start: 690, end: 810, label: 'Jeda Jumat (11.30–13.30 WIB).' },
      { weekday: 2, start: 540, end: 660, roomId: 'GKU-203', label: 'Kuota GKU: ruang dipakai program studi lain.' },
      { weekday: 4, start: 780, end: 930, week: 16, roomId: 'GKU-203', label: 'Kuota GKU minggu 16: ruang dipakai program studi lain.' },
    ],
    unavailability: [{ lecturerId: 'dosen', weekday: 5, start: 960, end: 1080 }],
    sessions: [
      { id: 'if-201-a', courseCode: 'IF201', courseName: 'Struktur Data', className: 'RA', lecturerId: 'dosen', lecturerName: 'Raka Pratama', sks: 2, kind: 'TEORI', base: { weekday: 3, start: 540, roomId: 'GK1-101' } },
      { id: 'if-202-a', courseCode: 'IF202', courseName: 'Basis Data', className: 'RA', lecturerId: 'lecturer-sinta', lecturerName: 'Sinta Larasati', sks: 2, kind: 'TEORI', base: { weekday: 2, start: 480, roomId: 'GK1-101' } },
      { id: 'if-207-b', courseCode: 'IF207', courseName: 'Jaringan Komputer', className: 'RB', lecturerId: 'lecturer-sinta', lecturerName: 'Sinta Larasati', sks: 3, kind: 'TEORI', base: { weekday: 3, start: 540, roomId: 'GK1-102' } },
      { id: 'if-211-a', courseCode: 'IF211', courseName: 'Praktikum Pemrograman', className: 'RA', lecturerId: 'dosen', lecturerName: 'Raka Pratama', sks: 1, kind: 'LAB', base: { weekday: 4, start: 480, roomId: 'LAB-01' } },
      { id: 'if-220-a', courseCode: 'IF220', courseName: 'Interaksi Manusia dan Komputer', className: 'RA', lecturerId: 'dosen', lecturerName: 'Raka Pratama', sks: 2, kind: 'TEORI', base: { weekday: 1, start: 540, roomId: 'GK1-102' } },
    ],
    krs: [
      ...['if-201-a', 'if-202-a', 'if-211-a'].map((sessionId) => ({ studentId: 'mahasiswa', sessionId })),
      ...['if-207-b', 'if-220-a'].map((sessionId) => ({ studentId: 'mahasiswa-control', sessionId })),
      ...['if-201-a', 'if-202-a', 'if-211-a', 'if-220-a'].flatMap((sessionId) =>
        Array.from({ length: 19 }, (_, index) => ({ studentId: `fixture-a-${index + 1}`, sessionId }))),
      ...Array.from({ length: 17 }, (_, index) => ({ studentId: `fixture-b-${index + 1}`, sessionId: 'if-207-b' })),
    ],
  };
}
