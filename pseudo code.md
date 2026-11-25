Berikut adalah rancangan **pseudo-code algoritma constraint solver** untuk ORBIT.

Pendekatan yang digunakan adalah **Constraint Satisfaction Problem (CSP)** dengan kombinasi:

1. **MRV (_Minimum Remaining Values_) & Degree Heuristic** (memilih kelas tersulit lebih dulu).
2. **Forward Checking & Bitwise Collision Detection** (pengecekan bentrok $O(1)$).
3. **Deterministic Backtracking dengan PRNG (_Fixed Random Seed_)**.
4. **Fallback Handling (_Unassigned List_)** jika terjadi kondisi _overconstrained_.

---

### Pseudo-Code Algoritma Solver ORBIT

```typescript
/**
 * ============================================================================
 * ORBIT DETERMINISTIC CONSTRAINT SOLVER (PSEUDO-CODE)
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. KONSTANTA & INVARIAN DISKRIT (ITERA RULES)
// ----------------------------------------------------------------------------
const TICKS_PER_HOUR = 12; // 1 tick = 5 menit
const TICKS_PER_DAY = 132; // 07.00 - 18.00 (11 jam * 12 tick)
const TOTAL_WEEK_TICKS = 660; // 5 hari * 132 tick
const BUFFER_TICKS = 3; // 15 menit = 3 tick
const THEORY_SKS_TICKS = 10; // 1 SKS Teori = 50 menit = 10 tick
const LAB_SKS_TICKS = 34; // 1 SKS Praktikum = 170 menit = 34 tick

// ----------------------------------------------------------------------------
// 2. DETERMINISTIC PRNG (Mulberry32) - FIXED SEED
// ----------------------------------------------------------------------------
class DeterministicPRNG {
  private state: number;
  constructor(seed: number) {
    this.state = seed;
  }
  // Menghasilkan bilangan acak float [0, 1) yang 100% konsisten/reproducible
  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Shuffle array secara deterministik (Fisher-Yates)
  shuffle<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

// ----------------------------------------------------------------------------
// 3. FUNGSI PRA-PEMROSESAN: PEMECAHAN SKS (> 3 SKS)
// ----------------------------------------------------------------------------
function splitCourseSessions(courses: Course[]): Session[] {
  const sessions: Session[] = [];

  for (const c of courses) {
    if (c.isLab) {
      // Praktikum tidak dipecah (misal: 1 SKS Lab = 170 menit)
      sessions.push(createSession(c, c.sks * LAB_SKS_TICKS, null));
    } else if (c.sks <= 3) {
      sessions.push(createSession(c, c.sks * THEORY_SKS_TICKS, null));
    } else if (c.sks === 4) {
      // Aturan ITERA: 4 SKS -> 2 + 2 pada dua hari berbeda
      const s1 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2); // Tandai agar dilarang dijadwalkan di hari yang sama
      sessions.push(s1, s2);
    } else if (c.sks === 5) {
      // Aturan ITERA: 5 SKS -> 3 + 2 pada dua hari berbeda
      const s1 = createSession(c, 3 * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, 2 * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
    } else {
      // Ganjil N >= 5 -> ganjil terbesar + genap
      const oddPart = Math.floor(c.sks / 2) + 1;
      const evenPart = c.sks - oddPart;
      const s1 = createSession(c, oddPart * THEORY_SKS_TICKS, "SIB_A");
      const s2 = createSession(c, evenPart * THEORY_SKS_TICKS, "SIB_B");
      linkSiblings(s1, s2);
      sessions.push(s1, s2);
    }
  }
  return sessions;
}

// ----------------------------------------------------------------------------
// 4. PEMBENTUKAN GRAF KONFLIK (STATIC CONFLICT GRAPH)
// ----------------------------------------------------------------------------
function buildConflictGraph(sessions: Session[], krsData: KRS[]): ConflictGraph {
  const graph = new Map<SessionId, Set<SessionId>>();

  // Hubungkan simpul Sesi A dan B jika:
  // 1. Memiliki dosen yang sama
  // 2. Berbagi minimal 1 mahasiswa (NIM) yang sama via data KRS
  // 3. Merupakan saudara pecahan mata kuliah (Sibling SKS)
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const sA = sessions[i];
      const sB = sessions[j];

      const shareLecturer = sA.lecturerId === sB.lecturerId;
      const shareStudent = hasStudentOverlap(sA.id, sB.id, krsData);
      const isSibling = sA.siblingId === sB.id;

      if (shareLecturer || shareStudent || isSibling) {
        graph.get(sA.id).add(sB.id);
        graph.get(sB.id).add(sA.id);
      }
    }
  }
  return graph;
}

// ----------------------------------------------------------------------------
// 5. HELPER BITMASK: GENERASI MASKER WAKTU
// ----------------------------------------------------------------------------
function createTimeMask(dayIndex: number, startTick: number, durationTicks: number): WeekBitmask {
  const absoluteStart = dayIndex * TICKS_PER_DAY + startTick;
  let mask = 0n;
  for (let i = 0; i < durationTicks; i++) {
    mask |= 1n << BigInt(absoluteStart + i);
  }
  return mask;
}

// Masker Ruangan mencakup Buffer Time 15 Menit di belakangnya
function createRoomReservationMask(
  dayIndex: number,
  startTick: number,
  durationTicks: number,
): WeekBitmask {
  return createTimeMask(dayIndex, startTick, durationTicks + BUFFER_TICKS);
}

// ----------------------------------------------------------------------------
// 6. MAIN SOLVER ENTRY POINT
// ----------------------------------------------------------------------------
function runOrbitSolver(
  courses: Course[],
  rooms: Room[],
  krs: KRS[],
  blackoutMask: WeekBitmask,
  fixedRandomSeed: number,
  maxBacktracks: number = 50000,
): SolverResult {
  const prng = new DeterministicPRNG(fixedRandomSeed);
  const sessions = splitCourseSessions(courses);
  const conflictGraph = buildConflictGraph(sessions, krs);

  // Inisialisasi State Tracking
  const state = {
    roomOccupancy: new Map<RoomId, WeekBitmask>(), // Masker Ruang (+ Buffer)
    lecturerOccupancy: new Map<LecturerId, WeekBitmask>(), // Masker Dosen
    studentOccupancy: new Map<NIM, WeekBitmask>(), // Masker Mahasiswa
    assignments: new Map<SessionId, Assignment>(),
    unassignedSessions: [] as Session[],
    backtrackCount: 0,
  };

  // Inisialisasi bitmask 0n
  rooms.forEach((r) => state.roomOccupancy.set(r.id, 0n));

  // Susun kandidat Domain Slot untuk tiap sesi (hari, jam, ruang)
  const domains = generateInitialDomains(sessions, rooms, blackoutMask, prng);

  // Jalankan Recursive Search
  const success = solveBacktracking(
    sessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    prng,
    maxBacktracks,
  );

  return {
    isOptimal: success && state.unassignedSessions.length === 0,
    assigned: Array.from(state.assignments.values()),
    unassigned: state.unassignedSessions, // Kelas yang gagal dialokasikan (FR-SCHED-04)
  };
}

// ----------------------------------------------------------------------------
// 7. ALGORITMA CORE: BACKTRACKING DENGAN MRV & FORWARD CHECKING
// ----------------------------------------------------------------------------
function solveBacktracking(
  unassigned: Session[],
  domains: Map<SessionId, CandidatePlacement[]>,
  state: SolverState,
  conflictGraph: ConflictGraph,
  blackoutMask: WeekBitmask,
  prng: DeterministicPRNG,
  maxBacktracks: number,
): boolean {
  // Basis: Seluruh kelas berhasil dijadwalkan
  if (unassigned.length === 0) return true;

  // Cek apakah mencapai batas toleransi komputasi (Overconstrained guard)
  if (state.backtrackCount >= maxBacktracks) {
    // Alihkan sisa kelas ke antrean UNASSIGNED (Partial Allocation)
    state.unassignedSessions.push(...unassigned);
    return false;
  }

  // HEURISTIK 1: MRV (Minimum Remaining Values)
  // Pilih sesi yang domain slot validnya paling sedikit (paling sulit ditempatkan)
  unassigned.sort((a, b) => {
    const domA = domains.get(a.id).length;
    const domB = domains.get(b.id).length;
    if (domA !== domB) return domA - domB;
    // Tie-breaker: Degree Heuristic (memiliki tetangga konflik terbanyak)
    return conflictGraph.get(b.id).size - conflictGraph.get(a.id).size;
  });

  const currentSession = unassigned[0];
  const remainingSessions = unassigned.slice(1);
  const candidateSlots = domains.get(currentSession.id);

  // GUARD: Domain kosong sejak awal -> langsung UNASSIGNED (tanpa backtrack)
  if (candidateSlots.length === 0) {
    state.unassignedSessions.push(currentSession);
    return solveBacktracking(
      remainingSessions,
      domains,
      state,
      conflictGraph,
      blackoutMask,
      prng,
      maxBacktracks,
    );
  }

  // Iterasi semua kandidat slot (sudah dishuffle secara deterministik)
  for (const slot of candidateSlots) {
    // VALIDASI HARD CONSTRAINTS (Bitwise O(1))
    if (!isValidPlacement(currentSession, slot, state, conflictGraph, blackoutMask)) {
      continue;
    }

    // 1. APLIKASIKAN ASSIGNMENT (FORWARD)
    applyAssignment(currentSession, slot, state);

    // 2. FORWARD CHECKING: Filter domain sesi tetangga yang terhubung graf konflik
    const prunedDomains = pruneNeighborDomains(currentSession, slot, remainingSessions, domains);

    // Jika pemangkasan tidak menghasilkan "Domain Empty" pada tetangga
    if (prunedDomains !== null) {
      const result = solveBacktracking(
        remainingSessions,
        prunedDomains,
        state,
        conflictGraph,
        blackoutMask,
        prng,
        maxBacktracks,
      );
      if (result) return true;
    }

    // 3. BACKTRACK (REVERT STATE)
    state.backtrackCount++;
    rollbackAssignment(currentSession, slot, state);
  }

  // Jika semua kemungkinan slot gagal dan solver macet pada level ini:
  // Masukkan sesi ini ke UNASSIGNED dan lanjutkan sisa sesi lainnya
  state.unassignedSessions.push(currentSession);
  return solveBacktracking(
    remainingSessions,
    domains,
    state,
    conflictGraph,
    blackoutMask,
    prng,
    maxBacktracks,
  );
}

// ----------------------------------------------------------------------------
// 8. FUNGSI VALIDASI BENTROK CEPAT (HARD CONSTRAINTS CHECK)
// ----------------------------------------------------------------------------
function isValidPlacement(
  session: Session,
  placement: CandidatePlacement,
  state: SolverState,
  conflictGraph: ConflictGraph,
  blackoutMask: WeekBitmask,
): boolean {
  const { day, startTick, room, durationTicks } = placement;

  const sessionMask = createTimeMask(day, startTick, durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(day, startTick, durationTicks);

  // Rule 1: Jendela Blackout Mutlak
  if ((sessionMask & blackoutMask) !== 0n) return false;

  // Rule 2: Pemecahan SKS (Sibling tidak boleh di hari yang sama)
  if (session.siblingId && state.assignments.has(session.siblingId)) {
    const siblingPlacement = state.assignments.get(session.siblingId);
    if (siblingPlacement.day === day) return false;
  }

  // Rule 3: Ruangan Fisik (termasuk jeda buffer 15 menit)
  const currentRoomMask = state.roomOccupancy.get(room.id) || 0n;
  if ((currentRoomMask & roomMaskWithBuffer) !== 0n) return false;

  // Rule 4: Dosen Pengampu Bebas Bentrok
  const lecturerMask = state.lecturerOccupancy.get(session.lecturerId) || 0n;
  if ((lecturerMask & sessionMask) !== 0n) return false;

  // Rule 5: KRS Individual Mahasiswa (0 Toleransi Bentrok)
  for (const nim of session.enrolledNIMs) {
    const studentMask = state.studentOccupancy.get(nim) || 0n;
    if ((studentMask & sessionMask) !== 0n) return false; // Bentrok jadwal mahasiswa!
  }

  return true;
}

// ----------------------------------------------------------------------------
// 9. STATE MUTATION: APPLY & ROLLBACK
// ----------------------------------------------------------------------------
function applyAssignment(session: Session, p: CandidatePlacement, state: SolverState) {
  const sessionMask = createTimeMask(p.day, p.startTick, p.durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(p.day, p.startTick, p.durationTicks);

  // Pasang ke ruangan
  state.roomOccupancy.set(p.room.id, state.roomOccupancy.get(p.room.id) | roomMaskWithBuffer);

  // Pasang ke dosen
  state.lecturerOccupancy.set(
    session.lecturerId,
    state.lecturerOccupancy.get(session.lecturerId) | sessionMask,
  );

  // Pasang ke setiap mahasiswa terdaftar di KRS
  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, state.studentOccupancy.get(nim) | sessionMask);
  }

  state.assignments.set(session.id, p);
}

function rollbackAssignment(session: Session, p: CandidatePlacement, state: SolverState) {
  const sessionMask = createTimeMask(p.day, p.startTick, p.durationTicks);
  const roomMaskWithBuffer = createRoomReservationMask(p.day, p.startTick, p.durationTicks);

  // Bersihkan bitmask menggunakan bitwise XOR / AND NOT
  state.roomOccupancy.set(p.room.id, state.roomOccupancy.get(p.room.id) & ~roomMaskWithBuffer);
  state.lecturerOccupancy.set(
    session.lecturerId,
    state.lecturerOccupancy.get(session.lecturerId) & ~sessionMask,
  );

  for (const nim of session.enrolledNIMs) {
    state.studentOccupancy.set(nim, state.studentOccupancy.get(nim) & ~sessionMask);
  }

  state.assignments.delete(session.id);
}
```

