# TrendWorkbench frontend service contract

`client/src/services/contracts.ts` is the fixed DTO and `AppServices` boundary. The frontend imports the `services` singleton from `@/services`. It uses `MockAppServices` exclusively. The `services/http` directory reserves the future HTTP boundary and makes no network calls.

Every quote, chart, research result, trade and data commit in this adapter is synthetic **DEMO DATA / SAMPLE**. The application is an end-of-day decision-support prototype. Saving a proposal or manually recording a mock fill does not submit a broker order.

## Adapter exports and construction

```ts
import { services, MockAppServices, MockServiceError } from '@/services';

const isolated = new MockAppServices({ persist: false });
const delayed = new MockAppServices({ persist: false, latencyMs: 150 });
```

`MockAppServices` implements every method of `AppServices` with async signatures. Its options are `{ persist?: boolean; storage?: MockStorage | null; latencyMs?: number }`. `MockStorage` provides `getItem`, `setItem` and `removeItem`. The default latency is zero; calls still resolve asynchronously. Optional latency is clamped to 0–1,000 milliseconds for loading-state demonstrations.

All getters return deep clones. Mutations use a cloned draft and commit only after all checks pass. Concurrent duplicate proposal saves cannot create two reservations for one symbol. Errors are `MockServiceError` instances with a stable `code` and an explanatory message.

The adapter is the only code that accesses browser storage. It retains the existing `phoenix-trading-desk:mock:v1` key for compatibility with previously saved demo sessions. Loading validates the full shape with Zod, finite numeric values, known ticker/bias sets, unique IDs and key financial invariants. Immutable seeded candidate quotes and evidence are restored from the authoritative seed. Local storage cannot promote unknown proprietary evidence to PASS. Malformed JSON, incompatible schemas, quota failures and denied storage fall back safely to the in-memory demo. Tests can inject an isolated storage implementation. Reset removes the stored snapshot and recreates the exact deterministic initial state.

## Synthetic snapshot

| Resource | Seed |
| --- | --- |
| Completed market session | 2026-12-11 |
| Subsequent manual fill session | 2026-12-14 |
| S&P 500 / SPX close | 6,824.12 synthetic index points |
| SPY chart close | $682.41 synthetic dollars |
| Daily / Weekly SMA200 | 6,381.47 / 5,238.16; both rising, price above |
| Regime / permission | BULLISH; provisional new-long permission available |
| Account equity | $250,000 cash-equity account |
| Available cash / gross exposure | $115,348 / $134,652 (53.8608% equity) |
| Open symbols / lots | NVDA, MSFT, AAPL; one initial and one independent addition each |
| Nominal portfolio open risk | $1,560 / 0.624% equity |
| Closed trades | Eight sample trades, with positive and negative realized P&L |
| Candidates | NVDA, MSFT, AAPL, GOOGL, META, AMZN, JPM, XOM, LLY, PLTR |
| Immediately order-eligible candidate | GOOGL, BREAKOUT_CONFIRMED |
| Source sectors | Technology, Communication Services, Financials, Consumer Discretionary, Health Care, Materials, Utilities, Consumer Staples, Real Estate, Energy |
| Benchmark mapping | XLK, XLC, XLF, XLY, XLV, XLB, XLU, XLP, XLRE, XLE respectively |
| Unknown mapping | PLTR remains visible with null benchmark and sector return |
| Decision reviews | All 16 source behavioral-bias labels; no stock quality score |
| Research records | One baseline and one experiment; 72 monthly returns and seeded sensitivity trials each |
| Current data commit | `demo-c91e7b2`, parent `demo-17ab8f4` |
| Strategy version | `phoenix-demo-2.1` |
| Portfolio-cycle review | Started 2025-07-15; reminder 2027-01-15, with no forced sale |

Freshness is relative to the fixed synthetic snapshot. It is not a claim that the December demo represents current actual prices. Quotes use USD; sector and stock returns use same-window price returns, not dividend-inclusive total returns.

`Candidate.change` uses percentage points for the quote UI (for example `0.8` means +0.8%). `Market.change` uses index points, with `changePercent` separately expressed in percentage points. SPX market SMA200 observations and five-bar slope changes reconstruct from the matching chart closes.

Daily Analysis and Daily Execution have 520 bars. Weekly Analysis has 260 bars. Both end at the completed synthetic session. Monthly Analysis has 84 completed monthly bars through November 2026. SPX and SPY map to their own broad-market closes rather than a stock fallback. OHLCV is deterministic and satisfies candle high/low invariants. The synthetic calendar excludes weekends but does not model exchange holidays. Previous-year levels are extrema of available 2025 bars. They are a transparent overlay, not a guessed proprietary `pyHL` definition.

