# ORBIT browser prototype

ORBIT shows how an academic schedule change moves from a lecturer to a program head and reaches only affected students. Indonesian interface, fixed WIB demo clock, synthetic accounts and schedules. This is a browser prototype, not a scheduling backend or security demonstration.

## Run locally

Requires Bun 1.4.5 and Node ≥22.12.0. Install from the repository root using the monorepo `bun.lock`.

```sh
bun install --frozen-lockfile
cd apps/web
bun run build
bun run preview
```

Open <http://127.0.0.1:4173/>. Static hosting: publish `apps/web/dist` at the site root; send unknown routes to `/index.html` with HTTP 200 (included `_redirects` for hosts that support it). No public deployment requested or performed.

1. Explore the four public destinations. Open **Workspace** and choose **BAAK** to see the seeded semester and published schedule.
2. Sign out. Choose **Dosen**, open **Jadwal**, and request an evaluated move for IF-201. Compare schedule and impact before submitting. While waiting, the old published schedule stays effective.
3. Sign out. Choose **Kaprodi**, open **Review**, inspect the same ticket, and approve or reject it. Rejection needs a reason; approval does not add a publication step.
4. Compare **Mahasiswa** with **Mahasiswa kontrol**. Return to `/demo` and choose **Atur ulang demo** to repeat with the fixed seed.

## Verify

```sh
cd apps/web
bun run typecheck
bun run lint
bun run test:unit
bunx playwright install chromium
bun run build
bun run test:e2e --workers=1
```

Evidence and limitations: [SCOPE](docs/prototype/SCOPE.md), [STATUS](docs/prototype/STATUS.md). Use one worker on the recorded Linux host; concurrent Chromium setup hit an inotify limit. Screenshot candidates need team sign-off; they are not approved baselines.

## Architecture and sources

`apps/web/src/domain` contains pure schedule/request rules; `application` handles transitions and scoped read models; `demo` binds these to browser storage and deterministic faults. `public`, `workspace` and `index.tsx` handle presentation and routing. Replace the demo adapter at the composition root for later API work. `src/prototype` preserves the imported prior UI separately; it is not a second running app. Existing schedule geometry and Panda configuration are retained.

SolidJS/Web 2.0.4, Solid Router 2.0.1, Solid Vite plugin 3.0.1, Vite 8.4.0, TypeScript 5.9.3, Panda CSS 0.54.0, Playwright 1.65.1 and Biome 2.6.8 (scoped correctness lint). Original Vite 6 and `vite-plugin-solid` 2.11 do not meet the stable Solid 2 plugin's peer requirements (Vite 8 or 9). Panda remains on its existing major. Fontsource Inter and Oxanium variable WOFF2 (both 5.3.0) are bundled locally; SIL OFL notices in `apps/web/public/licenses/`. No remote font request.

## STACK 2026 team handoff

Competition handbook pp. 6, 8–12: semifinal deadline 30 Nov 2026, 23:59 WIB, subject to official updates. English proposal PDF, ≤10 content pages excluding cover, references and signed declaration. One team video, ≤2 minutes, ≥1080p, clear audio and English narration/subtitles. A prototype link can support the proposal; no requirement to publish the local demo was identified. Browser evidence is not the submitted video. Suggested recording: context/problem, public orbit, lecturer request, program-head decision, affected student change, and what remains simulated.

**Material AI assistance:** OpenCode (GPT-6.2 Sol leader with ASEP and native agents) assisted source review, implementation and test evidence. Team contribution and originality records were not supplied; team must verify ORBIT was newly created for STACK, record actual contributions, understand/review the work and disclose assistance in proposal and README. Do not submit a recycled project or present agent output as unverified human work.

**Final Day candidates:** integrate authoritative reschedule/ticket transactions; connect effective schedule and scoped notifications with real stale recovery; close a substantial keyboard/screen-reader or usability gap after team review. Team chooses 2–3 tasks and records starting/final revisions and real changes. No intentionally incomplete fixes reserved.
