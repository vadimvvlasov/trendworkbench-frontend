import type {
  Candidate,
  CandidateState,
  Market,
  Observation,
  OrderInputs,
  Permissions,
  PositionLot,
  Proposal,
  Regime,
  Sector,
  Trade,
  WindowMonths,
} from "../services/contracts";

export type EvidenceReviewStatus =
  | "PASS"
  | "FAIL"
  | "UNKNOWN"
  | "PARTIAL"
  | "REVIEW_REQUIRED";

export function reviewEvidence(
  evidence: readonly { filter: 1 | 2 | 3; status: "PASS" | "FAIL" | "UNKNOWN" }[],
  filter: 1 | 2 | 3
): EvidenceReviewStatus {
  const items = evidence.filter(item => item.filter === filter);
  if (!items.length) return "REVIEW_REQUIRED";
  if (items.some(item => item.status === "FAIL")) return "FAIL";
  const pass = items.filter(item => item.status === "PASS").length;
  const unknown = items.filter(item => item.status === "UNKNOWN").length;
  if (unknown && pass) return "PARTIAL";
  if (unknown) return "UNKNOWN";
  return pass === items.length ? "PASS" : "REVIEW_REQUIRED";
}

export const BIAS_LABELS = [
  "Overconfidence",
  "Fear of Regret",
  "Herd Follower / Herd Following",
  "Disposition Effect",
  "Loss Aversion",
  "Benchmark Focus",
  "Mental Accounting",
  "Status Quo Bias",
  "Optimism Bias",
  "Pattern Bias",
  "Consolidated View",
  "Risk Aversion",
  "Newness Bias",
  "Controlling",
  "Overtrading",
  "Instinctive Decisions",
] as const;

/** Direction only. Price position is deliberately a separate permission input. */
export function marketRegime(observations: readonly Observation[]): Regime {
  const daily = observations.find(o => o.timeframe === "Daily");
  const weekly = observations.find(o => o.timeframe === "Weekly");
  if (
    !daily ||
    !weekly ||
    daily.slope === "UNKNOWN" ||
    weekly.slope === "UNKNOWN"
  )
    return "UNKNOWN";
  if (daily.slope === "RISING" && weekly.slope === "RISING") return "BULLISH";
  if (daily.slope === "FALLING" && weekly.slope === "FALLING") return "BEARISH";
  // Flat alone is not evidence of a separately defined range regime.
  return "TRANSITION";
}

export type MarketPermissionInput = Pick<
  Market,
  "observations" | "fresh" | "valid" | "regime"
>;
export function marketPermissions(market: MarketPermissionInput): Permissions {
  const reasons: string[] = [];
  if (!market.valid)
    reasons.push("INVALID_DATA: market observations are not validated.");
  if (!market.fresh)
    reasons.push(
      "STALE_DATA: completed session is stale within the demo snapshot."
    );
  if (market.regime !== "BULLISH")
    reasons.push(
      `REGIME_${market.regime}: new long risk requires a bullish environment.`
    );
  for (const timeframe of ["Daily", "Weekly"] as const) {
    const observation = market.observations.find(
      o => o.timeframe === timeframe
    );
    if (!observation) {
      reasons.push(
        `MISSING_${timeframe.toUpperCase()}: no completed observation.`
      );
      continue;
    }
    if (
      ![observation.close, observation.sma200, observation.slopeChange].every(
        Number.isFinite
      ) ||
      observation.close <= 0 ||
      observation.sma200 <= 0
    )
      reasons.push(
        `INVALID_${timeframe.toUpperCase()}: prices must be finite and positive.`
      );
    if (observation.slope !== "RISING")
      reasons.push(
        `${timeframe.toUpperCase()}_SLOPE_${observation.slope}: 200 SMA must be rising.`
      );
    if (
      observation.position !== "ABOVE" ||
      observation.close <= observation.sma200
    )
      reasons.push(
        `${timeframe.toUpperCase()}_PRICE_${observation.position}: price must be above 200 SMA.`
      );
  }
  const allowed = reasons.length === 0;
  return {
    can_scan: market.valid,
    can_open_long: allowed,
    can_add_position: allowed,
    can_place_new_entry_order: allowed,
    reasons,
  };
}

/** Identical-window price returns in percentage points, not total returns. */
export function relativeStrength(
  stockReturn: number,
  benchmarkReturn: number
): number;
export function relativeStrength(
  stockReturn: number,
  benchmarkReturn: number | null
): number | null;
export function relativeStrength(
  stockReturn: number,
  benchmarkReturn: number | null
): number | null {
  if (benchmarkReturn === null) return null;
  return Number.isFinite(stockReturn) && Number.isFinite(benchmarkReturn)
    ? stockReturn - benchmarkReturn
    : Number.NaN;
}
export type RankedSector = Sector & {
  rank: number;
  excess: number;
  rankChange: number;
};
export function rankSectors(
  sectors: readonly Sector[],
  window: WindowMonths
): RankedSector[] {
  return [...sectors]
    .sort(
      (a, b) =>
        b.returns[window] - a.returns[window] || a.name.localeCompare(b.name)
    )
    .map((sector, index) => ({
      ...sector,
      returns: { ...sector.returns },
      spyReturns: { ...sector.spyReturns },
      rankHistory: [...sector.rankHistory],
      rank: index + 1,
      excess: sector.returns[window] - sector.spyReturns[window],
      rankChange: (sector.rankHistory.at(-2) ?? index + 1) - (index + 1),
    }));
}