## Exact pure domain signatures

All named exports are available from `@/domain` (`client/src/domain/index.ts`). Types below refer to the fixed service DTOs.

```ts
marketRegime(observations: readonly Observation[]): Regime

marketPermissions(
  market: Pick<Market, 'observations' | 'fresh' | 'valid' | 'regime'>
): Permissions

relativeStrength(stockReturn: number, benchmarkReturn: number): number
relativeStrength(stockReturn: number, benchmarkReturn: number | null): number | null

rankSectors(sectors: readonly Sector[], window: WindowMonths): RankedSector[]
// RankedSector = Sector & { rank: number; excess: number; rankChange: number }

sizePosition(inputs: OrderInputs, candidate: Candidate): SizingResult
// Pick<Proposal, 'entry' | 'stop' | 'stopDistance' | 'riskBudget' | 'shares'
//   | 'positionValue' | 'estimatedCosts' | 'actualRisk' | 'bindingConstraint'>

aggregateRisk(lots: readonly PositionLot[], equity: number): AggregateRisk
// { openRisk, openRiskPercent, grossExposure, grossExposurePercent,
//   sectorExposure: Record<string, number>, groupExposure: Record<string, number> }

canAddPosition(
  lots: readonly PositionLot[], permissions?: Permissions
): { allowed: boolean; reasons: string[] }

canTransition(from: CandidateState, to: CandidateState): boolean

diagnosticMetrics(
  trade: Pick<Trade, 'pnl' | 'initialRisk' | 'mae' | 'mfe' | 'postExit'>
): DiagnosticMetrics
// { r, maeR, mfeR, efficiency, giveback, postExit: Record<5 | 10 | 20, number> }

BIAS_LABELS // readonly tuple of the 16 source behavioral-bias labels
```

`marketRegime` uses slope direction only. Rising/rising is bullish, falling/falling bearish, disagreements or flat combinations transition, and missing/unknown observations unknown. It never invents a sideways range rule. `marketPermissions` separately requires bullish state, valid/fresh data and both prices above rising averages. Its reasons preserve each failed observation. Scanning can remain available when stale; new entries and additions cannot.

`relativeStrength` subtracts identical-window price returns in percentage points. A null mapping stays null. Nonfinite numeric inputs yield NaN rather than a fabricated numeric strength. Sector ranks use absolute return descending, with alphabetical tie-breaking. Excess is sector return minus SPY for the selected window. The final `rankHistory` column is Current and matches the current 3-month ranking. Positive `rankChange` means improvement from the prior column (`at(-2)`) to the selected-window rank. The function does not mutate source history.

`aggregateRisk` sums `max(0, entry − stop) × shares` independently for each lot. A profitable/risk-free initial stop cannot offset risk on an addition. Open risk is nominal stop risk from entry, not mark-to-stop profit giveback. Fees, gaps and future execution risk remain distinct. Gross exposure is market price × shares. Sector and correlated-group exposure maps contain dollar market values. Percent fields use percentage-point units, so `0.624` means 0.624%.

## Sizing and execution conventions

The proposed Buy Stop is the completed breakout high plus a positive absolute-dollar buffer. The initial stop is entry minus three/four ATR, or the selected Donchian 20 low. A stop must be positive and below entry. Risk defaults to 1% if an omitted runtime value reaches the domain function. Values above the 2% ceiling are rejected.

Slippage is dollars per share, not basis points. `OrderInputs` keeps `entrySlippagePerShare`, `exitSlippagePerShare`, `entryFee`, and `exitFee` explicit. Sizing reserves entry costs for cash and both legs for stop-out risk:

```text
risk budget = equity × riskPercent / 100
risk shares = floor((risk budget − entry fee − exit fee) / (entry − stop + entry slippage + exit slippage))
cash shares = floor((min(cash, equity) − entry fee) / (entry + entry slippage))
shares = max(0, min(risk shares, cash shares))
position value = shares × entry
estimated stop-out costs = shares × (entry slippage + exit slippage) + entry fee + exit fee
actual proposed risk = shares × (entry − stop + entry slippage + exit slippage) + entry fee + exit fee
estimated entry debit = shares × (entry + entry slippage) + entry fee
```

The adapter caps sizing cash to recorded cash minus all pending proposal reservations. It prevents inflated equity inputs from authorizing extra risk. It checks current and proposed gross exposure separately from nominal open risk. Cash equities never use leverage. Total symbol open risk, including independent additions and pending proposals, has a provisional 2% equity ceiling. Manual additions use the 1% default per-lot budget. Sector/group exposure is displayed as context without an invented hard cap. Undefined source daily-risk/allocation values remain informational.

