# ORBIT prototype checkpoint

- ORBIT source baseline: `ea5039977c2a3a618289f7a13d8ef1971556a88d`. Verification artifacts below come from the standalone prototype snapshot. The GitHub branch carries the same frontend sources with a reconciled monorepo lockfile. No merge, deployment, or competition submission.
- ASEP checkout: `feat/model-independent-leader-optimization`, `24556f161fa16a8e2593980c6ae13273e24c0b9c`, clean at bootstrap; installed CLI `4.0.0-alpha`, OpenCode `2.4.1`, configured default `leader`. Native Executor/Explorer/Judge paths; skill invocation denied by runtime. No inference or model overrides; provider token totals unavailable.
- Source roles and ranges: [SCOPE.md](SCOPE.md); `AGENTIC_HANDOFF.md:3–20`, `README.md:3–5`, `INVARIANTS.md:30–33`, `OPEN_ITEMS.md:7–18`, `ACCEPTANCE_LEDGER.md:175–185`, `VERIFICATION_PROTOCOL.md:5–93,125–188`, `PRD.md:229–252,292–326,387–403`, `TDD.md:350–362` (all under `ORBIT_Final_Specification/`).
- Source SHA-256: directive `75a06878d9543b832894ede41ad7a306dd4000e9eb8d292005282c076b6557c7`; ZIP `3bea981f33213e945b135daa1b0d48d6986ac820d6449d6711ff43256aaa43ca`; FDD `c5c8be2c9e04a490237ba6a215ff12e4fd9e3221631dac9b24e3f6159b4ddb73`; PRD `9be836360550ec011dae7e664531613d96d8f5fe47ca999b7e652fa28d509f82`; TDD `bc3abb3de554193cd4469c1249b9733813e38a270e3d589b34b599d15ec37be6`; ledger `429f841d5b40e412c7d5c25eccb2ef407f5fa876455c7d13d9b05c7fd2cecec9`; verification protocol `6421ddcb0702188853efb625c0ee429547985bbabfbb0675dfe353e9d761a2a5`.
- Handbook found in Downloads; printed pp. 6, 8–12 reviewed. SHA-256 `e5e9590ec2ec85223f4142e2f37b37131918b31bb5955d6ddbeeee41b35593c9`. Team must confirm originality and superseding notices; no competition eligibility claim.

## Evidence

Test host: Void Linux x86_64, Node 26.13.1, Bun 1.4.5, Playwright 1.65.1 Chromium 159.0.8154.6. Browser uses `id-ID`, Asia/Jakarta, seed `2026-10-19T08:00:00+07:00`; candidate viewport profiles 360×800, 768×1024, 1440×900. No device certification.

| Evidence | Phase result | Artifact under `artifacts/prototype/` |
|---|---|---|
| Frozen lockfile install, production build, strict compiler, focused Biome lint, 28 unit tests | `PASS_PROTOTYPE`; each command exit 0 | `integration.log` (install only), `final-build.log`, `final-checks.log` |
| V01–02 public routes at all three viewports, reduced/static modes, keyboard lock/focus and interruption | `PASS_PROTOTYPE` for tested paths | `verified-e2e.log`, `verified-results/` |
| V03–11 workspace, calendar and simulated workflow | `PASS_PROTOTYPE` for tested paths. All 12 primary routes, approval/rejection, unchanged pending schedule, scoped student update, stale draft retention and uncertain result recovery after panel close and reload with no duplicate ticket. | `verified-e2e.log` (20 passed, exit 0), `playwright-report/index.html`, `verified-results/`, `verified-evidence.sha256`, `contact-sheet.png` |
| V10–11 assistive technology and performance | `UNVERIFIED`: manual screen reader, full 3D, load and low-resource qualification, visual/cross-browser certification. Browser tests covered simplified SVG perspective, 2D/static fallback and selected keyboard/touch paths; Firefox and WebKit not run. | No broader claim |
| V12–13 and V21 | `UNVERIFIED` for full acceptance. Judge returned `PASS` on recheck of the original build/type and receipt-recovery blockers only. Human review pending. | `final-build.log:1–22`, `final-checks.log`, `verified-e2e.log:10,26–27`, `apps/web/tests/e2e/workflow.spec.ts:219–234` |
| V14–20 | `OUT_OF_SCOPE_THIS_PHASE` as integration checks; fixture tests never replace backend evidence. | [Scope](SCOPE.md) |

Candidate screenshots/keyframes are not approved baselines. Runtime state is synthetic; no production security or transaction certification. No ASEP acceptance requested. Inherited full-product verdicts unchanged.

Token sample (sRGB relative luminance): paper/background 15.72:1; muted/surface 6.73:1; gold/surface 6.23:1; brand red/surface 3.15:1 (not normal-size text); `--line`/surface 2.95:1. Do not count that border alone as a compliant control cue. Dynamic/background contrast still needs an element-level audit.

Standalone build snapshot SHA-256: JS `62d9e9a2eca7ebcc269f83be24f6f055111a1e5c0131db1047944c8d95a2fabc`; CSS `7c8320c35144bbd883ea5c239edb6a087376445cae43ddc5f9829b4b00ecf3d9`; standalone lockfile `e7c98365898deed6442e8e8a75c5c1e5ec66eb7cba4d220aab9907cb3273737a`. Raw reports, traces, and original specification bundle stay local; regenerate browser evidence using the reproduction commands.
