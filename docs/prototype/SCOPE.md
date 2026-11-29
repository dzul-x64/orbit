# ORBIT prototype scope

Authority: D-082 (`ORBIT_Final_Specification/DECISIONS.md:139–142`): PRD owns business rules, TDD technical contracts, FDD presentation, `sources/tech stack.md:139–179` frontend technology. Accepted decisions override only within their scope. D-081 allows reversible implementation details, not new policy. No approved specification was changed.

`FDD AC` below means FDD-28's two-digit scenarios. `Ledger AC` refers to the distinct three-digit decision anchors. `IN_SCOPE` identifies a target for this phase, not a pass. Evidence and gaps are in [STATUS.md](STATUS.md).

| Routes / flow | Authority and phase evidence boundary | Scope |
|---|---|---|
| `/`, `/tentang-sistem`, `/ekosistem`, `/cara-kerja`, `/demo` | FDD-01–17, 20, §14; D-003–026, D-067–068; Ledger AC-003–026, AC-067–068; V01–02. Four destinations, orbital transition and accessible fallback. | IN_SCOPE |
| `/workspace/baak/{beranda,data-akademik,penjadwalan,pengajuan}` | FDD-24–25; D-062, D-071; Ledger AC-062, AC-071; V03, V06. Seeded rooms/semester, current effective schedule and request context. No first publication action. | IN_SCOPE |
| `/workspace/kaprodi/{beranda,review,publikasi}` | FDD-19, 23, 25; D-043, D-047, D-063, D-071; Ledger AC-043, AC-047, AC-063, AC-071; FDD AC-11–12; V03, V07. Ticket review/revalidation and decision; publication view shows existing effective schedule, not a second approval. | IN_SCOPE |
| `/workspace/dosen/{beranda,jadwal,permintaan}` | FDD-18–19, 22, 25; D-064, D-073–074; Ledger AC-041–043, AC-064, AC-073–074; FDD AC-02, 04, 08, 10, 15, 21; V03–05, V08. Guided slot check, before/after, submit, pending lock, rejection/stale/failure. Swap deferred; never bypass consent. | IN_SCOPE |
| `/workspace/mahasiswa/{beranda,jadwal}` | FDD-18, 21, 25; D-049–050, D-065; Ledger AC-049–050, AC-065, AC-071; FDD AC-16, 22 (fixture subset); V03–04, V09. Latest KRS-scoped schedule, notices/history plus unaffected control account. No attendance inference. | IN_SCOPE |
| Shared shell, demo account chooser, accessible input and recoverability | FDD-03–05, 09–11, 25–26; D-028–035, D-051–056, D-066, D-069; Ledger AC-028–035, AC-051–056, AC-066, AC-069; FDD AC-01 (UI boundary only), 15, 21; V03, V05, V10–11. No claim of API auth, persistence across devices, or real concurrency. | IN_SCOPE |
| Prototype evidence and handoff | D-076–082, D-100; Ledger AC-076–082, AC-100; V12–13, V21 (report only). Product and artistic gates not self-certified. | IN_SCOPE |
| Production auth/storage, backend race/transaction proof, SSE, KRS sync, solver, master import/edit/first publication, export, swap consent | FDD-19, 22–25; FDD AC-01, 03, 05–07, 09, 14, 17–19, 23; Ledger production anchors incl. AC-083–095; V14–20. Existing scaffolding is not served by this prototype. No gate waived. | OUT_OF_SCOPE_THIS_PHASE |
| Institutional recovery, unresolved sign-off/gates, parity claim | F-02, F-01, F-10, F-12 (`OPEN_ITEMS.md:7–18`); D-082, D-089; FDD AC-20; V13, V17, V21. Recovery disabled. No blanket candidate approval or Figma parity. | BLOCKED_AUTHORITY |

Simulated only: fixed WIB clock, all people and records, local browser persistence, role visibility, lock and mutation outcomes, notices and changes. Browser navigation, keyboard controls, visual modes, rendering and automated interactions are real. Remaining production work: reviewed API integration, real authorization/data feeds, validated transactions and scoped notifications, human accessibility and artistic review.
