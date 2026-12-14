# Lovable Prompt — Phoenix Trading Desk (v2.1)

Create **Phoenix Trading Desk** — a private investment decision-support application for 1–3 users, based on the Sublime Trading / Phoenix long-only trend-following methodology.

Build the **frontend prototype first**. Do not paste or attempt to implement the full backend specification. Implement the product scope, navigation, data views, and interactions below. Keep all backend-like calls behind one typed services layer so a FastAPI backend can be connected later without rewriting UI components.

## Product purpose and workflow

The app supports a repeatable end-of-day workflow:

1. **Clarity:** assess the S&P 500 market regime.
2. **Control:** review sector leadership and relative strength, screen stocks, and maintain a watchlist.
3. **Consistency:** analyze each candidate across four chart screens, calculate proposed orders and risk, manage manually confirmed positions, and review losses/missed upside.

This is a private decision-support tool, not a public SaaS, broker, or automated trading platform. Do not implement paid services, paid data feeds, broker connectivity, live order placement, subscriptions, or multi-tenant infrastructure.

## Core methodology rules

### Long Only and market regime

- MVP is **Long Only**. Bearish, transition/mixed, sideways (only when objectively defined), or unknown conditions block new long entries. They do not automatically liquidate existing positions.
- Use S&P 500 as the broad-market barometer.
- Show two separate observations for both Daily and Weekly timeframes:
  - latest completed close relative to its 200 SMA (`ABOVE`, `BELOW`, `NEAR`, `UNKNOWN`);
  - direction of the 200 SMA (`RISING`, `FALLING`, `FLAT`, `UNKNOWN`).
- Show the source direction matrix: both averages rising = bullish trend environment; both falling = bearish; disagreement = transition. Do not confuse slope direction with price position.
- For the prototype, apply a conservative, clearly labeled provisional Long permission rule: both 200 SMAs rising and price above both averages, with valid/fresh data. Otherwise block new entries and show exact reasons. Treat slope lookback/flat tolerance as configurable demo settings, not as confirmed Sublime parameters.
- Do not label transition as sideways. Show `SIDEWAYS` only if a separate transparent range rule exists; otherwise use `TRANSITION`/`MIXED`.
- Keep market state separate from permissions: `can_scan`, `can_open_long`, `can_add_position`, `can_place_new_entry_order`.

### Clarity / Control / Consistency

Use these three C's to organize the main workflow and navigation:

- **Clarity:** Market Barometer.
- **Control:** Sector Analysis, Relative Strength, Screening Funnel, and chart review.
- **Consistency:** Decision Discipline, Order & Risk, Portfolio, Trade Journal, and Diagnostics.

They are workflow principles, not extra trading indicators.

### Sector Analysis and Relative Strength

This is a required screen, not just a sector-exposure widget.

- Show sector leadership and rotation with performance over 1, 3, 6, and 12 months.
- Compare each sector benchmark with SPY on identical periods.
- Show sector rank, absolute price return, excess return versus SPY, and changes in rank.
- For each stock compare relative strength separately against SPY and its sector benchmark.
- Use a transparent demo formula: `RS excess = stock price return - benchmark price return` over the same window. Optional normalized relative-price lines can start at 100.
- Keep price-return RS separate from dividend-inclusive total-return comparisons.
- RS and sector strength are contextual ranking signals in the prototype, not automatic hard exclusion rules.
- Show the sector/benchmark mapping used. If a sector mapping is unavailable, mark it unknown; do not hide or reject the stock.
- Include a sector-leadership history/rotation view. Add a portfolio review reminder approximately every 12–24 months, but never auto-sell or force a rebalance because of that reminder.
- The presentation lists Materials, Energy, Real Estate, Health Care, Consumer Discretionary, Utilities, Communication Services, Financials, Consumer Staples, and Technology. Treat this as source terminology, not a guarantee of a complete standardized taxonomy.

### Screening: Tier 1 / Tier 2, three filters, and 4PS

Keep these concepts distinct:

