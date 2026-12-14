import type {
  AppServices,
  Candidate,
  CandidateState,
  ChartContext,
  ChartData,
  DataStatus,
  DemoCondition,
  Diagnostics,
  DisciplineReview,
  Market,
  OrderInputs,
  Portfolio,
  PositionLot,
  Proposal,
  Trade,
} from "../contracts";
import {
  aggregateRisk,
  canAddPosition,
  canTransition,
  diagnosticMetrics,
  marketPermissions,
  sizePosition,
} from "../../domain";
import {
  clearStoredState,
  browserStorage,
  readStoredState,
  storeState,
  type MockStorage,
} from "./persistence";
import {
  clone,
  DEMO_FILL_SESSION,
  DEMO_NOW,
  DEMO_SESSION,
  seedBacktests,
  seedChart,
  seedDataStatus,
  seedDiagnostics,
  seedIndicators,
  seedMarket,
  seedMethodology,
  seedSectors,
  seedState,
  type MockState,
} from "./seed";

export interface MockServiceOptions {
  persist?: boolean;
  storage?: MockStorage | null;
  latencyMs?: number;
}
export class MockServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(`${code}: ${message}`);
    this.name = "MockServiceError";
  }
}
const failure = (code: string, message: string): never => {
  throw new MockServiceError(code, message);
};
const requireNumber = (value: number, label: string, positive = true) => {
  if (!Number.isFinite(value) || (positive ? value <= 0 : value < 0))
    failure(
      "INVALID_INPUT",
      `${label} must be ${positive ? "positive" : "nonnegative"} and finite.`
    );
};
const cleanNote = (note: string) => {
  if (typeof note !== "string" || note.length > 20000)
    failure("INVALID_NOTE", "Notes must be text up to 20,000 characters.");
  return note.trim();
};
const cashCost = (p: Proposal) =>
  p.shares * (p.entry + p.inputs.entrySlippagePerShare) + p.inputs.entryFee;

/** Local simulation only. No method submits, routes or calls an external order/data API. */
export class MockAppServices implements AppServices {
  private state: MockState;
  private condition: DemoCondition = "fresh";
  private readonly storage: MockStorage | null;
  private readonly latencyMs: number;