const transitions: Record<CandidateState, readonly CandidateState[]> = {
  CANDIDATE: [
    "WATCHLIST",
    "REJECTED",
    "BLOCKED_EVENT_RISK",
    "STALE_DATA",
    "NOT_ALIGNED",
  ],
  WATCHLIST: [
    "SETUP_READY",
    "REJECTED",
    "BLOCKED_EVENT_RISK",
    "STALE_DATA",
    "NOT_ALIGNED",
    "MISSED",
  ],
  SETUP_READY: [
    "BREAKOUT_CONFIRMED",
    "WATCHLIST",
    "REJECTED",
    "BLOCKED_EVENT_RISK",
    "STALE_DATA",
    "NOT_ALIGNED",
    "EXPIRED",
    "MISSED",
  ],
  BREAKOUT_CONFIRMED: [
    "ENTRY_ORDER_PENDING",
    "WATCHLIST",
    "BLOCKED_EVENT_RISK",
    "STALE_DATA",
    "EXPIRED",
    "MISSED",
  ],
  ENTRY_ORDER_PENDING: [
    "POSITION_OPEN",
    "BREAKOUT_CONFIRMED",
    "EXPIRED",
    "MISSED",
    "BLOCKED_EVENT_RISK",
    "STALE_DATA",
  ],
  POSITION_OPEN: ["POSITION_CLOSED"],
  POSITION_CLOSED: ["WATCHLIST"],
  REJECTED: ["CANDIDATE"],
  BLOCKED_EVENT_RISK: ["CANDIDATE", "WATCHLIST"],
  STALE_DATA: ["CANDIDATE", "WATCHLIST"],
  NOT_ALIGNED: ["CANDIDATE", "WATCHLIST"],
  EXPIRED: ["WATCHLIST"],
  MISSED: ["WATCHLIST"],
};
export function canTransition(
  from: CandidateState,
  to: CandidateState
): boolean {
  return transitions[from]?.includes(to) ?? false;
}

export type SizingResult = Pick<
  Proposal,
  | "entry"
  | "stop"
  | "stopDistance"
  | "riskBudget"
  | "shares"
  | "positionValue"
  | "estimatedCosts"
  | "actualRisk"
  | "bindingConstraint"
>;
export function sizePosition(
  inputs: OrderInputs,
  candidate: Candidate
): SizingResult {
  const riskPercent = inputs.riskPercent ?? 1;
  const values = [
    inputs.equity,
    inputs.cash,
    inputs.buffer,
    riskPercent,
    inputs.entrySlippagePerShare,
    inputs.exitSlippagePerShare,
    inputs.entryFee,
    inputs.exitFee,
    candidate.breakoutHigh,
    candidate.atr,
    candidate.donchianLow,
  ];
  if (!values.every(Number.isFinite))
    throw new Error("INVALID_SIZING: all numeric inputs must be finite.");
  if (inputs.ticker !== candidate.ticker)
    throw new Error("TICKER_MISMATCH: candidate and sizing inputs differ.");
  if (
    inputs.equity <= 0 ||
    inputs.cash < 0 ||
    inputs.buffer <= 0 ||
    inputs.entrySlippagePerShare < 0 ||
    inputs.exitSlippagePerShare < 0 ||
    inputs.entryFee < 0 ||
    inputs.exitFee < 0 ||
    riskPercent <= 0 ||
    riskPercent > 2
  )
    throw new Error(
      "INVALID_SIZING: positive equity/buffer, nonnegative costs/cash and risk >0 to 2% required (1% default)."
    );
  if (!["ATR × 3", "ATR × 4", "Donchian 20 Low"].includes(inputs.stopMethod))
    throw new Error("INVALID_STOP_METHOD");
  const entry = candidate.breakoutHigh + inputs.buffer;
  const stop =
    inputs.stopMethod === "Donchian 20 Low"
      ? candidate.donchianLow
      : entry - candidate.atr * (inputs.stopMethod === "ATR × 3" ? 3 : 4);
  const stopDistance = entry - stop;
  if (stop <= 0 || stopDistance <= 0)
    throw new Error("INVALID_STOP: stop must be positive and below entry.");
  const riskBudget = (inputs.equity * riskPercent) / 100;
  // Explicit round-trip stop-out costs; entry cash uses entry costs only.
  const riskShares = Math.max(
    0,
    Math.floor(
      (riskBudget - inputs.entryFee - inputs.exitFee) /
        (stopDistance +
          inputs.entrySlippagePerShare +
          inputs.exitSlippagePerShare)
    )
  );
  const cashShares = Math.max(
    0,
    Math.floor(
      (Math.min(inputs.cash, inputs.equity) - inputs.entryFee) /
        (entry + inputs.entrySlippagePerShare)
    )
  );
  const shares = Math.min(riskShares, cashShares);
  const estimatedCosts =
    shares * (inputs.entrySlippagePerShare + inputs.exitSlippagePerShare) +
    inputs.entryFee +
    inputs.exitFee;
  return {
    entry,
    stop,
    stopDistance,
    riskBudget,
    shares,
    positionValue: shares * entry,
    estimatedCosts,
    actualRisk: shares
      ? shares *
          (stopDistance +
            inputs.entrySlippagePerShare +
            inputs.exitSlippagePerShare) +
        inputs.entryFee +
        inputs.exitFee
      : 0,
    bindingConstraint:
      shares === 0
        ? "No executable shares"
        : cashShares < riskShares
          ? "Available cash / no leverage"
          : "Per-position risk budget",
  };
}