- **Tier 1:** broad automated scan (mainly Filter 1).
- **Tier 2:** chart analysis and manual checklist review (Filters 2 and 3).
- The presentation gives indicative funnel sizes of 10,000+ → 50–500 → 10–20. Other Sublime documents give different ranges. Display actual candidate counts; never enforce these as quotas.
- Keep the **3-Filter Funnel** separate from the **4PS state machine**.
- 4PS phases:
  - Phase 1 — Proven History
  - Phase 2 — Prolonged Consolidation
  - Phase 3 — Breakout Confirmation
  - Phase 4 — Uptrend Execution
- Filter 1 shows source-derived criteria: around 1,000,000 shares average daily volume, price above Daily and Weekly 200 SMA, 3–6 month consolidation or ATH breakout, 14-day earnings exclusion, and M&A event risk. Show dollar volume separately. The volume lookback is configurable because the source does not define it precisely.
- Filter 2 checks Monthly/Weekly/Daily alignment.
- Filter 3 shows known quality-review evidence and unresolved criteria.
- Candidate lifecycle: `CANDIDATE → WATCHLIST → SETUP_READY → BREAKOUT_CONFIRMED → ENTRY_ORDER_PENDING → POSITION_OPEN → POSITION_CLOSED`; also support `REJECTED`, `BLOCKED_EVENT_RISK`, `STALE_DATA`, `NOT_ALIGNED`, `EXPIRED`, and `MISSED` with reason codes.
- Candidate counts and states must be inspectable, with explicit pass/fail/unknown reasons. Do not silently hide rejected or unknown candidates.

### Four chart screens and Indicator Registry

Preserve four separate chart contexts:

1. **Monthly Analysis:** trend history, previous calendar year's high/low, long-term consolidation, ATH/price discovery, known support/resistance.
2. **Weekly Analysis:** SMA 20/50/200 where configured, trend direction, support/resistance, proprietary Trend Filter placeholder.
3. **Daily Analysis:** mirror Weekly alignment logic; show SMA 20/50/200 where configured, volume and breakout context.
4. **Daily Execution:** breakout bar, proposed Buy Stop, initial stop, nominal risk-free level, compound/add-on levels, trailing stop.

The sources vary slightly on Weekly SMA 20: keep the registry configurable rather than silently removing it. Show indicator labels from the presentation in an **Indicator Registry** with explicit status:

- Monthly: `H.O.T`, `pyHL`, `ATH`, `55-Day+ BO`, `mPiv9 Levels`, `RNs`.
- Weekly: `w200sma`, `wTF50`, `wPiv11 Levels`, `wPiv4 Levels`.
- Daily: `d200sma`, `dTF50`, `d20sma`, `dwPiv Levels`, `Volume`, `BoS`.

Do not guess what proprietary abbreviations mean. Display `UNKNOWN_DEFINITION` / `NOT_IMPLEMENTED` and an explanation until a real formula is supplied. Do not invent the proprietary Trend Filter, LTI, H.O.T, pyHL, pivot or BoS formulas, or a 0–100 stock Quality Score. The full high-probability stock-selection checklist is not included in the sources.

Use candlestick charts with volume where relevant. Prefer TradingView Lightweight Charts if available; otherwise isolate the chart implementation behind reusable components. Do not require a paid charting license. Show clearly labeled seeded demo OHLCV data, never live-market claims.

### Decision Discipline — 16 behavioral biases

The presentation lists 16 behavioral biases. These are **not 16 stock quality criteria** and must not be used to calculate a stock score. Add a separate, lightweight Decision Discipline checklist with these source labels:

1. Overconfidence
2. Fear of Regret
3. Herd Follower / Herd Following
4. Disposition Effect
5. Loss Aversion
6. Benchmark Focus
7. Mental Accounting
8. Status Quo Bias
9. Optimism Bias
10. Pattern Bias
11. Consolidated View
12. Risk Aversion
13. Newness Bias
14. Controlling
15. Overtrading
16. Instinctive Decisions

Use brief reflective prompts and optional notes before trade confirmation or in post-trade review. Do not claim to diagnose the user's psychology and do not use this checklist as a hard screening filter.

