Berikut adalah dokumen rancangan implementasi **SDLC Hybrid: Scrum / Extreme Programming (XP)** yang dirancang khusus untuk pengembangan perangkat lunak **ORBIT (_Operational Rescheduling & Batch Instruction Timetabling_)**.

Dokumen ini menggabungkan **Scrum pada level tata kelola proyek (_project governance_)** dan **Extreme Programming (XP) pada level rekayasa kode (_technical excellence_)**.

---

# Kerangka Kerja SDLC Hybrid (Scrum / XP)

### Sistem ORBIT: _Operational Rescheduling & Batch Instruction Timetabling_

---

## 1. Filosofi & Rasionalisasi Model Hybrid

Sistem ORBIT memiliki dua sisi tantangan yang berbeda:

1. **Sisi Fungsional & Multi-Aktor (Cocok untuk Scrum):** Terdapat alur birokrasi persetujuan bertingkat (_workflow approval_ Kaprodi, _mutual consent_ dosen, batas SLA H-1) yang membutuhkan adaptasi terhadap _feedback_ pengguna secara berkala melalui demonstrasi fungsional bertahap.
2. **Sisi Algoritmik & _Zero-Tolerance_ (Wajib memakai XP):** Mesin _solver_ deterministik, manipulasi memori bitmask 660-bit, dan aturan akademik diskrit (_invariants_) menuntut **0% cacat logika**. Ketiadaan disiplin kode ketat akan memicu _regression bug_ yang fatal bagi jadwal perkuliahan.

```
+-------------------------------------------------------------------------+
|                         SCRUM (TATA KELOLA PROYEK)                      |
|   Product Backlog  -->  Sprint Planning  -->  Sprint (1-2 Minggu)       |
|                                                     |                   |
|   +-------------------------------------------------+---------------+   |
|   |                 EXTREME PROGRAMMING (EKSEKUSI TEKNIS)           |   |
|   |  - Test-Driven Development (TDD)    - Collective Code Ownership |   |
|   |  - Pair Programming (Solver Core)   - Continuous Integration    |   |
|   |  - Coding Standards (TypeBox/TS)    - Merciless Refactoring     |   |
|   +-------------------------------------------------+---------------+   |
|                                                     |                   |
|   Sprint Review (Demo ke Stakeholder)  <--  Inkrement Siap Rilis (DoD)  |
|   Sprint Retrospective (Perbaikan Proses)                               |
+-------------------------------------------------------------------------+
```

---

## 2. Struktur Tim & Pembagian Peran

Berdasarkan tim pengembang (6 anggota):

| Peran Formal Scrum                                  | Praktik XP                     | Tanggung Jawab dalam Kasus ORBIT                                                                                                                          |
| :-------------------------------------------------- | :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product Owner (PO)** _(Proxy: Ketua Tim / Dosen)_ | _Customer Representative_      | Memprioritaskan _Product Backlog Items_ (PBI), mengklarifikasi aturan invarian ITERA (SKS diskrit, jendela _blackout_), dan memvalidasi penerimaan fitur. |
| **Scrum Master (SM)**                               | _Process Coach_                | Menjaga ritme _time-box_ Sprint, memfasilitasi upacara Scrum, dan menghilangkan hambatan kerja (_impediments_) tim.                                       |
| **Core Engine Pair (2 Dev)**                        | _Pair Programming_             | Berpasangan menyusun arsitektur algoritma _solver_ (bitmask, Mulberry32 PRNG seed, _backtracking tree_, graf konflik, dan _memory heap audit_).           |
| **Backend & Integration Pair (2 Dev)**              | _TDD & Continuous Integration_ | Membangun endpoint ElysiaJS, transaksi atomik Drizzle ORM, parser Excel SheetJS, SSE _real-time_, dan _background worker_ timeout H-1.                    |
| **Frontend & UX Specialist (2 Dev)**                | _Simple Design & Usability_    | Mengembangkan kalender matriks interaktif responsif (_time-grid_), kontrol _drag-and-drop_ bersensor bentrok visual, dan portal verifikasi Kaprodi.       |

---

## 3. Integrasi Upacara Scrum dengan Praktik XP

Setiap upacara standar Scrum disuntikkan disiplin teknis XP:

### A. Sprint Planning (Perencanaan)

- **Aktivitas Scrum:** Memilih _User Story_ dari _Product Backlog_ ke _Sprint Backlog_ dan mengestimasi _story points_.
- **Aktivitas XP:**
  - Memecah _User Story_ menjadi daftar tes unit spesifik (**Test List Formulation**).
  - Menentukan apakah suatu fitur membutuhkan _Spike Solution_ (riset cepat berbasis kode eksploratif), terutama untuk algoritma pengoptimalan bitmask atau integrasi SSE.

### B. Daily Standup (Sinkronisasi Harian - Maksimal 15 Menit)

