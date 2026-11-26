# TRACEABILITY MATRIX — ORBIT

Mapping 1:1 requirement → design → implementation → tests. Validated by `asep check`.

| Requirement | Design (@design) | Implementation (@impl) | Tests (@test) |
| :--- | :--- | :--- | :--- |
| FR-SCHED-01 | TDD §1.5 | `apps/api/src/db/schema/master.ts` | `apps/api/tests/unit/preferences.test.ts` |
| FR-SCHED-02 | TDD §1.5 | `apps/api/src/services/import.service.ts` | `apps/api/tests/integration/atomic-import.test.ts` |
| FR-SCHED-03 | TDD §1.5 | `apps/api/src/domain/solver/csp-solver.ts` | `apps/api/tests/unit/csp-solver.test.ts` |
| FR-SCHED-04 | TDD §1.5 | `apps/web/src/services/clash-sensor.ts` | `apps/web/tests/unit/clash-sensor.test.ts` |
| FR-SCHED-05 | TDD §1.5 | `apps/api/src/routes/approval.routes.ts` | `apps/api/src/tests/integration/approval-route.test.ts` |
| FR-SCHED-06 | TDD §1.5 | `apps/api/src/routes/events.routes.ts` | `apps/api/src/tests/integration/events-route.test.ts` |
| FR-SCHED-07 | TDD §1.5 | `apps/api/src/services/reschedule.service.ts` | `apps/api/tests/unit/reschedule-slots.test.ts` |
| FR-SCHED-08 | TDD §1.5 | `apps/api/src/services/swap.service.ts` | `apps/api/src/tests/integration/swap-route.test.ts` |
| FR-SCHED-09 | TDD §1.5 | `apps/api/src/services/sla-worker.service.ts` | `apps/api/tests/unit/sla-worker.test.ts` |
| FR-SCHED-10 | TDD §1.5 | `apps/api/src/routes/override.routes.ts` | `apps/api/src/tests/integration/override-route.test.ts` |

Status `asep check --rigor T0`: **10 closed MUST | 0 broken MUST**.
