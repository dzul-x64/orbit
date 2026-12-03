# ORBIT Frontend Audit Ledger

- **Base Commit SHA:** `d4097d7b41159319748fbe47451a24c229b0e558` (uncommitted working tree atop base)
- **Target Specification:** `ORBIT_Frontend_Prototype_Audit_Gemini_4_Hydrogen.md` (63 findings across Waves 0, A, B1, B2, C, D, E)
- **Tooling Stack:** Bun `1.4.5`, Solid `2.0.4`, Panda CSS (`@pandacss/dev 0.54.0`), Vite `8.4.0`, Playwright Chromium `1255` (`id-ID`, `Asia/Jakarta`)
- **Disposition Taxonomy:** `FIXED` | `REPRODUCED_OPEN` | `NOT_REPRODUCED` | `DEFERRED` | `OUT_OF_SCOPE` | `BLOCKED` | `NO_BENEFIT`

## Summary Counts

| Category | Total | `FIXED` | `NO_BENEFIT` | `DEFERRED` | `REPRODUCED_OPEN` |
|---|---:|---:|---:|---:|---:|
| `PUB-01..15` | 15 | 14 | 0 | 1 | 0 |
| `AUD-01..03` | 3 | 3 | 0 | 0 | 0 |
| `WS-01..12` | 12 | 12 | 0 | 0 | 0 |
| `UX-01..03` | 3 | 3 | 0 | 0 | 0 |
| `OPT-01..15` | 15 | 12 | 2 | 1 | 0 |
| `STY-01..10` | 10 | 10 | 0 | 0 | 0 |
| `QA-01..05` | 5 | 4 | 0 | 1 | 0 |
| **Total** | **63** | **58** | **2** | **3** | **0** |

> Historical pre-`f7d841f` E2E selector tests (`public.spec.ts`, `audit-travel.spec.ts`, `choreography-reaudit-iv.spec.ts`, `public-reaudit.spec.ts`, `public-veil.spec.ts`, `public-ekosistem-sync.spec.ts`, `r05-partial-spatial.spec.ts:71`) were executed (`22` failed on pre-`f7d841f` DOM selectors/buttons or `vite --mode evidence` globals; see `QA-01` & `QA-04`) without altering/weakening specs. Active-contract suites (`smoke.spec.ts`, `pub-unblock.spec.ts`, `public-renderer-tier.spec.ts`, `public-role-keyboard.spec.ts`, `orbit-mode.spec.ts`, `wave-c-regressions.spec.ts`, `workspace.spec.ts`, `workspace-context.spec.ts`, `workflow.spec.ts`) are verified green after the final edit.

---

## Complete 63-Finding Disposition Matrix

