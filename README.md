# ORBIT

**Interactive FDD prototype:** [Run the demo, inspect verification, and review material AI assistance](docs/prototype/README.md). The prototype uses synthetic data; the previous baseline status below is not an acceptance verdict for this branch.

Operational Rescheduling & Batch Instruction Timetabling — deterministic class scheduling platform (0% conflicts) with dynamic reschedule. Frontend prototype v1.2 moved to SolidJS + Panda CSS; demo simulation mode, no backend for UI demo.

## Status

Local gate green: `asep check --rigor T2` = 27 MUST, 0 anti-slop; `task ci` = EXIT 0. ACCEPTED from asep runner not yet given — not treated as a claim.

## Technology

| Component | Choice |
|---|---|
| Runtime | Bun |
| Language | TypeScript (strict) |
| Frontend | SolidJS + Panda CSS, Vite |
| Backend | ElysiaJS, TypeBox |
| ORM / DB | Drizzle ORM, MariaDB 13 |
| Lint / format | Biome |
| Task runner | Task |

## Structure

| Path | Contents |
|---|---|
| `apps/api` | domain, db/schema, routes, services, tests |
| `apps/web/src` | `public` (orbital landing), `workspace` (role views & calendar), `styles` (Panda CSS design system + AST gate), `domain`, `application`, `demo` |
| `apps/web/src/prototype` | legacy reference scaffolding (excluded from Panda extraction, covered by historical unit specs) |
| `docs/PRD.md` | product requirements |
| `docs/TDD.md` | design & testing |
| `docs/TRACEABILITY.md` | requirements traceability |
| `Taskfile.yml` | verification pipeline |
| `compose.yaml` | local MariaDB |

## Quick start

```bash
bun install
task db:sync        # idempotent migration; requires local MariaDB orbit/orbit_dev
bun run dev         # in apps/api (port 3000)
bun run dev         # in apps/web (port 5173)
```

Open http://localhost:5173. Demo frontend uses simulation data, does not call API.

## Verification

```bash
# Workspace web gate
cd apps/web
bun run typecheck
bun run check:styles
bun run lint
bun run test:unit
bun run build
bun run test:e2e --project=chromium-desktop
```

## Main API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/login | login |
| POST | /api/auth/refresh | refresh token |
| POST | /api/solver/generate | generate schedule |
| POST | /api/import/batch | idempotent batch import |
| GET/POST | /api/events/* | SSE token + stream |
| GET | /api/me/notifications | notifications |
| GET | /api/me/history | history |
| GET | /api/admin/audit | audit (BAAK only) |
| GET/PATCH | /api/me/preferences | preferences |
| POST | /api/me/change-password | change own password |
| POST | /api/admin/users/:id/reset-password | admin password reset (BAAK + verifier) |

## Documents

- [PRD.md](docs/PRD.md)
- [TDD.md](docs/TDD.md)
- [TRACEABILITY.md](docs/TRACEABILITY.md)
- [SDLC.md](SDLC.md)
- [tech stack.md](tech%20stack.md)
- [pseudo code.md](pseudo%20code.md)

## Policies

- Administrative reset only BAAK + other BAAK verifier + reason min 15 characters.
- Audit does not cover password/token.
- Old sessions revoked on reset or password change.

## License & notes

Private repository. Local artifacts (PDF, `llms-full.txt`, `orbit-v1.2.zip`) intentionally not tracked.