`saveProposal` requires current market permission, `BREAKOUT_CONFIRMED`, known passing Filter 1 evidence, aligned chart review and clear event risk. It rejects duplicate pending or existing initial symbols. It changes the candidate to `ENTRY_ORDER_PENDING` and reserves cash without debiting the portfolio. Unknown proprietary Filter 3 criteria remain visibly UNKNOWN; they are not converted to PASS or used to prevent ordinary chart browsing.

`recordFill` rechecks permission, event/evidence, pending status, lifecycle, expiry, cash, gross exposure and actual risk. Actual recorded price must meet the Buy Stop. Actual entry fees and slippage consume the risk budget; an excessive gap requires recalculation. The actual price/fee/note becomes the lot and journal record. A fill debits cash and creates an initial lot. It cannot fill twice, fill a cancelled/expired proposal, or bypass the pending state.

The fixed contract has no fill-session argument. This adapter therefore accepts manual fills only under its explicit subsequent-session convention: breakout reference 2026-12-11, simulated fill 2026-12-14. It records the later session and guards the date ordering. This is not a bar-by-bar fill engine. A real backend needs a recorded execution timestamp and signal-bar identity for full session validation.

Additions require a winning existing symbol and every remaining initial lot at nominal breakeven or better. Each addition must be above all existing lot entries; averaging down is rejected. Multiple independent additions are supported without a fixed count or schedule. The fixed addition DTO has no fee argument. Its exact provided execution price is the cost basis and its fee is explicitly zero; the journal records this limitation. Arbitrarily entered addition stops are labelled `Manual price level`, never assigned an ATR/Donchian formula by inheritance. `PositionLot.stopMethod` permits this honest manual label while proposal methods remain the three formula alternatives.

Partial exits allocate the original lot's remaining initial risk and entry fees proportionally. They add a realized trade, update cash/equity and preserve other lots. The candidate closes only when all symbol lots are exited. Stop changes can only raise a stop below the current mark. The adapter never silently executes a stop or liquidates for a regime change or sector reminder. Journal actions can record additions considered or skipped without creating lots.

## Lifecycle and diagnostics

The ordinary lifecycle is `CANDIDATE → WATCHLIST → SETUP_READY → BREAKOUT_CONFIRMED → ENTRY_ORDER_PENDING → POSITION_OPEN → POSITION_CLOSED`. The transition graph also includes rejection, event-risk, stale-data, alignment, expiry and missed states, plus explicit review/recovery transitions. Service transitions require a nonblank reason and append history/journal records. Position/pending states require their dedicated proposal, fill or exit action. A pending proposal must be cancelled or expired before a manual lifecycle change. Tier 1/Tier 2 evidence is separate from the four phases; no candidate-count quotas are enforced.

Closed sample trades have whole-lot dollar MAE/MFE, realized net P&L/R and distinct post-exit favorable price movement over 5/10/20 sessions in percent. Diagnostic MAE_R/MFE_R divide excursion dollars by initial risk. Efficiency is net P&L / MFE × 100. Giveback is `max(0, MFE − max(0, P&L))` in dollars. Denominator-zero outputs are safe zero values. Forward favorable movement is not guaranteed capturable profit.

The manual exit contract does not provide historical excursion paths or future prices. A new manual exit records MAE/forward-horizon zero placeholders and explicitly says **not observed** in its trade note. Its MFE is only the known endpoint/mark estimate. A future DTO should make unmeasured metrics nullable and include measurement status. Seeded closed trades have explicit synthetic excursions; new manual exits do not gain fabricated historical evidence.

Research paths and R samples are deterministic illustrative records. CAGR, drawdown, Sharpe/Sortino, Calmar, win rate, expectancy and profit factor are calculated from their synthetic samples. Trials are sample sensitivity records; no Optuna optimization or actual historical strategy execution occurs. The source registry distinguishes confirmed, provisional and unresolved decisions, and does not invent missing presentation page numbers.

## Demo conditions

| Condition | Read behavior | Mutation behavior |
| --- | --- | --- |
| `fresh` | Fixed synthetic snapshot; all normal collections | Guarded manual mock actions available |
| `stale` | Preserved data with market freshness false and explicit status warning | Blocks new proposals, fills and additions; allows exits, notes and protective stop moves |
| `empty` | Empty collections, unknown/invalid market permission | Read-only; seed and existing edits remain preserved |
| `error` | Rejects with `DEMO_ERROR` | Rejects; condition/reset controls remain available |
| `unavailable` | Rejects with `DEMO_UNAVAILABLE` | Rejects; condition/reset controls remain available |