---

### Penjelasan Mekanisme Utama dalam Pseudo-Code:

1. **Penjaminan Deterministik Mutlak (_Fixed Random Seed_):**
   - Generator acak bawaan `Math.random()` diganti dengan fungsi **`Mulberry32`**.
   - Jika urutan domain perlu di-_shuffle_ saat _tie-breaking_, fungsi pengocokan menggunakan seed statis. Ini memastikan jika Admin BAAK menekan tombol generate dengan seed yang sama, hasil output jadwal akan **100% konsisten bit per bit**.
2. **Buffer Time 15 Menit Otomatis:**
   - Diimplementasikan melalui `createRoomReservationMask(...)` yang menambahkan `BUFFER_TICKS` (3 tick = 15 menit) secara langsung ke bitmask ruangan. Dosen dan mahasiswa tidak terbebani buffer tersebut, tetapi ruangan terkunci aman dari jadwal berikutnya.
3. **Pemberlakuan Invarian SKS Diskrit:**
   - Modul `splitCourseSessions()` otomatis membelah mata kuliah 4 SKS menjadi dua sesi $2+2$ dan 5 SKS menjadi $3+2$.
   - Melalui properti `siblingId`, validator menolak penempatan jika dua sesi dari matakuliah yang sama berada pada indeks `day` yang identik.
4. **Proteksi _Deadlock_ & _Overconstrained_:**
   - Batas `maxBacktracks` dipasang untuk mencegah _infinite backtracking loop_ saat ruangan kampus tidak mencukupi seluruh mata kuliah.
   - Kelas yang gagal dijadwalkan langsung dialihkan ke `unassignedSessions` (masuk ke antrean _unassigned classes_ pada dashboard operator, sesuai _FR-SCHED-04_).
