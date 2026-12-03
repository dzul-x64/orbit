# ORBIT Style Migration Ledger

- **Base Commit SHA:** `d4097d7b41159319748fbe47451a24c229b0e558`
- **Target Contract (`§7.4` / `STY-01`–`STY-10`):** Zero authored first-party `.css` stylesheets; strict `@pandacss/dev 0.54.0` TypeScript-first authoring (`strictTokens: true`, `strictPropertyValues: true`) + runtime CSS custom-property bridge + TS compiler AST compliance gate.

## 1. Deleted Native Stylesheets & Owners

All 4 original first-party CSS files (`71,341 B` raw source across commit `d4097d7b`) have been deleted from `apps/web/src/` and migrated into typed Panda modules:

| Deleted Stylesheet | Original Size (Blob) | Migrated Panda / TS Owner(s) | Notes & Parity Verification |
|---|---:|---|---|
| `apps/web/src/base.css` | 1,552 B | `apps/web/panda.config.ts` (`globalCss`, tokens) + `apps/web/src/styles/demo.styles.ts` | Global body reset, font smoothing, scrollbar color scheme, focus ring defaults, chooser grid/buttons moved cleanly; verified by `demo.styles` + Chromium matrix. |
| `apps/web/src/workspace/workspace.css` | 16,709 B | `apps/web/src/styles/workspace.styles.ts` (`css`, `cva`) + `apps/web/src/styles/breakpoints.ts` + `apps/web/src/styles/runtime-bridge.ts` | Fixed topbar, rail sidebar/bottom nav, home cycle strip, queue cards, time-grid calendar (`wsGridEvent`), agenda, dialogs, explore canvas, plus `320×568` `_workspaceNarrow` zero-overflow fix (`UX-02`). |
| `apps/web/src/public/public.css` | 39,318 B | `apps/web/src/styles/public.styles.ts` + `apps/web/panda.config.ts` (`theme.keyframes`, `pandaConditions`) + `apps/web/src/styles/runtime-bridge.ts` | Orbital landing canvas shell, diagonal veil clip-path & atmosphere blades, spatial anchor labels, SVG pick ring/leaders, `Preferensi gerak` popover top-layer entry/exit (`@starting-style` + `cubic`), 44px audio/slider hit targets (`UX-01`), removed dead `pub-xfade` rules (`PUB-12`). |
| `apps/web/src/public/destinations.css` | 13,762 B | `apps/web/src/styles/public.styles.ts` (`pubAtlas`, `pubStageCard`, `pubDossier`, `pubNotFound`, etc.) | `/tentang-sistem`, `/ekosistem`, `/cara-kerja` (including `<button data-stage-card>` replacing `<li tabindex>` per `PUB-10`), `/demo`, and `/jalur-tidak-dikenal` 404 panel (`PUB-14`). |
| **Total Removed Authoring CSS** | **71,341 B** | **7 typed TS/Panda modules** | **0 remaining first-party `.css` files** (`check:styles --enforce` verified). |

---

## 2. Panda Architecture Modules (`apps/web/src/styles/` & `panda.config.ts`)

| File | Responsibility | Key Exports |
|---|---|---|
| `apps/web/panda.config.ts` | Panda 0.54.0 config (`strictTokens`, `strictPropertyValues`, `globalCss`, `keyframes`, semantic tokens, include/exclude graph) | `defineConfig(...)` (`exclude: ["./src/prototype/**"]`) |
| `apps/web/src/styles/breakpoints.ts` | Unified JS + CSS responsive threshold registry (`STY-06`) | `MEDIA_QUERIES`, `pandaConditions` (`publicNarrow`, `publicCompact`, `publicDesktop`, `publicTablet`, `publicWide`, `workspaceNarrow`, `workspaceMobile`, `workspaceTablet`, `exploreCompact`, `reducedMotion`, plus state conditions) |
| `apps/web/src/styles/tokens.ts` | Color, semantic color, font, size, spacing, radii, z-index, shadow, duration, easing tokens (`STY-02`) | Exact semantic distinction retained (`orbit.line` `#51483B`, `border.publicHair` `#776A58`, `ws.line` `#504439`) |
| `apps/web/src/styles/runtime-bridge.ts` | Finite runtime CSS variable contract (`STY-05`) | `percent`, `px`, `deg`, `scalar`, `setCssVar`, `clearCssVar`, `cssVars`, `AllowedOrbitCssVar` |
| `apps/web/src/styles/demo.styles.ts` | Demo chooser section, cards, role labels, reset button | `demoChooserSection`, `demoAccountsGrid`, `demoAccountButton`, `demoAccountRole`, `demoAccountName`, `demoResetButton` |
| `apps/web/src/styles/workspace.styles.ts` | Full workspace layout & finite interactive recipes (`STY-10`) | `wsShell`, `wsTopbar`, `wsSidebar`, `wsNav`, `wsMain`, `wsCard`, `wsButton`, `wsBadge`, `wsGridEvent`, `wsTimeGrid`, `wsExploreMap`, `wsDialog`, etc. |
| `apps/web/src/styles/public.styles.ts` | Orbital landing, transitions, popover controls, destination layouts (`STY-10`) | `pubRoot`, `pubGolden`, `pubField`, `pubAtmosphere`, `pubSatellite`, `pubCompact`, `pubModePanel`, `pubActionButton`, `pubAtlas`, `pubStageCard`, `pubNotFound`, etc. |