### 1. Public Experience (`PUB-01`–`PUB-15`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary, Evidence & Residual Risk |
|---|---|---|---|---|---|---|
| `PUB-01` | `P0` | `FIXED` | `apps/web/src/public/nav-state.ts`, `apps/web/src/public/anchor-layout.ts`, `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/unit/anchor-layout.test.ts`, `apps/web/tests/e2e/pub-unblock.spec.ts`, `apps/web/tests/e2e/r05-partial-spatial.spec.ts` | `PASS` | Per-ID subset visibility: placed anchors render spatially; unplaced/zero/off/static targets render uniquely in compact fallback links without collapsing navigation. |
| `PUB-02` | `P1` | `FIXED` | `apps/web/src/public/nav-state.ts`, `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/e2e/pub-unblock.spec.ts`, `apps/web/tests/e2e/smoke.spec.ts` | `PASS` | `derivePublicNavState` enforces mutually exclusive reachable link per destination (spatial XOR compact), eliminating duplicate/dead tab stops on `off`/zero-WebGL. |
| `PUB-03` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`satellitesNav`, `placeLabels`) | `apps/web/tests/e2e/r05-partial-spatial.spec.ts:102`, `apps/web/tests/e2e/public-role-keyboard.spec.ts` | `PASS` | Captures active focus target (`preSpatialHref`/`preCompactHref`) before applying `inert`/`visibility` and performs atomic bidirectional focus handoff across spatial ↔ compact transitions. |
| `PUB-04` | `P1` | `FIXED` | `apps/web/src/public/nav-state.ts`, `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/e2e/pub-unblock.spec.ts` | `PASS` | Unplaced/compact destinations stay exposed and keyboard/pointer operable on `/` under crowded/mobile/off modes. |
| `PUB-05` | `P1` | `FIXED` | `apps/web/src/public/nav-state.ts`, `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/e2e/public-renderer-tier.spec.ts` | `PASS` | Separates requested vs effective renderer tier in `rendererStatusSummary` and adds explicit retry WebGL action (`Coba 3D lagi`) on context loss / fallback. |
| `PUB-06` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`journeyToken`, `syncRaf`, `cancelSyncPending`) | `apps/web/tests/unit/public-sync.test.ts`, `apps/web/tests/e2e/public-ekosistem-sync.spec.ts:1-60` | `PASS` | Monotone `journeyToken` consumes `syncPending` once inside `/ekosistem` when visible & motion active; cancels handles on route exit, reduced/off/static change, >24px resize, or unmount. |
| `PUB-07` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`activate`), `apps/web/src/public/journey.ts` | `apps/web/tests/unit/audit-journey.test.ts`, `apps/web/tests/e2e/orbit-mode.spec.ts` | `PASS` | Removed hardcoded return-to-root `750`ms duration override; all journeys use canonical `durationFor(to, intent, motion())`. |
| `PUB-08` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`staticEngaged`, `orbitPhase`, `useFallback`) | `apps/web/tests/unit/scene-state.test.ts`, `apps/web/tests/e2e/orbit-mode.spec.ts` | `PASS` | Scoped `staticEngaged` to component instance (removed module global), separated accumulated `orbitPhase` from travel/hidden intervals, synced static freeze in `useFallback`, and reported honest `frame.motion`. |
| `PUB-09` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`drag`, `suppressClickPointerId`, `onLostPointerCapture`) | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Consolidated pointer state with capture-loss cleanup and `suppressClickPointerId` guard, preventing phantom clicks after drag steering or interrupted pointers. |
| `PUB-10` | `P1` | `FIXED` | `apps/web/src/public/PublicContent.tsx`, `apps/web/src/styles/public.styles.ts` | `apps/web/tests/unit/choreography.test.ts`, `apps/web/tests/e2e/smoke.spec.ts` | `PASS` | Replaced clickable `<li tabindex={0}>` on `/cara-kerja` with semantic `<button type="button" data-stage-card aria-pressed>` inside `<li data-stage>`. |
| `PUB-11` | `P2` | `DEFERRED` | `apps/web/src/public/spatial-art.ts`, `apps/web/src/public/spatial.ts` | `apps/web/tests/unit/spatial-flat.test.ts`, `apps/web/tests/evidence/n02-picking-equivalence.mjs` | `NOT_RUN` (artistic sign-off) | Structural & projection parity between 3D and Canvas 2D verified programmatically (`spatial-flat.test.ts`); official Figma/Persona 5 visual baseline unavailable locally (`ARTISTIC_BASELINE_MISSING` per §9.2), deferred for human design review. |
| `PUB-12` | `P2` | `FIXED` | `apps/web/src/public/PublicExperience.tsx`, `apps/web/src/styles/public.styles.ts` | `apps/web/scripts/check-style-contract.ts --enforce` | `PASS` | Removed dead crossfade scaffolding (`wantsXfade`, `snapshotCanvas`, `makeCanvasXfade`, `pubXfadeOverlay`, `pub-xfade` hook). |
| `PUB-13` | `P2` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`zoomTo`, `resetView`, wheel/keyboard listeners) | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Bounded zoom to `[0.65, 1.85]`, normalized `deltaMode` wheel scaling, added `'0'` view reset shortcut, and skipped `preventDefault` outside landing or static/zero delta. |
| `PUB-14` | `P2` | `FIXED` | `apps/web/src/public/PublicExperience.tsx`, `apps/web/src/public/PublicContent.tsx` | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Separated `isUnknown()` vs `isHome()`, added 404 heading/status (`Halaman tidak ditemukan | ORBIT`), and fixed `activate` (`unknownSource`) so return to `/` succeeds cleanly. |
| `PUB-15` | `P2` | `FIXED` | `apps/web/src/workspace/index.tsx` (`document.title`) | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Workspace reactively updates `document.title` to `"<Halaman> · <Peran> | ORBIT"` on route/role mount and navigation. |