  constructor(options: MockServiceOptions = {}) {
    this.storage =
      options.persist === false
        ? null
        : options.storage === undefined
          ? browserStorage()
          : options.storage;
    this.latencyMs = Math.max(0, Math.min(1000, options.latencyMs ?? 0));
    this.state = readStoredState(this.storage, seedState());
  }
  private async ready(mutation = false): Promise<void> {
    if (this.latencyMs)
      await new Promise<void>(resolve => setTimeout(resolve, this.latencyMs));
    else await Promise.resolve();
    if (this.condition === "error")
      failure(
        "DEMO_ERROR",
        "Synthetic service error. Select Fresh or Reset demo to recover."
      );
    if (this.condition === "unavailable")
      failure(
        "DEMO_UNAVAILABLE",
        "Synthetic source is unavailable. No remembered value is represented as verified."
      );
    if (mutation && this.condition === "empty")
      failure(
        "DEMO_EMPTY",
        "This empty view is read-only; switch to Fresh to restore the preserved seed."
      );
  }
  private mutate<T>(operation: (draft: MockState) => T): T {
    const draft = clone(this.state);
    const result = operation(draft);
    this.state = draft;
    storeState(this.storage, this.state);
    return clone(result);
  }
  private id(draft: MockState, prefix: string): string {
    return `${prefix}-${++draft.sequence}`;
  }
  private journal(
    draft: MockState,
    ticker: string,
    action: string,
    detail: string
  ): void {
    draft.portfolio.journal.unshift({
      id: this.id(draft, "journal"),
      date: DEMO_FILL_SESSION,
      ticker,
      action,
      detail,
    });
  }
  private candidate(draft: MockState, ticker: string): Candidate {
    return (
      draft.candidates.find(c => c.ticker === ticker) ??
      failure(
        "UNKNOWN_CANDIDATE",
        `${ticker} is not in the 10-symbol demo universe.`
      )
    );
  }
  private currentMarket(): Market {
    const market = seedMarket();
    market.fresh = this.condition !== "stale";
    if (this.condition === "empty") {
      market.valid = false;
      market.fresh = false;
      market.observations = [];
      market.regime = "UNKNOWN";
      market.events = [];
    }
    market.permissions = marketPermissions(market);
    return market;
  }
  private entryPermission(): void {
    const p = this.currentMarket().permissions;
    if (!p.can_place_new_entry_order || !p.can_open_long)
      failure("MARKET_BLOCKED", p.reasons.join(" "));
  }
  private eligibility(candidate: Candidate): string[] {
    const reasons: string[] = [];
    if (
      candidate.eventRisk !== "CLEAR" ||
      candidate.earningsDays === null ||
      candidate.earningsDays < 14
    )
      reasons.push(
        "EVENT_RISK: earnings/M&A must be clear and the calendar known outside 14 days."
      );
    if (candidate.alignment !== "ALIGNED")
      reasons.push("NOT_ALIGNED: Monthly/Weekly/Daily review must be aligned.");
    if (
      candidate.dailyPosition !== "ABOVE" ||
      candidate.weeklyPosition !== "ABOVE" ||
      candidate.dailySlope !== "RISING" ||
      candidate.weeklySlope !== "RISING"
    )
      reasons.push(
        "STOCK_TREND: both stock prices must be above rising 200 SMAs."
      );
    for (const item of candidate.evidence) {
      if (item.filter === 1 && item.status !== "PASS")
        reasons.push(`${item.status}_FILTER1: ${item.label} — ${item.reason}`);
      if (item.filter === 3 && item.status === "FAIL")
        reasons.push(`FAIL_FILTER3: ${item.label} — ${item.reason}`);
    }
    return reasons;
  }
  private changeState(
    draft: MockState,
    candidate: Candidate,
    state: CandidateState,
    reason: string
  ): void {
    if (!canTransition(candidate.state, state))
      failure(
        "INVALID_TRANSITION",
        `${candidate.state} → ${state} is not an allowed lifecycle transition.`
      );
    candidate.state = state;
    candidate.phase =
      state === "POSITION_OPEN"
        ? 4
        : state === "BREAKOUT_CONFIRMED" || state === "ENTRY_ORDER_PENDING"
          ? 3
          : state === "SETUP_READY"
            ? 2
            : candidate.phase;
    candidate.history.push({ date: DEMO_FILL_SESSION, state, reason });
    this.journal(draft, candidate.ticker, state, reason);
  }
  private pending(draft: MockState, exclude?: string): Proposal[] {
    return draft.proposals.filter(
      p => p.status === "PROPOSED" && p.id !== exclude
    );
  }
  private freeCash(draft: MockState, exclude?: string): number {
    return Math.max(
      0,
      draft.portfolio.cash -
        this.pending(draft, exclude).reduce((sum, p) => sum + cashCost(p), 0)
    );
  }
  private exposureGuard(
    draft: MockState,
    ticker: string,
    value: number,
    risk: number,
    exclude?: string
  ): void {
    const pending = this.pending(draft, exclude);
    const reserved = pending.reduce((sum, p) => sum + cashCost(p), 0);
    const gross = aggregateRisk(
      draft.portfolio.lots,
      draft.portfolio.equity
    ).grossExposure;
    if (gross + reserved + value > draft.portfolio.equity + 0.000001)
      failure(
        "EXPOSURE_CAP",
        "Gross cash-equity exposure plus pending orders may not exceed equity; no leverage."
      );
    const symbolRisk =
      draft.portfolio.lots
        .filter(l => l.ticker === ticker)
        .reduce((sum, l) => sum + Math.max(0, l.entry - l.stop) * l.shares, 0) +
      pending
        .filter(p => p.ticker === ticker)
        .reduce((sum, p) => sum + p.actualRisk, 0);
    if (symbolRisk + risk > draft.portfolio.equity * 0.02 + 0.000001)
      failure(
        "SYMBOL_RISK_CAP",
        "Total symbol open risk including independent lots and proposed orders exceeds the 2% equity ceiling."
      );
  }
  private buildProposal(inputs: OrderInputs, draft: MockState): Proposal {
    const candidate = this.candidate(draft, inputs.ticker);
    const effectiveInputs = {
      ...inputs,
      riskPercent: inputs.riskPercent ?? 1,
      equity: Math.min(inputs.equity, draft.portfolio.equity),
      cash: Math.min(inputs.cash, this.freeCash(draft)),
    };
    const sizing = sizePosition(effectiveInputs, candidate);
    const permissions = this.currentMarket().permissions;
    const reasons = this.eligibility(candidate);
    const existing = draft.portfolio.lots.some(
      l => l.ticker === candidate.ticker
    );
    const pending = this.pending(draft).some(
      p => p.ticker === candidate.ticker
    );
    const exposure = aggregateRisk(
      draft.portfolio.lots,
      draft.portfolio.equity
    );
    const cost =
      sizing.shares *
        (sizing.entry + effectiveInputs.entrySlippagePerShare) +
      effectiveInputs.entryFee;
    const symbolRisk = draft.portfolio.lots
      .filter(l => l.ticker === candidate.ticker)
      .reduce((sum, l) => sum + Math.max(0, l.entry - l.stop) * l.shares, 0);
    return {
      id: "preview",
      ticker: candidate.ticker,
      inputs: effectiveInputs,
      ...sizing,
      expiry: "2026-12-18",
      status: "PROPOSED",
      createdAt: DEMO_NOW,
      checks: [
        {
          name: "Market permission",
          status: permissions.can_place_new_entry_order ? "PASS" : "BLOCKED",
          detail:
            permissions.reasons.join(" ") ||
            "Both completed market closes above rising 200 SMAs; fresh within demo snapshot.",
        },
        {
          name: "Lifecycle / initial entry",
          status:
            candidate.state === "BREAKOUT_CONFIRMED" && !existing && !pending
              ? "PASS"
              : "BLOCKED",
          detail: existing
            ? "Existing symbol: use guarded independent addition, not a second initial entry."
            : pending
              ? "A proposal already reserves this symbol."
              : `Requires BREAKOUT_CONFIRMED; current state ${candidate.state}.`,
        },
        {
          name: "Known evidence / event risk",
          status: reasons.length ? "BLOCKED" : "PASS",
          detail:
            reasons.join(" ") ||
            "Known Filter 1 / alignment checks pass. Unresolved proprietary Filter 3 remains UNKNOWN, never PASS.",
        },
        {
          name: "Risk budget",
          status:
            sizing.shares > 0 &&
            sizing.actualRisk <= sizing.riskBudget + 0.000001 &&
            inputs.equity <= draft.portfolio.equity
              ? "PASS"
              : "BLOCKED",
          detail: `${effectiveInputs.riskPercent}% equity; 1% default / 2% ceiling. Round-trip fee estimate and entry slippage included. Equity cannot exceed recorded account equity.`,
        },
        {
          name: "Available cash",
          status:
            sizing.shares > 0 && cost <= this.freeCash(draft) + 0.000001
              ? "PASS"
              : "BLOCKED",
          detail: `$${this.freeCash(draft).toFixed(2)} after pending reservations; estimated entry debit $${cost.toFixed(2)}. Cash input capped to recorded availability.`,
        },
        {
          name: "Symbol risk",
          status:
            symbolRisk + sizing.actualRisk <= draft.portfolio.equity * 0.02
              ? "PASS"
              : "BLOCKED",
          detail: `Existing + proposed nominal stop risk $${(symbolRisk + sizing.actualRisk).toFixed(2)}; 2% ceiling $${(draft.portfolio.equity * 0.02).toFixed(2)}.`,
        },
        {
          name: "Gross exposure / no leverage",
          status:
            exposure.grossExposure +
              this.pending(draft).reduce((sum, p) => sum + cashCost(p), 0) +
              cost <=
            draft.portfolio.equity + 0.000001
              ? "PASS"
              : "BLOCKED",
          detail: `Current gross ${exposure.grossExposurePercent.toFixed(2)}%; pending cash reserved separately.`,
        },
        {
          name: "Sector / correlated-group exposure",
          status: "INFO",
          detail: `Current ${candidate.sector} market value $${(exposure.sectorExposure[candidate.sector] ?? 0).toFixed(2)}. Context only; no invented source sector/group cap.`,
        },
        {
          name: "Unresolved quality / allocation rules",
          status: "INFO",
          detail:
            "Full Blueprint, proprietary filters, risk per day 4–8%, maximum risk allocation 10–20% and add-on spacing are unresolved; not silently enforced.",
        },
        {
          name: "No same-bar fill",
          status: "INFO",
          detail: `Completed breakout reference ${DEMO_SESSION}; manual fills are simulated only on subsequent demo session ${DEMO_FILL_SESSION}. Buy Stop is breakout high + absolute-dollar buffer, not literal 10–20%.`,
        },
      ],
    };
  }