export interface AggregateRisk {
  openRisk: number;
  openRiskPercent: number;
  grossExposure: number;
  grossExposurePercent: number;
  sectorExposure: Record<string, number>;
  groupExposure: Record<string, number>;
}
export function aggregateRisk(
  lots: readonly PositionLot[],
  equity: number
): AggregateRisk {
  if (!Number.isFinite(equity) || equity <= 0)
    throw new Error("INVALID_EQUITY");
  const sectorExposure: Record<string, number> = {},
    groupExposure: Record<string, number> = {};
  let openRisk = 0,
    grossExposure = 0;
  for (const lot of lots) {
    if (
      ![lot.shares, lot.entry, lot.marketPrice, lot.stop].every(
        Number.isFinite
      ) ||
      lot.shares < 0 ||
      lot.entry <= 0 ||
      lot.marketPrice <= 0 ||
      lot.stop < 0
    )
      throw new Error("INVALID_LOT");
    const exposure = lot.shares * lot.marketPrice;
    openRisk += Math.max(0, lot.entry - lot.stop) * lot.shares;
    grossExposure += exposure;
    sectorExposure[lot.sector] = (sectorExposure[lot.sector] ?? 0) + exposure;
    groupExposure[lot.correlatedGroup] =
      (groupExposure[lot.correlatedGroup] ?? 0) + exposure;
  }
  return {
    openRisk,
    openRiskPercent: (openRisk / equity) * 100,
    grossExposure,
    grossExposurePercent: (grossExposure / equity) * 100,
    sectorExposure,
    groupExposure,
  };
}

export function canAddPosition(
  lots: readonly PositionLot[],
  permissions?: Permissions
): { allowed: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (permissions && !permissions.can_add_position)
    reasons.push("MARKET_PERMISSION: market blocks additions.");
  if (!lots.length)
    reasons.push(
      "NO_INITIAL_LOT: additions require an existing symbol position."
    );
  if (
    lots.some(
      lot =>
        ![lot.shares, lot.entry, lot.stop, lot.marketPrice].every(
          Number.isFinite
        ) ||
        lot.shares <= 0 ||
        lot.entry <= 0 ||
        lot.stop <= 0 ||
        lot.marketPrice <= 0
    )
  )
    reasons.push(
      "INVALID_LOT: unknown or invalid lot values cannot pass an addition guard."
    );
  if (new Set(lots.map(lot => lot.ticker)).size > 1)
    reasons.push("MIXED_SYMBOLS: evaluate additions one symbol at a time.");
  const initial = lots.filter(lot => lot.kind === "INITIAL");
  if (!initial.length || initial.some(lot => lot.stop < lot.entry))
    reasons.push(
      "INITIAL_NOT_RISK_FREE: move every initial lot stop to nominal breakeven first."
    );
  const shares = lots.reduce((sum, lot) => sum + lot.shares, 0);
  const cost = lots.reduce((sum, lot) => sum + lot.entry * lot.shares, 0);
  const value = lots.reduce(
    (sum, lot) => sum + lot.marketPrice * lot.shares,
    0
  );
  if (!shares || value <= cost)
    reasons.push(
      "NOT_WINNING: never average down or add to a flat/losing symbol."
    );
  return { allowed: reasons.length === 0, reasons };
}

export interface DiagnosticMetrics {
  r: number;
  maeR: number;
  mfeR: number;
  efficiency: number;
  giveback: number;
  postExit: Record<5 | 10 | 20, number>;
}
export function diagnosticMetrics(
  trade: Pick<Trade, "pnl" | "initialRisk" | "mae" | "mfe" | "postExit">
): DiagnosticMetrics {
  const risk = trade.initialRisk;
  return {
    r: risk > 0 ? trade.pnl / risk : 0,
    maeR: risk > 0 ? Math.abs(trade.mae) / risk : 0,
    mfeR: risk > 0 ? Math.max(0, trade.mfe) / risk : 0,
    efficiency: trade.mfe > 0 ? (trade.pnl / trade.mfe) * 100 : 0,
    giveback: Math.max(0, trade.mfe - Math.max(0, trade.pnl)),
    postExit: { ...trade.postExit },
  };
}