---

### 2. Audio (`AUD-01`–`AUD-03`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary, Evidence & Residual Risk |
|---|---|---|---|---|---|---|
| `AUD-01` | `P1` | `FIXED` | `apps/web/src/public/space-audio.ts` (`triggerChime`, `cueTravel`) | `apps/web/tests/unit/wave-c-regressions.test.ts`, `apps/web/tests/unit/public-tier-audio.test.ts` | `PASS` | Removed pre-fader `env.connect(reverbSend)` bypass so wet & dry chimes scale strictly through `targetGain`; `cueTravel` gates `satellite` and `celestial` layers independently. |
| `AUD-02` | `P1` | `FIXED` | `apps/web/src/public/space-audio.ts` (`ensureGraph`, `isAvailable`) | `apps/web/tests/unit/wave-c-regressions.test.ts` | `PASS` | Made `ensureGraph()` transactional (stops/closes context on node failure, caps init retries at `2`, exposes `isAvailable()`), keeping Web Audio isolated from navigation. |
| `AUD-03` | `P2` | `FIXED` | `apps/web/src/public/space-audio.ts` (`sanitizeAudioPrefs`), `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Persisted first-visit audio defaults `enabled: false` (explicit opt-in), excluded modifier/`Tab`/`Escape` keys from auto-unlock, and surfaces audio unavailability note in popover. |

---

### 3. Workspace & State (`WS-01`–`WS-12`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary, Evidence & Residual Risk |
|---|---|---|---|---|---|---|
| `WS-01` | `P1` | `FIXED` | `apps/web/src/demo/index.ts` (`actorId` guard), `apps/web/src/index.tsx` (`storage` sync listener) | `apps/web/tests/unit/wave-c-regressions.test.ts`, `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | `mutate` rejects actor mismatches (`SESSION_CHANGED`); cross-tab `storage` listener invalidates stale tabs and redirects back to `/demo`. |
| `WS-02` | `P1` | `FIXED` | `apps/web/src/demo/index.ts` (`epoch`), `apps/web/src/workspace/index.tsx` | `apps/web/tests/unit/wave-c-regressions.test.ts`, `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | `reset()` increments monotone `epoch`; `sessionStorage` keys (`receipt`, `explore`, `calendar`) include `accountId + epoch`. |
| `WS-03` | `P1` | `FIXED` | `apps/web/src/demo/index.ts` (`defaultStorage`, `load`, `save`, `storageWarning`), `apps/web/src/index.tsx`, `apps/web/src/workspace/index.tsx` | `apps/web/tests/unit/wave-c-regressions.test.ts` | `PASS` | Probes read+write+remove availability; write/read faults surface explicit warning banner and never fake persistence. |
| `WS-04` | `P1` | `FIXED` | `apps/web/src/demo/index.ts` (`isValidEnvelope`) | `apps/web/tests/unit/wave-c-regressions.test.ts` | `PASS` | Validates envelope schema, arrays, `semester`, `sessionRevision`, `epoch`, and `receipts`; malformed data resets cleanly with warning. |
| `WS-05` | `P1` | `FIXED` | `apps/web/src/workspace/index.tsx` (`submitCommand`, `reconcileCommand`, `useMutation` `onCleanup`) | `apps/web/tests/e2e/workflow.spec.ts`, `apps/web/tests/e2e/workspace-context.spec.ts` | `PASS` | Submitted operation execution lives on `Workspace` coordinator; discarded child panels guard callbacks with `onCleanup` (`mounted = false`). |
| `WS-06` | `P1` | `FIXED` | `apps/web/src/workspace/workflows.tsx` (`TicketDetail`, `decisionSnap`) | `apps/web/tests/e2e/workflow.spec.ts` | `PASS` | Captures `ticketSignature` on review dialog open and blocks submission with `"Tinjau ulang"` warning if version/preview shifts before confirmation. |
| `WS-07` | `P2` | `FIXED` | `apps/web/src/workspace/index.tsx`, `apps/web/src/workspace/workflows.tsx` | `apps/web/tests/e2e/workspace-context.spec.ts` | `PASS` | Panels track `(sessionId, week)` and derive live `entry` from `view().schedule`, auto-closing stale course panels and flagging changed request targets. |
| `WS-08` | `P2` | `FIXED` | `apps/web/src/workspace/index.tsx` (persisted `CalendarState`) | `apps/web/tests/e2e/wave-c-regressions.spec.ts`, `apps/web/tests/e2e/workspace.spec.ts:101` | `PASS` | Persists validated `week`, `day`, `mode`, `room`, `lecturer`, and `course` filters in `sessionStorage` keyed by account + semester + epoch. |
| `WS-09` | `P2` | `FIXED` | `apps/web/src/workspace/workflows.tsx` (`ChangeImpactDetails`) | `apps/web/tests/e2e/workflow.spec.ts` | `PASS` | Renders collapsible lazy `<details onToggle>` per-week impact comparison and skipped permanent weeks without breaking strict-mode unique locators. |
| `WS-10` | `P2` | `FIXED` | `apps/web/src/workspace/index.tsx` (`groupedNotices`, `waitingTicketIds`, `unreadCount`) | `apps/web/tests/e2e/workspace.spec.ts`, `apps/web/tests/e2e/workflow.spec.ts` | `PASS` | Merged repeated notification scans into single memoized derivations with deterministic `id.localeCompare` tie-breaking. |
| `WS-11` | `P2` | `FIXED` | `apps/web/src/workspace/calendar.tsx` (`maxOverlap`) | `apps/web/tests/e2e/workspace.spec.ts:80` | `PASS` | Surfaces inline notice bar when >= 2 overlapping classes stack, offering one-click switch to `Agenda` list view. |
| `WS-12` | `P3` | `FIXED` | `apps/web/src/demo/index.ts` (`nextOperationId`) | `apps/web/tests/unit/wave-c-regressions.test.ts` | `PASS` | Safe UUID/counter fallback when `crypto.randomUUID` is missing in non-secure contexts. |

---

### 4. Accessibility & UX (`UX-01`–`UX-03`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary, Evidence & Residual Risk |
|---|---|---|---|---|---|---|
| `UX-01` | `P2` | `FIXED` | `apps/web/src/styles/public.styles.ts` (`pubModeSlider`, `pubModeCheckRow`) | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Volume slider & layer toggle rows expanded to `44px` (`tap`) touch target height while retaining 6px visual slider track. |
| `UX-02` | `P2` | `FIXED` | `apps/web/src/styles/workspace.styles.ts` (`wsTopbar`, `wsBrand`, `wsTools`, `wsConnection`, `wsMain`, `wsHome`) | Responsive 8-profile Chromium matrix (`320×568`..`1440×900`, `landscape`, `200% zoom`, `DPR 1/2/3`) | `PASS` | Eliminated `320×568` workspace horizontal overflow (`359px` -> `320px`); all 8 tested viewport/accessibility profiles show `0px` horizontal overflow and `0` console/page errors. |
| `UX-03` | `P2` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`AudioMorphIcon`), `apps/web/src/styles/public.styles.ts` | `apps/web/tests/unit/choreography.test.ts`, `apps/web/tests/e2e/smoke.spec.ts` | `PASS` | `AudioMorphIcon` reacts to `[props.active, props.instant]`; `_motionOff` and `_reducedMotion` disable decorative triggers, overlay, and stage animations consistently. |

---

### 5. Performance Optimizations (`OPT-01`–`OPT-15`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Measured Baseline -> After Delta & Rationale |
|---|---|---|---|---|---|---|
| `OPT-01` | `P1` | `FIXED` | `apps/web/src/public/sky.ts` (`staticCache`, `keyCloseEnough`) | Playwright 1.2s steering benchmark on built `dist/` | `PASS` | Stopped reallocating offscreen canvas buffer on pan/zoom and capped rebuild cadence at `~20 Hz` (`50ms`) with exact settle: drag `skyClears` dropped from `55/61 (90%)` to `33/75 (44%)`. |
| `OPT-02` | `P1` | `FIXED` | `apps/web/src/public/anchor-layout.ts`, `apps/web/src/public/PublicExperience.tsx` | `apps/web/tests/unit/anchor-layout.test.ts`, 120-frame solver benchmark | `PASS` | Scalar geometry math, reusable `placedStack`, pre-filtered `leaderOk`, and B&B pruning cut `layoutAvgMs` from `25.5106 ms` -> `0.7602 ms` (**33.5× faster**), plus 0.75px/48ms fast path in `placeLabels`. |
| `OPT-03` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`getLayoutGeometry`, `updatePickRing`, diffed DOM writes) | Playwright landing 1.5s idle & 1.2s drag `getBoundingClientRect` counter | `PASS` | Single batched read snapshot before writes + shared `(ox, oy)` + diffed attribute updates cut `getBoundingClientRect` calls in `idle1500` from `208` -> `0` (`-100%`) and `drag1200` from `386` -> `20` (`-94.8%`); idle SwiftShader FPS rose `17` -> `51`. |
| `OPT-04` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`paint` destination throttle) | Playwright `/tentang-sistem` 1.5s render counter + `apps/web/tests/e2e/orbit-mode.spec.ts` | `PASS` | Settled destination cadence capped at `~29 fps` (`>=33ms`) without reducing angular velocity (`tentang1500` `flatClears` `88` -> `44`, `-50%`), preserving live orbit test parity. |
| `OPT-05` | `P1` | `FIXED` | `apps/web/src/index.tsx` (`lazy`/`Loading`), `apps/web/src/public/{planet-canvas.ts,spatial-bake.ts,spatial.ts,spatial-webgl.ts,PublicExperience.tsx}` | `vite build` bundle output + Playwright cold JS payload per route/tier | `PASS` | Split single `897.49 kB` (`252.01 kB` gzip) JS chunk into `index` (`133.95 kB`), `runtime-bridge` (`4.14 kB`), `workspace` (`99.62 kB`), `public` (`314.53 kB`), and async `spatial-webgl` (`363.12 kB`). `2d`/`static` landing transfer drops from `897.5 kB` -> `452.6 kB` (`2d`) / `448.5 kB` (`static`) (`-49.6%` / `-50.0%`). |
| `OPT-06` | `P1` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`configureToken`, `disposed`), `apps/web/src/public/spatial-webgl.ts` | `apps/web/tests/e2e/public-renderer-tier.spec.ts` | `PASS` | Added cancellation token on async WebGL import, immediate 2D safety paint while chunk loads, clean `onCleanup` disposal, and context attribute isolation (`refreshCanvas`). |
| `OPT-07` | `P2` | `NO_BENEFIT` | `apps/web/src/public/spatial.ts:577` | `apps/web/tests/unit/spatial-flat-five.test.ts`, 120-frame flat benchmark | `PASS` | Measured `flatAvgMs = 1.6401 ms/frame` total with existing `!node.visible` culling and `shift === lastShift` skip; worker/OffscreenCanvas complexity unjustified for no measured gain. |
| `OPT-08` | `P2` | `NO_BENEFIT` | `apps/web/src/public/spatial.ts` (`evaluatePose`, `evaluateWorld`) | 120-frame pose benchmark | `PASS` | Measured `evalPoseAvgMs = 0.0561 ms/frame` (`0.3%` of 16.7ms budget); preserving immutable functional oracle prevents retarget buffer aliasing per audit guideline. |
| `OPT-09` | `P2` | `FIXED` | `apps/web/src/public/space-audio.ts` (`ensureTwinkleTimer`, `suspendTimer`, `sync` throttle) | `apps/web/tests/unit/public-tier-audio.test.ts`, `apps/web/tests/unit/wave-c-regressions.test.ts` | `PASS` | Stops celestial `setInterval` when muted/hidden, clears pending suspend timers on dispose, and throttles continuous `sync` gain updates to `~20 Hz` (`48ms`). |
| `OPT-10` | `P1` | `FIXED` | `apps/web/src/domain/schedule.ts` (`ScheduleIndex`, `evaluatePlacement`, `recommendations`) | `apps/web/tests/unit/wave-d-optimizations.test.ts`, 100-session×16-wk×20-room benchmark | `PASS` | Indexed session/room/KRS/history/blackout lookups and early pruning cut dense valid scan `124.94 ms` -> `25.52 ms` (`4.9×`) and worst-case impossible scan `27,153.53 ms` -> `6.20 ms` (**4,380×**), verified 100% identical to oracle. |
| `OPT-11` | `P2` | `FIXED` | `apps/web/src/demo/index.ts` (raw-string envelope cache, `compactReceipts`) | `apps/web/tests/unit/wave-d-optimizations.test.ts` | `PASS` | Avoids redundant `JSON.parse` on unchanged reads and caps resolved receipts at `100` while retaining 100% of `uncertain: true` receipts. |
| `OPT-12` | `P2` | `FIXED` | `apps/web/src/domain/schedule.ts` (`effectiveSchedule`), `apps/web/src/workspace/calendar.tsx` | `apps/web/tests/unit/wave-d-optimizations.test.ts`, 100-session×16-wk benchmark | `PASS` | `Map`-indexed `effectiveSchedule` cut dense projection `13.67 ms` -> `6.10 ms` (`2.24×`); memoized calendar option lists (`lecturerOptions`, `courseOptions`, `selectedEntries`). |
| `OPT-13` | `P2` | `DEFERRED` | `apps/web/src/public/device-tier.ts`, `apps/web/src/public/PublicExperience.tsx` | Playwright SwiftShader benchmark (`51 fps` 2D idle) | `NOT_RUN` (hardware GPU telemetry) | Adaptive 2-window auto-downgrade (`measure()`) and explicit tier preservation verified; low-end physical mobile GPU telemetry deferred outside CI container. |
| `OPT-14` | `P2` | `FIXED` | `apps/web/src/public/PublicExperience.tsx` (`scheduleResize`, `resize`) | `apps/web/tests/e2e/wave-c-regressions.spec.ts` | `PASS` | Coalesces `ResizeObserver` callbacks into RAF and guards backing dimension + DPR diffs so route transitions never realloc/clear unchanged `sky`/`flat` buffers. |
| `OPT-15` | `P3` | `FIXED` | `apps/web/panda.config.ts`, `README.md`, `apps/web/scripts/check-style-contract.ts` | Import graph inventory (`find` + `rg`), `panda cssgen --minify` | `PASS` | Active graph verified (42 files); `src/prototype/**` retained solely for standalone unit tests and excluded from Panda CSS extraction; `README.md` updated to actual module layout. |

---

### 6. Panda-Only Styling Contract (`STY-01`–`STY-10`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary & Evidence |
|---|---|---|---|---|---|---|
| `STY-01` | `P1` | `FIXED` | Deleted `apps/web/src/{base,workspace/workspace,public/public,public/destinations}.css`; replaced by `apps/web/src/styles/*.ts` | `apps/web/scripts/check-style-contract.ts --enforce` | `PASS` | Zero first-party CSS files/imports remain; 42 active TS/TSX files checked with `0` violations. |
| `STY-02` | `P1` | `FIXED` | `apps/web/src/styles/tokens.ts` | `apps/web/scripts/check-style-contract.ts --self-test`, `apps/web/tests/unit/runtime-bridge.test.ts` | `PASS` | Single typed palette & typography registry preserving intentional semantic differences (`orbit.line` vs `border.publicHair` vs `ws.line`). |
| `STY-03` | `P1` | `FIXED` | `apps/web/panda.config.ts` (`strictTokens: true`, `strictPropertyValues: true`) | `apps/web/tests/type-fixtures/panda-strict.test.ts`, `bun run typecheck` | `PASS` | Compiler enforces strict Panda token & property types under `@pandacss/dev 0.54.0` including `panda.config.ts` and `src/styles/**`. |
| `STY-04` | `P1` | `FIXED` | `apps/web/panda.config.ts` (`globalCss`), `apps/web/src/styles/{demo,workspace,public}.styles.ts` | `apps/web/scripts/check-style-contract.ts`, computed style matrix | `PASS` | Unlayered native stylesheet cascade eliminated; global rules migrated to `globalCss` (`@layer` ordering coherent). |
| `STY-05` | `P1` | `FIXED` | `apps/web/src/styles/runtime-bridge.ts` | `apps/web/tests/unit/runtime-bridge.test.ts` | `PASS` | All 18 continuous runtime CSS variables (`AllowedOrbitCssVar`) validated with finite domain helpers (`px`, `deg`, `percent`, `scalar`). |
| `STY-06` | `P2` | `FIXED` | `apps/web/src/styles/breakpoints.ts`, `apps/web/panda.config.ts` | Responsive 8-profile Chromium matrix | `PASS` | `MEDIA_QUERIES` shared identically between runtime `matchMedia` and `pandaConditions`. |
| `STY-07` | `P2` | `FIXED` | `apps/web/panda.config.ts` (`include: ["./src/**/*.{ts,tsx}"]`, `exclude: ["./src/prototype/**"]`) | Consecutive `panda cssgen --minify` SHA-256 check | `PASS` | Active CSS extraction excludes legacy scaffolding (`src/prototype/**`) and yields deterministic minified output across clean runs. |
| `STY-08` | `P1` | `FIXED` | `apps/web/scripts/check-style-contract.ts`, `apps/web/package.json`, `.github/workflows/deploy-pages.yml` | `bun run check:styles -- --self-test && --enforce` | `PASS` | TS AST gate blocks manual CSS imports, raw static styles, untyped class strings, raw `[...]` tokens, `as any`, and lint/ts suppressions. |
| `STY-09` | `P2` | `FIXED` | `apps/web/package.json`, `bun.lock` | `package.json` versions verified (`@pandacss/dev 0.54.0`, `solid-js 2.0.4`, `vite 8.4.0`, `bun 1.4.5`) | `PASS` | Zero silent dependency upgrades; all Panda APIs tested directly against locked `0.54.0` types. |
| `STY-10` | `P2` | `FIXED` | `apps/web/src/styles/{workspace,public,demo}.styles.ts` | `apps/web/tests/type-fixtures/panda-strict.test.ts`, `apps/web/scripts/check-style-contract.ts --enforce` | `PASS` | Reusable `cva` recipes (`wsButton`, `wsBadge`, `wsCard`, `wsGridEvent`, `pubActionButton`, etc.) govern finite interactive/tone variants cleanly. |

---

### 7. Verification, CI & Governance (`QA-01`–`QA-05`)

| ID | Prio | Disposition | Source Location | Verification / Test Location | Runtime Status | Summary & Rationale |
|---|---|---|---|---|---|---|
| `QA-01` | `P1` | `FIXED` | `apps/web/tests/e2e/public-renderer-tier.spec.ts` | `playwright test tests/e2e/public-renderer-tier.spec.ts` | `PASS` | Renderer tier E2E updated cleanly to `"Preferensi gerak"` / `"Visual orbit"` / `"Coba 3D lagi"` selectors. Historical pre-`f7d841f` E2E specs (`22` failures in full unfiltered run) documented honestly without falsifying baselines. |
| `QA-02` | `P1` | `FIXED` | `apps/web/tests/unit/reaudit-iv-completeness.test.mjs`, `apps/web/tests/unit/reaudit-iv-verdict.mjs`, `.github/workflows/deploy-pages.yml` | `bun run test:unit` | `PASS` | Extracted self-contained pure verdict helper (`reaudit-iv-verdict.mjs`) so local and CI run the identical unit suite without untracked-file exclusions. |
| `QA-03` | `P1` | `FIXED` | `.github/workflows/deploy-pages.yml` | `bun run test:e2e tests/e2e/smoke.spec.ts --project=chromium-desktop` | `PASS` | Pages workflow installs Playwright Chromium and gates deploy on `smoke.spec.ts` against built `dist/`. |
| `QA-04` | `P2` | `DEFERRED` | `apps/web/playwright.config.ts`, `README.md` | 8-profile Chromium matrix (`320..1440`, `landscape`, `200% zoom`, `DPR 1/2/3`, `reduced+forced-colors`) + `desktop`/`tablet`/`mobile` Playwright projects | `PARTIAL` (`NOT_RUN` Firefox/WebKit & manual AT) | Expanded responsive/zoom/DPR/forced-colors Chromium verification cleanly passed; Firefox & WebKit browser binaries are absent from container (`~/.cache/ms-playwright` has `chromium-1255` only), and manual screen-reader testing remains deferred for external QA. |
| `QA-05` | `P2` | `FIXED` | `README.md`, `AUDIT_LEDGER.md`, `STYLE_MIGRATION_LEDGER.md` | SHA-pinned verification outputs | `PASS` | Separated historical standalone `ea5039977` notes in `docs/prototype/STATUS.md` from current worktree verification evidence; zero placeholder/stale proofs claimed. |