  async getMarket(): Promise<Market> {
    await this.ready();
    return clone(this.currentMarket());
  }
  async getSectors() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : seedSectors());
  }
  async getCandidates() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : this.state.candidates);
  }
  async getChart(ticker: string, context: ChartContext): Promise<ChartData> {
    await this.ready();
    if (
      ![
        "Monthly Analysis",
        "Weekly Analysis",
        "Daily Analysis",
        "Daily Execution",
      ].includes(context)
    )
      failure("INVALID_CHART_CONTEXT", context);
    const data = seedChart(ticker, context);
    if (this.condition === "empty")
      return { ...data, bars: [], previousYearHigh: 0, previousYearLow: 0 };
    if (this.condition === "stale")
      data.source += " STALE DEMO SNAPSHOT — new entries blocked.";
    return clone(data);
  }
  async getIndicators() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : seedIndicators());
  }
  async getPortfolio(): Promise<Portfolio> {
    await this.ready();
    const p = clone(this.state.portfolio);
    return this.condition === "empty"
      ? { ...p, cash: p.equity, lots: [], trades: [], journal: [] }
      : p;
  }
  async getProposals() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : this.state.proposals);
  }
  async calculateProposal(inputs: OrderInputs): Promise<Proposal> {
    await this.ready(true);
    return clone(this.buildProposal(inputs, this.state));
  }
  async saveProposal(inputs: OrderInputs): Promise<Proposal> {
    await this.ready(true);
    return this.mutate(draft => {
      this.entryPermission();
      const proposal = this.buildProposal(inputs, draft);
      const blocked = proposal.checks.filter(c => c.status === "BLOCKED");
      if (blocked.length)
        failure(
          "PROPOSAL_BLOCKED",
          blocked.map(c => `${c.name}: ${c.detail}`).join(" ")
        );
      this.exposureGuard(
        draft,
        proposal.ticker,
        cashCost(proposal),
        proposal.actualRisk
      );
      proposal.id = this.id(draft, "proposal");
      draft.proposals.push(proposal);
      this.changeState(
        draft,
        this.candidate(draft, inputs.ticker),
        "ENTRY_ORDER_PENDING",
        `PROPOSAL_SAVED: ${proposal.id}, ${proposal.shares} shares; manual mock confirmation only.`
      );
      return proposal;
    });
  }
  async updateProposal(
    id: string,
    status: "CANCELLED" | "EXPIRED"
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      if (!["CANCELLED", "EXPIRED"].includes(status))
        failure(
          "INVALID_PROPOSAL_STATUS",
          "Only pending proposal cancellation or expiry is supported."
        );
      const proposal =
        draft.proposals.find(p => p.id === id) ??
        failure("UNKNOWN_PROPOSAL", id);
      if (proposal.status !== "PROPOSED")
        failure(
          "PROPOSAL_NOT_PENDING",
          `Cannot change a ${proposal.status} proposal.`
        );
      proposal.status = status;
      const candidate = this.candidate(draft, proposal.ticker);
      if (candidate.state === "ENTRY_ORDER_PENDING")
        this.changeState(
          draft,
          candidate,
          status === "EXPIRED" ? "EXPIRED" : "BREAKOUT_CONFIRMED",
          `${status}: pending proposal ${id}; cash reservation released.`
        );
      else
        this.journal(
          draft,
          proposal.ticker,
          status,
          `Proposal ${id}; cash reservation released.`
        );
    });
  }
  async transitionCandidate(
    ticker: string,
    state: CandidateState,
    reason: string
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      const candidate = this.candidate(draft, ticker),
        note = cleanNote(reason);
      if (!note)
        failure(
          "REASON_REQUIRED",
          "Every lifecycle change requires explicit evidence / reason."
        );
      if (
        ["POSITION_OPEN", "POSITION_CLOSED", "ENTRY_ORDER_PENDING"].includes(
          state
        )
      )
        failure(
          "ACTION_REQUIRED",
          "Use saveProposal, recordFill or recordExit to establish this state."
        );
      if (candidate.state === "ENTRY_ORDER_PENDING")
        failure(
          "PENDING_PROPOSAL",
          "Cancel or expire the pending proposal before manually changing lifecycle."
        );
      if (state === "SETUP_READY" || state === "BREAKOUT_CONFIRMED") {
        const reasons = this.eligibility(candidate);
        if (reasons.length) failure("EVIDENCE_BLOCKED", reasons.join(" "));
      }
      this.changeState(draft, candidate, state, `MANUAL_REVIEW: ${note}`);
    });
  }
  async recordFill(
    proposalId: string,
    price: number,
    fees: number,
    note: string
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      this.entryPermission();
      requireNumber(price, "Fill price");
      requireNumber(fees, "Actual entry fees", false);
      const text = cleanNote(note),
        p =
          draft.proposals.find(p => p.id === proposalId) ??
          failure("UNKNOWN_PROPOSAL", proposalId);
      if (p.status !== "PROPOSED")
        failure("PROPOSAL_NOT_PENDING", `Cannot fill a ${p.status} proposal.`);
      if (DEMO_FILL_SESSION <= DEMO_SESSION)
        failure(
          "SAME_BAR_FILL",
          "Entry cannot fill on its completed breakout bar."
        );
      if (p.expiry < DEMO_FILL_SESSION)
        failure("PROPOSAL_EXPIRED", "Expiry precedes the mock fill session.");
      if (price < p.entry)
        failure(
          "BUY_STOP_NOT_TRIGGERED",
          "Recorded fill must be at or above the proposed Buy Stop."
        );
      const candidate = this.candidate(draft, p.ticker);
      if (candidate.state !== "ENTRY_ORDER_PENDING")
        failure("LIFECYCLE_BLOCKED", "Fill requires a pending candidate.");
      const reasons = this.eligibility(candidate);
      if (reasons.length) failure("EVIDENCE_BLOCKED", reasons.join(" "));
      if (draft.portfolio.lots.some(l => l.ticker === p.ticker))
        failure(
          "EXISTING_SYMBOL",
          "Use independent additions rather than a duplicate initial fill."
        );
      const debit = p.shares * price + fees,
        risk =
          p.shares *
            (price -
              p.stop +
              p.inputs.exitSlippagePerShare) +
          fees +
          p.inputs.exitFee;
      if (!p.shares || risk > p.riskBudget + 0.000001)
        failure(
          "FILL_RISK_CAP",
          "Actual price/fees exceed proposal risk budget; recalculate rather than over-risk."
        );
      if (debit > this.freeCash(draft, p.id) + 0.000001)
        failure(
          "CASH_CAP",
          "Actual debit exceeds cash after other pending reservations."
        );
      this.exposureGuard(draft, p.ticker, debit, risk, p.id);
      const lot: PositionLot = {
        id: this.id(draft, "lot"),
        ticker: p.ticker,
        kind: "INITIAL",
        shares: p.shares,
        entry: price,
        marketPrice: price,
        stop: p.stop,
        initialRisk: risk,
        stopMethod: p.inputs.stopMethod,
        entryDate: DEMO_FILL_SESSION,
        fees,
        note: text,
        sector: candidate.sector,
        correlatedGroup:
          candidate.sector === "Technology" ||
          candidate.sector === "Communication Services"
            ? "US mega-cap growth"
            : candidate.sector,
      };
      // No mark-to-market jump to a quote from before this subsequent-session fill.
      draft.portfolio.cash -= debit;
      draft.portfolio.equity -= fees;
      draft.portfolio.lots.push(lot);
      p.status = "FILLED";
      this.changeState(
        draft,
        candidate,
        "POSITION_OPEN",
        `MOCK_FILL: ${p.id}, ${p.shares} @ $${price.toFixed(2)}, actual fees $${fees.toFixed(2)}, entry slippage $${(price - p.entry).toFixed(2)}/share. ${text}`
      );
    });
  }
  async recordExit(
    lotId: string,
    shares: number,
    price: number,
    fees: number,
    note: string
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      requireNumber(shares, "Exit shares");
      requireNumber(price, "Exit price");
      requireNumber(fees, "Exit fees", false);
      if (!Number.isInteger(shares))
        failure("WHOLE_SHARES", "Cash equity shares must be integers.");
      const text = cleanNote(note),
        lot =
          draft.portfolio.lots.find(l => l.id === lotId) ??
          failure("UNKNOWN_LOT", lotId);
      if (shares > lot.shares)
        failure(
          "EXIT_SHARES",
          "Partial/full exit cannot exceed remaining lot shares."
        );
      const proportion = shares / lot.shares,
        entryFees = lot.fees * proportion,
        totalFees = entryFees + fees;
      const pnl = (price - lot.entry) * shares - totalFees,
        initialRisk = lot.initialRisk * proportion;
      const trade: Trade = {
        id: this.id(draft, "trade"),
        ticker: lot.ticker,
        lotKind: lot.kind,
        shares,
        entry: lot.entry,
        exit: price,
        fees: totalFees,
        initialRisk,
        pnl,
        r: initialRisk > 0 ? pnl / initialRisk : 0,
        date: DEMO_FILL_SESSION,
        sector: lot.sector,
        regime: this.currentMarket().regime,
        stopMethod: lot.stopMethod,
        reason:
          shares === lot.shares ? "MANUAL_FULL_EXIT" : "MANUAL_PARTIAL_EXIT",
        mae: 0,
        mfe: Math.max(
          0,
          (Math.max(price, lot.marketPrice) - lot.entry) * shares
        ),
        postExit: { 5: 0, 10: 0, 20: 0 },
        note: `${text}${text ? " · " : ""}MAE/path and forward horizons not observed: zero placeholders, not verified zero excursions.`,
      };
      draft.portfolio.cash += shares * price - fees;
      if (draft.portfolio.cash < 0)
        failure("EXIT_FEE_CASH_CAP", "Exit costs exceed proceeds plus cash.");
      draft.portfolio.equity += (price - lot.marketPrice) * shares - fees;
      if (draft.portfolio.equity <= 0)
        failure("INVALID_EQUITY", "Exit would invalidate recorded equity.");
      draft.portfolio.trades.unshift(trade);
      if (shares === lot.shares)
        draft.portfolio.lots = draft.portfolio.lots.filter(
          l => l.id !== lot.id
        );
      else {
        lot.shares -= shares;
        lot.initialRisk -= initialRisk;
        lot.fees -= entryFees;
      }
      this.journal(
        draft,
        lot.ticker,
        trade.reason,
        `${shares} @ $${price.toFixed(2)}; actual exit fees $${fees.toFixed(2)}; allocated entry fees $${entryFees.toFixed(2)}; realized P&L $${pnl.toFixed(2)}. ${text}`
      );
      const candidate = this.candidate(draft, lot.ticker);
      if (
        !draft.portfolio.lots.some(l => l.ticker === lot.ticker) &&
        candidate.state === "POSITION_OPEN"
      )
        this.changeState(
          draft,
          candidate,
          "POSITION_CLOSED",
          "ALL_LOTS_CLOSED: all independent symbol lots manually exited."
        );
    });
  }
  async recordAddition(
    ticker: string,
    shares: number,
    price: number,
    stop: number,
    note: string
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      this.entryPermission();
      requireNumber(shares, "Addition shares");
      requireNumber(price, "Addition price");
      requireNumber(stop, "Addition stop");
      if (!Number.isInteger(shares))
        failure("WHOLE_SHARES", "Addition shares must be integers.");
      const text = cleanNote(note),
        candidate = this.candidate(draft, ticker),
        lots = draft.portfolio.lots.filter(l => l.ticker === ticker);
      const permission = canAddPosition(lots, this.currentMarket().permissions);
      if (!permission.allowed)
        failure("ADDITION_BLOCKED", permission.reasons.join(" "));
      if (candidate.state !== "POSITION_OPEN")
        failure(
          "LIFECYCLE_BLOCKED",
          "Addition requires a confirmed open position."
        );
      if (candidate.eventRisk !== "CLEAR")
        failure("EVENT_RISK", "Known/unknown event risk blocks additions.");
      const latestEntry = Math.max(...lots.map(l => l.entry));
      if (price <= latestEntry)
        failure(
          "AVERAGING_DOWN",
          "Each independent addition must be above every existing lot entry; never average down."
        );
      if (stop >= price)
        failure("INVALID_STOP", "Addition stop must be below its entry.");
      const risk = shares * (price - stop),
        debit = shares * price;
      if (risk > draft.portfolio.equity * 0.01 + 0.000001)
        failure(
          "ADDITION_RISK_CAP",
          "Manual additions use the 1% default per-lot budget and 2% aggregate symbol ceiling."
        );
      if (debit > this.freeCash(draft) + 0.000001)
        failure(
          "CASH_CAP",
          "Addition exceeds cash after pending reservations."
        );
      this.exposureGuard(draft, ticker, debit, risk);
      // Contract has no addition-fee parameter: exact provided price is execution cost basis, fees explicitly zero.
      draft.portfolio.cash -= debit;
      draft.portfolio.lots.push({
        id: this.id(draft, "lot"),
        ticker,
        kind: "ADDITION",
        shares,
        entry: price,
        marketPrice: price,
        stop,
        initialRisk: risk,
        stopMethod: "Manual price level",
        entryDate: DEMO_FILL_SESSION,
        fees: 0,
        note: text,
        sector: candidate.sector,
        correlatedGroup: lots[0].correlatedGroup,
      });
      this.journal(
        draft,
        ticker,
        "ADDITION",
        `${shares} @ $${price.toFixed(2)}, independent manual-price stop $${stop.toFixed(2)}, nominal initial risk $${risk.toFixed(2)}. No ATR/Donchian formula inferred. Actual entry price includes execution effects; addition fees unavailable in fixed contract, recorded $0. ${text}`
      );
    });
  }
  async moveStop(lotId: string, stop: number): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      requireNumber(stop, "Stop");
      const lot =
        draft.portfolio.lots.find(l => l.id === lotId) ??
        failure("UNKNOWN_LOT", lotId);
      if (stop < lot.stop)
        failure(
          "STOP_LOOSENING",
          "A trailing stop cannot be lowered to increase open risk."
        );
      if (stop >= lot.marketPrice)
        failure(
          "STOP_ABOVE_MARKET",
          "Stop at/above the latest mock mark requires an exit, not a silent fill."
        );
      const old = lot.stop;
      lot.stop = stop;
      this.journal(
        draft,
        lot.ticker,
        "STOP_MOVED",
        `${lot.id}: $${old.toFixed(2)} → $${stop.toFixed(2)}. ${stop >= lot.entry ? "Nominal breakeven/risk-free only; gap and execution risk remain." : "Initial risk remains exposed."}`
      );
    });
  }
  async addJournalNote(
    ticker: string,
    action: string,
    note: string
  ): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      this.candidate(draft, ticker);
      const text = cleanNote(note),
        kind = cleanNote(action);
      if (!text || !kind)
        failure("NOTE_REQUIRED", "Action and journal note cannot be blank.");
      this.journal(draft, ticker, kind, text);
    });
  }
  async getReviews() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : this.state.reviews);
  }
  async saveReview(review: DisciplineReview): Promise<void> {
    await this.ready(true);
    this.mutate(draft => {
      const existing =
        draft.reviews.find(r => r.bias === review.bias) ??
        failure("UNKNOWN_BIAS", review.bias);
      if (typeof review.reviewed !== "boolean")
        failure("INVALID_REVIEW", "Reviewed must be boolean.");
      existing.reviewed = review.reviewed;
      existing.note = cleanNote(review.note);
      existing.timestamp = review.reviewed ? DEMO_NOW : null;
    });
  }
  async getDiagnostics(): Promise<Diagnostics> {
    await this.ready();
    const diagnostics = seedDiagnostics(this.state.portfolio.trades);
    if (this.condition === "empty") {
      diagnostics.rows = [];
      diagnostics.hypotheses = [];
    }
    return clone(diagnostics);
  }
  async getBacktests() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : seedBacktests());
  }
  async getMethodology() {
    await this.ready();
    return clone(this.condition === "empty" ? [] : seedMethodology());
  }
  async getDataStatus(): Promise<DataStatus> {
    await this.ready();
    const data = seedDataStatus();
    if (this.condition === "stale") {
      data.stale = ["SPX", "SPY", ...this.state.candidates.map(c => c.ticker)];
      data.warnings.unshift(
        "STALE DEMO SNAPSHOT: prior synthetic ingestion retained; new entries and additions blocked."
      );
    }
    if (this.condition === "empty") {
      data.updated = 0;
      data.failed = [];
      data.stale = [];
      data.newRows = 0;
      data.unchangedRows = 0;
      data.correctedRows = 0;
      data.commits = [];
      data.warnings = [
        "DEMO EMPTY: collections hidden without erasing the underlying seed.",
      ];
    }
    return clone(data);
  }
  async setDemoCondition(condition: DemoCondition): Promise<void> {
    await Promise.resolve();
    if (
      !["fresh", "stale", "error", "empty", "unavailable"].includes(condition)
    )
      failure("INVALID_DEMO_CONDITION", condition);
    this.condition = condition;
  }
  async resetDemo(): Promise<void> {
    await Promise.resolve();
    this.state = seedState();
    this.condition = "fresh";
    clearStoredState(this.storage);
  }
}

// Compile-time proof that this implementation preserves the fixed adapter boundary.
const satisfiesContract: new (options?: MockServiceOptions) => AppServices =
  MockAppServices;
void satisfiesContract;