- Selain menjawab 3 pertanyaan klasik Scrum (apa yang selesai kemarin, apa yang dikerjakan hari ini, apa kendalanya), tim menyinkronkan:
  - **Pairing Roster:** Menentukan siapa yang akan berpasangan (_pairing_) hari ini untuk modul berisiko tinggi.
  - **Build & Test Status:** Memastikan status integrasi lokal dan _Continuous Integration_ (CI) tetap berstatus **HIJAU** (_passing_).

### C. Sprint Review & Demo

- Memperagakan fungsi perangkat lunak yang telah memenuhi **Definition of Done (DoD)** kepada pemangku kepentingan (asisten lab / Kaprodi).
- Menyertakan laporan otomatis hasil uji beban (_load test_) dan laporan pengujian bentrok 0%.

### D. Sprint Retrospective

- Tim mengevaluasi proses kerja: efektivitas _pairing_, kecepatan eksekusi `bun test`, dan area kode yang teridentifikasi mengalami _code smell_ untuk dijadwalkan _refactoring_.

---

## 4. Disiplin Rekayasa Perangkat Lunak XP

### A. Test-Driven Development (TDD)

Pengembangan fitur selalu mengikuti siklus ketat: **Tulis Tes Gagal (Red) $\rightarrow$ Tulis Kode Minimal Lolos (Green) $\rightarrow$ Optimasi Kode (Refactor)**.

```typescript
// Contoh Siklus TDD untuk Invarian Blackout Window (tests/blackout.test.ts)
import { describe, expect, it } from "bun:test";
import { isTimeSlotAllowed } from "../src/solver/validator";

describe("ITERA Blackout Windows Invariant", () => {
  it("harus menolak sesi pada rentang Dzuhur Senin-Kamis (12.00 - 13.00)", () => {
    // RED: Tes dibuat sebelum fungsi validator selesai diimplementasikan
    const mondayNoonSlot = { day: 1, startMinute: 720, duration: 50 }; // 12:00
    const result = isTimeSlotAllowed(mondayNoonSlot);
    expect(result).toBe(false);
  });

  it("harus menolak sesi pada rentang Sholat Jumat (11.30 - 13.30)", () => {
    const fridayPrayerSlot = { day: 4, startMinute: 690, duration: 50 }; // 11:30
    const result = isTimeSlotAllowed(fridayPrayerSlot);
    expect(result).toBe(false);
  });
});
```

### B. Pair Programming (Aturan Rotasi Dinamis)

- **Kapan Wajib Berpasangan?**
  1. Penulisan fungsi komputasi bitmask 660-bit, _heuristic forward checking_, dan fungsi pemulihan (_backtracking stack_).
  2. Implementasi transaksi basis data atomik _all-or-nothing_ pada pembacaan file spreadsheet kurikulum dan KRS.
- **Format:** _Driver_ mengetik kode dan mengontrol keyboard; _Navigator_ memikirkan _edge cases_, memeriksa kebocoran memori (_memory leak_), dan memastikan keselarasan terhadap batasan matematis SKPL.

### C. Continuous Integration & Pre-Commit Gates

Menggunakan Git Hooks (Husky) pada repository lokal sebelum developer diizinkan melakukan `git push`:

```bash
#!/bin/sh
# .husky/pre-commit
echo "=== [XP Quality Gate: Checking Code Discipline] ==="

# 1. Type Check Ketat (TypeScript Strict Mode)
bun x tsc --noEmit || { echo "❌ TypeScript Error: Type Safety Melanggar Aturan!"; exit 1; }

# 2. Linter & Formatting Check (Biome / ESLint)
bun x biome check . || { echo "❌ Linting Error: Standar Kode Tidak Terpenuhi!"; exit 1; }

# 3. Unit Test Suite Execution
bun test || { echo "❌ Unit Test Gagal: Invarian Ada yang Patah!"; exit 1; }

echo "✅ Seluruh Gerbang Kualitas XP Lolos! Melanjutkan Commit..."
```

### D. Collective Code Ownership

- Tidak ada "kepemilikan kode pribadi" atas modul _solver_ maupun _workflow_.
- Seluruh tim wajib memahami cara kerja bitmask dan tabel relasi Drizzle ORM melalui _code review_ silang pada setiap _Pull Request_ (minimal 1 _approval_ dari anggota non-pembuat kode).

---

## 5. Definition of Done (DoD) Berbasis NFR SKPL

Sebuah _Product Backlog Item_ (PBI) hanya boleh dipindahkan ke status **DONE** jika dan hanya jika:

