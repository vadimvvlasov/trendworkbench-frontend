# Secondary frontend screens

These five default-export React screens accept optional `{ onNavigate?: (page: string) => void }` props. They do not require navigation to complete their local workflows. All backend-like access goes through the imported `services` adapter and TanStack Query. Components contain no `fetch`, Axios, browser storage, provider calls, database access, or ingestion code. Shared panels, buttons, badges, page headings, stats and empty states come from `@/components/desk`.

## Decision discipline

`DecisionDiscipline.tsx` loads `services.getReviews()` under `['reviews']`. It preserves all 16 source labels and provides a short reflective prompt for each. Checkboxes and optional notes are local drafts until **Save review** is selected. Saved reviewed/not-reviewed status and timestamp appear separately from drafts; progress counts saved reviewed records, not unsaved checkboxes. No stock-quality score, psychological diagnosis or screening gate is calculated.

**Mark all 16 reviewed** explicitly acknowledges every prompt, preserves current notes and saves each record with one timestamp. Saves use `services.saveReview()`, `useMutation`, and `invalidateQueries({ queryKey: ['reviews'] })` after settlement. All concurrent saves are awaited before invalidation. Successful saves clear their drafts; failed batches retain drafts and show a partial-save warning rather than claiming atomicity. Note editing is disabled while a save is in flight. Persistence belongs to the adapter, not the screen.

## Trade diagnostics

`Diagnostics.tsx` loads `services.getDiagnostics()` under `['diagnostics']`. Sector, market regime, stop/exit method, stock RS bucket, setup, strategy version, review category and inclusive session-date filters operate on supplied observations. Filters can be cleared; 5/10/20-session buttons switch the post-exit metric. Selecting a trade opens its supplied attribution context. Count and realized-R charts use the same filtered slice.

The table keeps realized dollar P&L, realized R, whole-lot dollar MAE/MFE, MAE_R/MFE_R, percentage exit efficiency, dollar profit giveback and percentage post-exit favorable price movement distinct. Units follow the deterministic mock seed and pure diagnostic calculation. Observation period, universe, source count, selected count, data commit and strategy version are visible. The hypothesis register supports text/decision filtering and expansion of affected-trade count, proposed rule, expected benefit/trade-off, recorded result and decision.

Hypotheses are read-only seeded records because the contract has no hypothesis mutation method. No shadow-rule comparison executes. Industry, sector-leadership rank, MTF alignment, base duration, liquidity, event risk, gap and richer execution-drag fields are absent from the diagnostic DTO and are explicitly identified as missing—not reconstructed or fabricated.

## Research lab

`ResearchLab.tsx` loads `services.getBacktests()` under `['backtests']`. Separate baseline and experiment selectors, a compare checkbox and a focused-run selector control equity/drawdown charts and metric columns. Compare-off uses the focused run. Missing run types disable unavailable selections; no comparator is invented. Curves align on supplied date keys without interpolation of missing observations.

Performance, returns and trial tabs are functional. Metrics include CAGR, maximum drawdown, Sharpe, Sortino, Calmar, profit factor, expectancy, win rate, average/median R, exposure, turnover and trade count. Percentage differences are labeled percentage points. Seeded turnover is displayed as a multiple. Annual returns retain the supplied year labels and benchmark values. Monthly returns use sequential `M01…` indices because the DTO has no associated calendar-month dates; dates are not guessed.

Development, walk-forward and out-of-sample phase records are distinguished in a table. All results and phase records are labeled sample/seeded, not executed. Trial ATR/window filters and trial inspection operate on existing mock records only; there is no optimizer or backtest launch button. Sector/RS-regime stability, confidence intervals, run data-commit metadata and actual validation provenance are not in the DTO and are not claimed to exist.

## Data & system status

`DataStatus.tsx` loads `services.getDataStatus()` under `['data-status']`. Refresh only reloads a summary. Backfill, recorded ingestion/session timestamps, updated/failed/stale symbol counts, new/unchanged/corrected row counts and quality warnings are visible. Symbol exceptions support search and status filtering; a symbol action searches related commits. Updated-symbol identities are not inferred from the count.

Commit search, a commit selector, table selection and parent navigation inspect the commit ID, recorded timestamp, parent, source, message, changed files/symbols, added bars and correction count. Parent navigation is enabled only when its summary is supplied. A commit-local filter narrows changed files/symbols. Correction payloads are not provided by the contract, so only their count is shown.

The future architecture is represented as canonical compressed **Parquet**, **DuckDB** analytics over Parquet and **PostgreSQL** manifests/metadata. Commit manifests and deltas do not create full historical-data copies. No Parquet files, DuckDB jobs, PostgreSQL instance, ingestion or correction execution are created by this screen.

## Methodology decisions

`Methodology.tsx` loads `services.getMethodology()` under `['methodology']`. Classification tabs, text search, implementation-status filter, filter reset and expandable explanations make the service-backed rule table inspectable. Source-confirmed, engineering-provisional and unresolved records remain distinct. Source strings are displayed as supplied; absent presentation slide/page references are not invented.

Proprietary-label buttons search the registry. They do not implement Trend Filter, LTI, H.O.T, pyHL, pivots or BoS formulas. Unknown/unimplemented signals never silently pass. Separate informational panels preserve ambiguous entry wording, slope/flat settings, stop/addition alternatives, undefined daily-risk/allocation values and the unmapped CFD/spread-betting exposure value without enforcing them as cash-equity risk limits.

## States and integration

Every screen includes asynchronous loading, adapter errors with retry, missing/empty dataset handling and filtered-empty states where relevant. Data Status explicitly exposes stale/unavailable symbols. Other screens show sample/data-boundary notices rather than pretending to infer freshness fields absent from their DTOs. Global demo conditions and reset remain the parent shell’s responsibility; these screens do not create their own persistence or reset controls.

No dependency installs, full builds, browser runs or project tests were run by this contributor, as requested. Syntax was checked with TypeScript `transpileModule` for the five screen files. Parent integration must run the complete application’s type check, tests and production build after the service index and other feature modules are available.

## Contributor validation

The five screens passed TypeScript `transpileModule` syntax checks. A scoped TypeScript `createProgram` check then used the actual `services/index.ts`, shared desk components and project compiler options with `noEmit: true` and incremental output disabled: **0 type diagnostics**. Prettier formatted only these five screen files and this documentation file. No full build, install, browser run or project test run was performed by this contributor.