---

## 3. Typed Runtime CSS Variable Bridge (`AllowedOrbitCssVar`)

Continuous per-frame, scroll/drag, or calendar geometry never calls `css()` dynamically (`STY-05` / `INV-15`). Values are validated/clamped to finite strings (`Px`, `Percent`, `Deg`, unitless scalar) via `src/styles/runtime-bridge.ts`:

| Variable | Validator Helper | Consumer Owner | Usage |
|---|---|---|---|
| `--orbit-dive`, `--orbit-planes`, `--orbit-cue` | `scalar()` | `PublicExperience.tsx` (`writePose`) | Shared camera/veil depth interpolation on landing <-> destination travel. |
| `--orbit-travel` | `scalar()` | `PublicExperience.tsx` (`paint`) | Edge-to-edge diagonal travel veil polygon progression (`data-travel`). |
| `--orbit-spin-deg` | `deg()` | `PublicExperience.tsx` | Continuous orbit button icon rotation matching live orbital phase. |
| `--orbit-label-x`, `--orbit-label-y` | `px()` | `PublicExperience.tsx` (`placeLabels`) | Solved spatial anchor link coordinates inside `.pub-landing`. |
| `--orbit-sync-size`, `--orbit-sync-x`, `--orbit-sync-y` | `px()` | `PublicExperience.tsx` (`startSync`) | Ekosistem WAAPI sync marker geometry. |
| `--vol` | `scalar()` | `PublicExperience.tsx` | Range slider progress bar indicator in `Preferensi gerak` popover. |
| `--orbit-event-top`, `--orbit-event-height`, `--orbit-event-left`, `--orbit-event-width` | `percent()` | `workspace/calendar.tsx` | Vertical grid row position/duration (`toGridRow`) & overlap lane geometry. |
| `--orbit-hour-top` | `percent()` | `workspace/calendar.tsx` | Hourly axis label offsets (`7`–`18` WIB). |
| `--orbit-explore-x`, `--orbit-explore-y` | `percent()` | `workspace/index.tsx` | Semantic exploration mode node coordinates (`wsExplorePlace`). |

---

## 4. Semantic Hooks & Narrow Contract Exceptions (`check-style-contract.ts`)

1. **Semantic/Test Class Hooks (`ALLOWED_SEMANTIC_HOOKS`, 30 entries):**
   Preserved strictly as zero-style structural/DOM query & E2E hooks:
   `pub`, `pub-golden`, `pub-field`, `pub-field-pick`, `pub-sky-canvas`, `pub-space-canvas`, `pub-landing`, `pub-leaders`, `pub-pick-ring`, `pub-satellites`, `pub-satellite`, `pub-compact`, `pub-atlas`, `pub-atlas-notes`, `pub-inline`, `pub-cta`, `pub-mode-trigger`, `pub-audio-trigger`, `pub-mode-panel`, `pub-atmosphere`, `pub-sync-layer`, `pub-sync-dot`, `pub-choreo-ring`, `pub-about-ring`, `pub-transfer-ring`, `pub-demo-ring`, `ws-shell`, `ws-grid-event`, `ws-dialog`, `ws-explore-place`.
2. **Approved Non-First-Party CSS Imports (`ALLOWED_CSS_IMPORTS`):**
   - `../styled-system/styles.css` / `../../styled-system/styles.css` (generated Panda stylesheet output)
   - `@fontsource-variable/inter`, `@fontsource-variable/oxanium` (bundled vendor variable webfonts)
3. **Panda `0.54.0` Workarounds & Exceptions:**
   - **Popover `@starting-style` + top-layer opacity transition (`public.styles.ts`):** Uses typed `pandaConditions.starting` (`@starting-style`) and discrete transition properties (`transitionProperty`/`transitionDuration`/`transitionTimingFunction`) because `strictTokens: true` rejects compound `transition` strings and `none`.
   - **`src/prototype/**` exclusion:** Excluded in both `panda.config.ts` and `check-style-contract.ts` per `OPT-15` / `STY-07` because it is legacy inactive scaffolding tested solely by standalone unit suites.

---

## 5. Extraction & Payload Measurements

- **Before (`d4097d7b` unmigrated baseline):** `panda.config.ts` scanned `53` source files outputting `148.43 kB` CSS alongside `71,341 B` (raw Git blob) in 4 authored CSS stylesheets.
- **After (`OPT-15` / `STY-07` / `B2` complete):**
  - `check:styles -- --enforce` checks `42` active TS/TSX source files -> **`0` violations** (`--self-test` positive & negative AST fixture checks PASS).
  - `panda cssgen --minify` extracts CSS from `42` active files -> consecutive runs produce identical deterministic `styled-system/styles.css` SHA-256.
  - Production bundle (`vite build`): CSS `137.64 kB` (`gzip: 23.65 kB`), single monolithic `897.49 kB` JS bundle split into route/tier chunks (`index 133.95 kB`, `runtime-bridge 4.14 kB`, `workspace 99.62 kB`, `public 314.53 kB`, async `spatial-webgl 363.12 kB`).
