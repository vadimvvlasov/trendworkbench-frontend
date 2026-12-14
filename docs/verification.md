# Frontend verification

Verified in the Manus sandbox on 2026-12-14. The product is a static React/TypeScript frontend. No real database, market-data provider, ingestion engine or broker was used.

## Commands and results

| Command | Result |
| --- | --- |
| `pnpm check` | PASS — TypeScript no-emit check, zero errors |
| `pnpm test` | PASS — 3 files, 90 tests |
| `pnpm build:static` | PASS — Vite static output in `dist/public` |
| `curl -f http://localhost:3000/` | HTTP 200 — frontend entry |
| `curl -f http://localhost:3000/manus-routes.json` | HTTP 200 JSON — all 11 actual page routes |

Tests: 38 pure-domain tests, 46 real mock-adapter tests, 6 rendered React Testing Library workflow/regression tests. The full workflow traverses market overview, matrix, sector leader selection, screening evidence, four chart contexts, risk proposal, all-16 discipline acknowledgment, manual mock fill, portfolio and diagnostics.

Regression coverage includes production-like 30-second query caching, dependent proposal/journal refresh, stale and empty state recovery without liquidation, unavailable-state cache clearing, unknown proprietary registry status, unobserved manual-exit metrics, and honest manual addition-stop labels surviving persistence.

## Validation limits

The jsdom smoke substitutes only the external canvas chart renderer; real service context requests and synthetic OHLCV are tested. Desktop/mobile visual verification should be performed on the dedicated audit branch before review; jsdom substitutes only the external canvas chart renderer. Recharts emits expected zero-container-layout warnings in jsdom. The static build can emit an advisory chunk-size warning; compilation succeeds. No warning is treated as evidence of a visual acceptance pass.

The rendered application is available in the managed Preview. Saving a checkpoint is not publication. This build does not enable authentication or claim production privacy.

## Remaining scope

All 11 application sections are navigable. Core proposed-order, review, fill, exit, stop, addition, note and lifecycle interactions use the typed mock service layer. The source registry clearly labels unknown/provisional rules.

The hypothesis register remains read-only; richer attribution, alternate historical entry/exit shadow execution, automated loss/failure classification and real research optimization are not implemented. The full trailing-stop comparison engine, independent per-average preferences and full methodology settings editor are not implemented. Sector rotation history is 3-month rank history; other windows have comparable price returns but no invented historic rank changes.

Manual additions still use a manual-price stop label and the fixed addition contract has not yet gained explicit actual entry fee/slippage fields. New manual fills remain flat at their actual fill mark in the fixed snapshot; only seeded winning positions demonstrate later breakeven/additions without a future mark-advance operation. Manual exits have no measured historical/future path, so those metrics display Unknown. These constraints are documented in the README and service contract.

## Audit remediation branch

Baseline: `f09287b6cc030932058c5a8ff188924f83c11b29`. This remediation is developed on `fix/frontend-audit-v2` and must not be merged into `main` without review. Implemented in this pass: explicit Filter 3 evidence classification, explicit entry/exit proposal costs with strict persistence fallback, AppServices-driven Daily Execution proposal sizing, and conditional SMA-200 chart legend rendering.