1. **Functional Invariant Passed:** Lolos 100% tes unit invarian akademik (Buffer 15 menit, Jendela _Blackout_, Pemecahan SKS > 3, toleransi bentrok tepat 0%).
2. **Strict Typing Compliance:** Tidak ada penggunaan tipe `any`, seluruh antarmuka ElysiaJS tervalidasi menggunakan skema TypeBox.
3. **Reproducibility Guarantee:** Eksekusi solver dengan _random seed_ yang sama menghasilkan _hash_ jadwal yang 100% identik.
4. **Performance Budgets (Sesuai NFR SKPL):**
   - Penggunaan heap memori runtime Bun tetap **$\le 512$ MB** (_NFR-05_).
   - Kueri pencarian jadwal mahasiswa selesai dalam **$\le 150$ ms** (_NFR-06_).
5. **Atomic Consistency:** Fitur impor data menjamin _rollback_ total basis data jika ditemukan 1 baris tidak valid (_Strict Atomic All-or-Nothing_).

---

## 6. Sprint Roadmap (5 Iterasi Pengembangan)

Rencana kerja 5 Sprint yang memetakan kebutuhan SKPL dan rencana aksi kompetisi/asistensi:

```
[Sprint 1: Pondasi & Data] -> [Sprint 2: Core Solver Engine] -> [Sprint 3: Engine Dinamis & Swap]
                                                                        |
                               [Sprint 5: Kaprodi & Hardening] <- [Sprint 4: UI Kalender & SSE]
```

### Sprint 1: Fondasi Data & Validasi Spreadsheet Atomik

- **Target PBI:** FR-SCHED-01, FR-SCHED-02.
- **Aktivitas XP:**
  - TDD untuk parser SheetJS (menguji variasi data input rusak, kolom kosong, dan tipe data salah).
  - Konfigurasi skema MariaDB menggunakan Drizzle ORM (dukungan ACID & _Row-level locking_).
  - Penyusunan modul _Strict Atomic Transaction_ (commit/rollback).

### Sprint 2: Core Deterministic Solver Engine (Spike & TDD)

- **Target PBI:** FR-SCHED-03, FR-SCHED-04.
- **Aktivitas XP:**
  - _Pair Programming_ intensif untuk implementasi Time-Tick Bitmask (660-bit `BigInt`).
  - Implementasi generator PRNG Mulberry32 (_Fixed Random Seed_).
  - Implementasi heuristik MRV, _Degree Heuristic_, dan _Backtracking_.
  - Pembuatan pengujian otomatis untuk memverifikasi 0% bentrok dan pengalihan kelas berlebih ke daftar `UNASSIGNED`.

### Sprint 3: Dynamic Reschedule & Direct Swap Engine

- **Target PBI:** FR-SCHED-07, FR-SCHED-08.
- **Aktivitas XP:**
  - TDD pada algoritma pencarian rekomendasi slot kosong ($\le 2.0$ detik).
  - Implementasi protokol _Mutual Consent_ (Dosen A $\leftrightarrow$ Dosen B) menggunakan _State Machine Pattern_.
  - Implementasi _Soft-Locking_ sementara pada slot kalender untuk mencegah _race condition_.

### Sprint 4: Visual Time-Grid Grid & Real-Time SSE

- **Target PBI:** FR-SCHED-06, NFR-03, NFR-04.
- **Aktivitas XP:**
  - Pembuatan kalender interaktif responsif berbasis CSS Grid.
  - _Pairing_ untuk integrasi antarmuka _drag-and-drop_ dengan sensor visual bentrok instan (mengonsumsi bitmask dari backend).
  - Implementasi jalur Server-Sent Events (SSE) via ElysiaJS untuk notifikasi pembaruan jadwal.

### Sprint 5: Kaprodi Portal, SLA Worker, & Hardening NFR

- **Target PBI:** FR-SCHED-05, FR-SCHED-09, NFR-01 s.d. NFR-10.
- **Aktivitas XP:**
  - Pembuatan _background cron worker_ untuk SLA Timeout H-1 (`AUTO_EXPIRED` pada pukul 00.00 H-0).
  - Implementasi alur _Administrative Emergency Override_ untuk BAAK.
  - Uji beban akhir (_benchmarking_ memori $\le 512$ MB dan eksekusi solver $\le 60$ detik untuk 300 kelas).
  - Pembersihan kode (_merciless refactoring_) sebelum demonstrasi resmi.

---

## 7. Keunggulan Penerapan untuk Penilaian Akademik & Lomba

1. **Jaminan Stabilitas Sistem:** Dengan TDD dan CI, setiap fitur baru yang dibuat di Sprint 3 dan 4 dijamin tidak akan merusak kestabilan mesin _solver_ yang dibuat di Sprint 2 (_no regression_).
2. **Akuntabilitas & Kerunutan (_Traceability_):** Setiap baris pengujian otomatis menjadi artefak validasi langsung terhadap dokumen SKPL (Matriks Kerunutan bab 3.6).
3. **Efisiensi Beban Tim:** Kerja berpasangan (_Pair Programming_) pada modul kritis mencegah kemacetan (_deadlock_) pengetahuan jika ada anggota tim yang berhalangan hadir.
