# Cloudflare Pages deployment (ORBIT web prototype)

The app is a static SolidJS/Vite build under `apps/web`. It uses a demo adapter
and `localStorage`; it has no backend and needs no runtime API key.

## Build settings

- Repository: `https://github.com/dzul-x64/orbit`
- Production branch: `main` (or `prototype/fdd-interactive` for a preview)
- Root directory: **leave empty**. This is a Bun workspace monorepo; leaving it empty makes Cloudflare install from the root `bun.lock`. Setting `apps/web` here caused `panda: command not found` when dependencies landed in the wrong `node_modules`.
- Build command: `cd apps/web && bun run build`
- Build output directory: `apps/web/dist`
- Node compatibility: not required by the build; Bun is used for scripts.

Set `BUN_VERSION=1.4.5` in **Settings → Variables and secrets** so the build
uses the same Bun version as local development. Cloudflare Pages supplies Bun
in its build image, selected by this variable. Keep the workspace lockfile at
the repository root; do not add `apps/web/bun.lock`.

## API keys and secrets

Do **not** put any token, secret or `.env` file in the repository. The
`.gitignore` excludes `.env`, `.env.*`, `*.zip`, `*.mp4`, `node_modules`, `dist`
and generated artifacts.

- No API key is needed by the app itself. There is no server-side API, no real
  authentication and no production database.
- Variables prefixed with `VITE_` are embedded in the client bundle and are
  public. Never store a secret there.
- If a Cloudflare Worker/API is added later, store runtime secrets with
  `wrangler secret put NAME` and read them from the Worker environment, not from
  source code or `wrangler.toml`.
- For CLI deploys with Wrangler, create a scoped API token in
  **Cloudflare dashboard → My Profile → API Tokens** with only the permissions
  required for Pages (`Pages:Edit`, account-scoped). Supply it as
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from your local environment
  or CI secrets. Rotate the token and never paste it into a commit, issue, chat
  message or Pages build variable.
- The recommended Git-integrated deploy needs no API token: connect the GitHub
  repository in the Cloudflare dashboard and let Pages build from the selected
  branch.
- For automated GitHub Actions deployment via Wrangler (`.github/workflows/deploy-pages.yml` + root `wrangler.toml`):
  - Configure repository secrets `CLOUDFLARE_API_TOKEN` (`Pages:Edit`) and `CLOUDFLARE_ACCOUNT_ID` in **GitHub → Settings → Secrets and variables → Actions**.
  - Target project defaults to `orbit` (overrideable with repository variable `CLOUDFLARE_PAGES_PROJECT`).
  - Pushes to `main` deploy to production; same-repo pull requests publish preview builds, and `workflow_dispatch` allows manual runs. If the Cloudflare secrets are missing, verification still runs and the deploy step logs a warning instead of failing the workflow.

## Verification before publishing a build

From `apps/web`, run:

- `bun run typecheck`
- `bun run lint`
- `bun run test:unit`
- `bun run build`

Known gap: the combined Playwright regression currently has stale-oracle and
fixed-clock failures documented in the parent workspace file
`docs/prototype/ANTI_DRIFT_LEDGER.md`. That document is outside this repository;
it records that the artistic gate is still rejected. A successful Pages build
is not product acceptance.
