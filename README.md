# TrendWorkbench

Systematic trend research and portfolio management in a private-style, end-of-day **frontend prototype**. TrendWorkbench supports the Phoenix long-only methodology while keeping the evidence, decisions and synthetic data boundaries explicit. Built with React, TypeScript, Vite, Tailwind, TanStack Query, Zustand and TradingView Lightweight Charts. All quotes, charts, account values, diagnostics and research results are **deterministic synthetic DEMO DATA**. This is not a live trading application or investment advice.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev:static
```

The frontend listens on port 3000 by default. `VITE_SERVICE_MODE=mock` is the documented default. The application deliberately binds only the mock adapter, so changing an environment variable cannot accidentally enable a real data or broker client.

```sh
pnpm check
pnpm test
pnpm build:static
```

Static production output is `dist/public`. No database, authentication, broker, payment service, external market API, historical ingestion or backend setup is required. Backend files supplied by the starter are unused by these static commands.

## Application

The collapsible left rail follows Clarity → Control → Consistency. Routes: `/`, `/sectors`, `/screening`, `/analysis`, `/orders`, `/discipline`, `/portfolio`, `/diagnostics`, `/research`, `/data`, `/methodology`. Ticker search, desk notifications, responsive mobile navigation and demo-state controls are included.

**Clarity:** Market overview separates Daily/Weekly price location from slope, explains the provisional Long Only permission and shows portfolio, screening and sector summaries. Inspect the four-cell matrix for the exact permission inputs.

**Control:** Sector analysis switches 1/3/6/12-month price returns, SPY excess and rotation history. Stock RS against SPY and sector is separate; unknown mapping remains visible. Screening filters actual candidates by state, sector, event, liquidity, RS and alignment. Evidence dialogs expose pass/fail/unknown reasons and validated lifecycle transitions. Tier 1/Tier 2, three filters and 4PS are distinct. Stock analysis provides four independent chart contexts, standard averages, relevant volume, calendar-year levels, execution references and an indicator registry that never invents proprietary definitions.

**Consistency:** The risk calculator recalculates through the service, displays separate constraints, copies proposed summaries and saves mock proposals. Decision discipline reviews the 16 behavioral source labels with optional notes and timestamps; it is not a stock-quality score or psychological diagnosis. Portfolio expands independent lots and records manual fills, partial/full exits, protective stops, winning-position additions, consideration/skipped notes and proposal cancellation/expiry. Diagnostics filters realized sample trades and distinct excursion/forward metrics. Research compares seeded baseline/experiment records and paths; no optimization runs. Data status inspects mock commits and quality summaries. Methodology makes source-confirmed, provisional and unresolved rules inspectable.

## Try the complete workflow

Inspect the market matrix, then a sector leader. Open Screening and select **All sectors** if needed. Open **GOOGL**, a seeded `BREAKOUT_CONFIRMED` candidate. Review all four charts and choose **Calculate order**. Default 1% risk and ATR × 3 produce a guarded proposal using recorded equity and cash. Save it, review discipline if desired, then open Portfolio → Order proposals → Record mock fill. The mock fill occurs on a later synthetic session, not the breakout bar. Review Positions, journal and Trade diagnostics.

Existing NVDA/MSFT/AAPL positions cannot receive a duplicate initial entry. Use Portfolio → Add lot. Additions require a winning symbol, initial stop at nominal breakeven, no averaging down, available cash and independent lot/symbol risk. Stops cannot be loosened. Nominal risk-free does not remove gap or execution risk.

## Architecture

`client/src/services/contracts.ts` defines `AppServices` and DTOs; `services/index.ts` exposes the mock singleton. Every backend-like component operation goes through this boundary. Only the mock adapter owns browser persistence. TanStack Query owns asynchronous data; Zustand owns UI selections. Trading calculations live in `client/src/domain`. The HTTP shell makes no network calls.

See [the future FastAPI resource map](docs/frontend-service-contract.md), [architecture](architecture.md), [preserved requirements](requirements.md), and [verification](docs/verification.md).

## Demo states and privacy

The EOD snapshot menu selects Fresh, Stale, Empty, Error or Unavailable. Freshness is relative to the fixed synthetic session **2026-12-11**, not the actual market. Stale keeps positions and risk-reducing exits available but blocks new risk. Empty hides collections without erasing the seed. Error/unavailable reject rather than fabricate verified values. Reset demo data restores the original seed.

Mock edits persist in this browser only; storage failures fall back to in-memory state. There is **no production access control**. A private-looking workspace is not authentication. Do not enter sensitive financial information.

## Testing

The suite tests deterministic seeds/clones, market price/slope/permission, same-window RS, unknown mappings/formulas, lifecycle/stages, all 16 labels, sizing/cash/costs/ceilings, multi-lot risk, no averaging down, distinct diagnostics, manual mutations, reminders, persistence and reset. A React Testing Library rendered smoke test follows the complete workflow through manual fill and diagnostics.

The rendered test substitutes only the external canvas chart renderer because jsdom lacks canvas layout. Real chart-context requests and OHLCV are still exercised. Recharts can emit zero-layout warnings in jsdom. No browser visual/canvas acceptance test has been run. Exact final results are recorded in `docs/verification.md`.

## Deliberately incomplete / unresolved

Proprietary Trend Filter, LTI, full Blueprint checklist, unknown abbreviations and ambiguous allocation/entry/compounding rules remain explicit registry entries. Exact original slide/page locators were not provided; references identify the supplied specification rather than inventing citations.

The hypothesis register is seeded and inspectable but read-only. Automated failure detection, alternative historical entry/exit execution, attribution beyond the supplied sample DTOs, sector/RS-regime stability studies, configurable add-on trigger/spacing and a full trailing-stop comparison engine are not implemented. No real backtest, Optuna optimization, data ingestion or broker execution runs.

Manual exits lack intratrade/future paths; those metrics display **Unknown**, not measured zeros. The addition contract has no fee parameter: addition fees are explicitly $0 and entered price is the execution cost basis. Market-slope and volume lookback values are engineering-provisional; a full settings editor is not included. Price returns are not dividend-inclusive total returns.