Switching back to fresh restores the preserved collections. `resetDemo` restores the original seed and fresh condition. Components should represent loading and errors through TanStack Query, and treat empty arrays as an empty view rather than an ingestion result.

## Future FastAPI resources

These mappings are design targets only. No route is implemented or called by this frontend. FastAPI can replace the adapter while retaining these DTOs and the component boundary. HTTP dates should be ISO-8601; monetary/return units must remain explicit. Backend mutations must independently revalidate risk and permission.

| `AppServices` method | Proposed resource | Responsibility |
| --- | --- | --- |
| `getMarket()` | `GET /api/market` | Completed Daily/Weekly observations, direction matrix and separate permissions |
| `getSectors()` | `GET /api/sectors` | Same-window source taxonomy returns and rank history |
| `getCandidates()` | `GET /api/candidates` | Visible lifecycle, evidence and missing mappings |
| `getChart(ticker, context)` | `GET /api/charts/{ticker}?context=...` | Completed OHLCV and transparent previous-year levels |
| `getIndicators()` | `GET /api/indicators` | Registry with known/unknown/not-implemented status |
| `getPortfolio()` | `GET /api/portfolio` | Account, independent lots, closed trades, journal and cycle reminder |
| `getProposals()` | `GET /api/proposals` | Proposed records separate from confirmed fills |
| `calculateProposal(inputs)` | `POST /api/proposals/preview` | Nonmutating sizing and permission/exposure checks |
| `saveProposal(inputs)` | `POST /api/proposals` | Validated proposal and local workflow state, no broker routing |
| `updateProposal(id, status)` | `PATCH /api/proposals/{id}` | Cancellation/expiry and reservation release |
| `transitionCandidate(ticker, state, reason)` | `POST /api/candidates/{ticker}/transitions` | Allowed transition with explicit evidence/reason |
| `recordFill(proposalId, price, fees, note)` | `POST /api/proposals/{id}/manual-fills` | Manually confirmed execution and costs; future timestamp required |
| `recordExit(lotId, shares, price, fees, note)` | `POST /api/lots/{id}/manual-exits` | Partial/full exit with fee/risk allocation |
| `recordAddition(ticker, shares, price, stop, note)` | `POST /api/positions/{ticker}/additions` | Guarded independent addition; future fee field required |
| `moveStop(lotId, stop)` | `PATCH /api/lots/{id}/stop` | Protective stop update and audit event |
| `addJournalNote(ticker, action, note)` | `POST /api/journal` | Decision/considered/skipped note |
| `getReviews()` | `GET /api/discipline/reviews` | Separate 16-bias reflective checklist |
| `saveReview(review)` | `PUT /api/discipline/reviews/{bias}` | Review state, optional note and timestamp |
| `getDiagnostics()` | `GET /api/diagnostics` | Measured excursion/realized/forward metrics and hypothesis register |
| `getBacktests()` | `GET /api/research/runs` | Separate baseline/experiment research records |
| `getMethodology()` | `GET /api/methodology/rules` | Source classifications and unresolved decisions |
| `getDataStatus()` | `GET /api/data/status` | EOD freshness, quality and Git-like commit summaries |
| `setDemoCondition(condition)` | Local mock control only | No production endpoint |
| `resetDemo()` | Local mock control only | No production endpoint |

The future canonical store is compressed Parquet with DuckDB analytics and PostgreSQL manifests/metadata. Data commits identify manifests and correction deltas, not full dataset copies. Current commit filenames are descriptive mock summaries; this frontend creates no Parquet files, ingestion jobs or databases.

## Verified tests

`client/src/test/domain.test.ts` contains 33 pure-domain tests. `client/src/test/services.test.ts` contains 46 real-adapter tests, including a full service-workflow smoke test. `client/src/test/workflow.test.tsx` adds rendered frontend integration tests. The project configuration discovers these client tests with `pnpm test`. Final results are recorded in `docs/verification.md`.

The domain/service-only command used during implementation was:

```bash
node --input-type=module -e "import { startVitest } from 'vitest/node'; const ctx = await startVitest('test', ['client/src/test/domain.test.ts','client/src/test/services.test.ts'], { config: false, root: process.cwd(), include: ['client/src/test/domain.test.ts','client/src/test/services.test.ts'], environment: 'node', watch: false }); if (ctx) await ctx.close();"
```

The tests exercise the real typed adapter, deterministic seeds, clones, market matrix/permission, same-window RS, unknown indicators/mappings, sizing, nominal multi-lot risk, cash/exposure, lifecycle reasons, persistence corruption, stale/empty/error/unavailable modes, actual fill costs, partial/full exits, independent additions, stops, discipline and reset. The UI end-to-end/rendered smoke test belongs to the frontend integration suite.