### Entry, stops, sizing, compounding, and exits

- Entry: proposed Buy Stop above the high of a completed breakout bar; it cannot fill on that bar. Show the buffer and expiry. The video's “10–20% above/below entry bar” phrase is ambiguous: do not implement it literally.
- Stop alternatives: `ATR × 3`, `ATR × 4`, and `Donchian 20 Low`. Show the selected method on every proposal/trade; do not claim one universal canonical formula.
- Trailing-stop variants may be compared independently: Donchian 20 Low one close, Donchian 20 Low two closes, ATR variants, SMA 20.
- Position sizing: 1% equity default, 2% per-position ceiling by default. Display risk budget, stop distance, costs/slippage, shares, available cash, and binding constraint.
- Track separately: per-lot initial risk, total symbol risk including additions, portfolio open risk, gross exposure, cash utilization, sector exposure, and correlated-group exposure.
- Cash equities only, no leverage. Do not interpret the source's 20% CFD/spread-betting maximum exposure as portfolio open risk.
- The presentation also shows `risk per day 4–8%` and `maximum risk allocation 10–20%`, but does not define their calculation. Show these as unresolved source values in a Methodology Decisions panel; do not enforce them as limits.
- Add only to a winning position after the initial lot's stop is moved to nominal breakeven/risk-free. Never average down. Support multiple independent additions; do not hard-code a fixed count or schedule. Exact add-on trigger/spacing remains configurable and unconfirmed.
- “Risk-free” is nominal only; gap and execution risk remain.
- Proposed orders are not broker-confirmed orders. User manually records fills, fees and notes. No live order placement.

## Required application screens

Build a polished, desktop-first financial workstation with collapsible left navigation, compact top bar, data-freshness indicator, responsive tablet/mobile behavior, neutral backgrounds, strong hierarchy, readable dense tables, and restrained status colors.

### 1. Overview / Market Barometer — Clarity

- Market state, Daily/Weekly 200 SMA direction and price position separately.
- Four-cell slope-direction matrix and provisional Long Only permission.
- Explain why new entries are allowed/blocked.
- Summary cards: sector leaders, screening candidates, watchlist setups, pending proposals, open positions, total open risk, gross exposure.
- Recent events, last completed session and data freshness.

### 2. Sector Analysis & Relative Strength — Control

- Sector performance/ranking for 1/3/6/12 months, SPY comparison and excess return.
- Sector leadership rotation over time, including rank changes.
- Per-stock RS against SPY and sector benchmark.
- Filter sector leaders/laggards and open their candidate lists.
- Clearly show benchmark mapping and unknown mappings.
- Distinguish sector leadership from portfolio sector exposure.

### 3. Screening Funnel — Control

- Show Tier 1 → Tier 2 and Filter 1 → Filter 2 → Filter 3, while keeping 4PS separate.
- Actual counts, not fixed count targets.
- Candidate table: ticker, sector/industry, price, share volume, dollar volume, Daily/Weekly 200 SMA location and direction, Monthly/Weekly/Daily alignment, RS vs SPY/sector, 4PS phase, earnings/event risk and lifecycle state.
- Filters by state, sector, RS, event risk, liquidity and timeframe alignment.
- Detailed pass/fail/unknown reasons and candidate transition history.

### 4. Stock Analysis — four chart screens

- Monthly Analysis, Weekly Analysis, Daily Analysis, Daily Execution.
- Shared selected ticker and synchronized navigation; do not force all screens into one chart.
- Candles, volume, configured moving averages, prior-year levels, known pivots/support/resistance, breakout level, entry/stop/trailing stop/add-on levels.
- Indicator Registry side panel with formula/status/source for each item.
- Evidence panel with sector context, RS, filters, 4PS phase and missing rules.

### 5. Order & Risk Calculator — Consistency

- Candidate selector, account equity, entry buffer, stop method, stop distance, risk percent and execution-cost assumptions.
- Update proposed Buy Stop, stop, risk budget, shares, position value and aggregate risk immediately.
- Show cash, per-position, symbol, portfolio, sector and exposure checks separately.
- Show unresolved daily-risk and maximum-allocation source values as informational only.
- Copy proposed order summary; never place an order.

### 6. Decision Discipline — Consistency

- The 16 behavioral-bias prompts as a separate checklist.
- Record reviewed/not-reviewed, optional note and timestamp for each review.
- Show reminders without blocking ordinary chart browsing or fabricating psychological assessments.

### 7. Portfolio & Trade Journal — Consistency

- Positions grouped by ticker with separate `PositionLot` rows for initial entry and every addition.
- Show shares, cost, market value, realized/unrealized P&L, R multiple, initial risk, current stop, stop method and sector exposure.
- Manual mock actions: record fill, partial/full exit, fees/slippage, notes, cancel/expire proposal, mark addition considered/skipped.
- Proposed orders shown separately from confirmed fills.
- Timeline of signal, proposal, fill, stop changes, additions and exit.
- Portfolio-cycle review reminder around 12–24 months; no automatic forced rebalance.

### 8. Trade Diagnostics — loss and missed-upside analysis

- Filters by date, market regime, sector, sector leadership, RS bucket, setup, stop/exit method and strategy version.
- Show realized P&L/R, MAE/MFE, MAE_R/MFE_R, exit efficiency, profit giveback and post-exit favorable movement over configurable 5/10/20-session horizons.
- Loss attribution by regime, MTF alignment, sector/industry, sector/stock RS, base duration, breakout characteristics, liquidity, event risk, gap, stop method, exit reason and initial/add-on lot.
- Detect/review false breakouts, early exits, profit giveback, missed entries, missed re-entries, missed additions, over-filtered candidates and execution drag.
- Compare alternative entry/exit rules on the same historical path as a retrospective shadow analysis, never as guaranteed capturable profit.
- Show sample count, observation period, universe, data commit and strategy version.
- Structured hypothesis register: observed failure, affected trades, proposed rule, expected benefit/trade-off, backtest/out-of-sample result, decision.

### 9. Research Lab / Backtests

- Baseline and experiment runs separately.
- Equity/drawdown curves, annual/monthly returns, benchmark comparison, CAGR, max drawdown, Sharpe/Sortino, Calmar, profit factor, expectancy, win rate, average/median R, exposure, turnover and trade count.
- Show development, walk-forward and out-of-sample periods distinctly.
- Show Optuna trials as seeded mock research records only; do not pretend real optimization ran.
- Compare strategy variants and show sensitivity/stability, including sector/RS regimes.

### 10. Data & System Status

- Initial historical backfill, last EOD ingestion, last available session, updated/failed/stale symbols.
- New rows, unchanged rows, corrected rows and quality warnings.
- Git-like data commit history: commit ID, timestamp, parent, changed files/symbols, added bars, correction patches and source.
- Represent the real architecture accurately: canonical compressed Parquet, DuckDB analytics, PostgreSQL manifests/metadata; no full data copies per commit.
- This frontend uses mock commit summaries only; no actual ingestion in this task.

### 11. Methodology Decisions / Source Registry

- A table of source-confirmed, engineering-provisional, and unresolved rules.
- Explicit unresolved entries for proprietary Trend Filter, LTI, full Blueprint stock checklist, unknown indicator abbreviations, slope lookback/flat tolerance, 10–20% entry phrase, initial/trailing stop variants, compound trigger, `risk per day 4–8%`, `maximum risk allocation 10–20%`, and 20% CFD/spread-betting exposure mapping.
- Show source references (presentation slide/page) and implementation status.

## Mock data and interaction requirements

- Entire app must work without a real backend, external API or paid service.
- Seed deterministic, internally consistent synthetic data: S&P 500 state, sector performance and rank history, 8–12 candidates, RS against SPY/sector, at least 3 open positions with multiple lots, closed winning/losing trades, bias-review entries, data commits, screening runs and backtest/diagnostic results.
- Clearly label all sample charts, quotes, metrics and returns `DEMO DATA` / `SAMPLE`; never present them as live observations or actual strategy performance.
- Make key workflows interactive: inspect market matrix, sector leaders, open candidate details, switch four chart screens, inspect indicator status, progress candidate states, calculate order, complete discipline review, record mock fill/exit/addition, filter diagnostics, compare backtests and inspect data commits.
- Persist mock edits locally if convenient, only inside the mock adapter. Provide “Reset demo data”.
- Provide loading, empty, stale, error and unavailable states.

## Frontend architecture — mandatory

Use React + TypeScript. Prefer Vite, Tailwind CSS, shadcn/ui, TanStack Query, Zustand, and Vitest.

**Centralize every backend-like call in one typed services layer.** Components must never call `fetch`, `axios`, Supabase, browser storage, or a market-data provider directly.

Suggested structure:

```text
src/
  app/
  components/
  features/
    market/
    sectors/
    screening/
    charts/
    indicators/
    decision-discipline/
    orders/
    portfolio/
    diagnostics/
    research/
    data-status/
    methodology-decisions/
  services/
    contracts.ts
    index.ts
    mock/
    http/                 # future adapter shell only; no calls yet
  hooks/
  stores/                 # UI state only
  domain/                 # pure calculations and formatting
  test/
```

- Define a typed `AppServices` interface for market state/matrix, sector strength/rotation, relative strength, indicator registry, screening/candidates, charts, order proposals, portfolio/positions/trades, discipline reviews, diagnostics, backtests, methodology decisions and data commits/quality.
- Implement `MockAppServices` fully with async signatures compatible with a future HTTP client.
- Default to `VITE_SERVICE_MODE=mock`; do not make real network calls.
- TanStack Query owns server-like state. Zustand stores only UI state (selected ticker, active tab, chart preferences, temporary selections).
- Keep position sizing, market permission, RS calculation, sector ranking, risk aggregation and diagnostic calculations in pure typed domain functions.
- Keep API DTOs separate from UI components. Add `docs/frontend-service-contract.md` mapping mock methods to future FastAPI resources.
- No Supabase, Firebase, authentication, payment services, cloud functions, Redis, Celery, or paid dependency in this Lovable frontend task.

## Testing and quality

Add tests using Vitest and React Testing Library (or existing project equivalents). At minimum test:

- deterministic mock services and stable demo seed;
- Daily/Weekly 200 SMA price-position and slope matrix;
- Long Only blocking for bearish/transition/sideways/unknown states;
- sector excess-return/RS calculations on identical periods;
- unknown sector/benchmark mapping stays visible and does not silently pass;
- candidate lifecycle and Tier 1/Tier 2 stages without fixed quotas;
- all 16 behavioral biases are separate from stock-quality scoring;
- unknown proprietary indicators never appear as passed;
- position sizing, 1% default, 2% ceiling, cash cap, costs/slippage;
- multi-lot risk aggregation and no averaging down;
- MAE/MFE, realized R and post-exit metrics are distinct;
- mock fill/exit/addition updates positions and journal;
- sector review reminder does not auto-liquidate positions;
- reset demo data restores deterministic initial state.

Add an end-to-end smoke test: Overview → inspect market matrix → Sector Analysis → choose sector leader → Screening → open candidate → inspect four chart screens → calculate order → complete Decision Discipline review → record mock fill → review Portfolio → inspect Trade Diagnostics.

## Delivery expectations

1. Build the complete interactive frontend with coherent navigation and polished design.
2. Ensure every screen uses consistent, clearly labeled demo data and working interactions.
3. Ensure all backend-like calls go through `AppServices` and the app runs with mock mode only.
4. Add and run tests; report the exact command and results.
5. Add README instructions and `docs/frontend-service-contract.md`.
6. Do not implement FastAPI, PostgreSQL, Parquet ingestion, DuckDB jobs, real yfinance downloads, Optuna execution, or broker integration in this Lovable task. Those belong to later backend phases.
7. Report incomplete interactions honestly; do not call static placeholders fully implemented.

Prioritize a coherent, testable frontend and stable service boundaries over a large number of superficial screens.
