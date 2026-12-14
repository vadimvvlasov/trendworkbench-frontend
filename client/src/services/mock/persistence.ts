import { z } from "zod";
import type { MockState } from "./seed";

export interface MockStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export const STORAGE_KEY = "phoenix-trading-desk:mock:v1";
const n = z.number().finite();
const nonnegative = n.nonnegative();
const positive = n.positive();
const text = z.string().max(20000);
const slope = z.enum(["RISING", "FALLING", "FLAT", "UNKNOWN"]);
const position = z.enum(["ABOVE", "BELOW", "NEAR", "UNKNOWN"]);
const state = z.enum([
  "CANDIDATE",
  "WATCHLIST",
  "SETUP_READY",
  "BREAKOUT_CONFIRMED",
  "ENTRY_ORDER_PENDING",
  "POSITION_OPEN",
  "POSITION_CLOSED",
  "REJECTED",
  "BLOCKED_EVENT_RISK",
  "STALE_DATA",
  "NOT_ALIGNED",
  "EXPIRED",
  "MISSED",
]);
const stopMethod = z.enum(["ATR × 3", "ATR × 4", "Donchian 20 Low"]);
const lotKind = z.enum(["INITIAL", "ADDITION"]);
const regime = z.enum([
  "BULLISH",
  "BEARISH",
  "TRANSITION",
  "SIDEWAYS",
  "UNKNOWN",
]);
const postExit = z
  .object({ 5: nonnegative, 10: nonnegative, 20: nonnegative })
  .strict();
const candidate = z
  .object({
    ticker: text,
    name: text,
    sector: text,
    benchmark: text.nullable(),
    industry: text,
    price: positive,
    change: n,
    volume: nonnegative,
    dollarVolume: nonnegative,
    dailyPosition: position,
    weeklyPosition: position,
    dailySlope: slope,
    weeklySlope: slope,
    alignment: z.enum(["ALIGNED", "NOT_ALIGNED", "UNKNOWN"]),
    stockReturn: n,
    spyReturn: n,
    sectorReturn: n.nullable(),
    phase: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    state,
    eventRisk: z.enum(["CLEAR", "EARNINGS", "M&A", "UNKNOWN"]),
    earningsDays: n.nullable(),
    atr: positive,
    breakoutHigh: positive,
    donchianLow: positive,
    evidence: z
      .array(
        z
          .object({
            label: text,
            status: z.enum(["PASS", "FAIL", "UNKNOWN"]),
            reason: text,
            filter: z.union([z.literal(1), z.literal(2), z.literal(3)]),
          })
          .strict()
      )
      .max(50),
    history: z
      .array(z.object({ date: text, state, reason: text }).strict())
      .max(500),
  })
  .strict();
const inputs = z
  .object({
    ticker: text,
    equity: positive,
    buffer: positive,
    stopMethod,
    riskPercent: positive.max(2),
    entrySlippagePerShare: nonnegative,
    exitSlippagePerShare: nonnegative,
    entryFee: nonnegative,
    exitFee: nonnegative,
    cash: nonnegative,
  })
  .strict();
const proposal = z
  .object({
    id: text,
    ticker: text,
    inputs,
    entry: positive,
    stop: positive,
    stopDistance: positive,
    riskBudget: nonnegative,
    shares: nonnegative.int(),
    positionValue: nonnegative,
    estimatedCosts: nonnegative,
    actualRisk: nonnegative,
    bindingConstraint: text,
    expiry: text,
    status: z.enum(["PROPOSED", "FILLED", "CANCELLED", "EXPIRED"]),
    createdAt: text,
    checks: z
      .array(
        z
          .object({
            name: text,
            status: z.enum(["PASS", "BLOCKED", "INFO"]),
            detail: text,
          })
          .strict()
      )
      .max(50),
  })
  .strict();
const lot = z
  .object({
    id: text,
    ticker: text,
    kind: lotKind,
    shares: positive.int(),
    entry: positive,
    marketPrice: positive,
    stop: positive,
    initialRisk: nonnegative,
    stopMethod: z.union([stopMethod, z.literal("Manual price level")]),
    entryDate: text,
    fees: nonnegative,
    note: text,
    sector: text,
    correlatedGroup: text,
  })
  .strict();
const trade = z
  .object({
    id: text,
    ticker: text,
    lotKind,
    shares: positive.int(),
    entry: positive,
    exit: positive,
    fees: nonnegative,
    initialRisk: nonnegative,
    pnl: n,
    r: n,
    date: text,
    sector: text,
    regime,
    stopMethod: text,
    reason: text,
    mae: nonnegative,
    mfe: nonnegative,
    postExit,
    note: text,
  })
  .strict();
const persistedState = z
  .object({
    schema: z.literal(1),
    sequence: nonnegative.int(),
    candidates: z.array(candidate).length(10),
    portfolio: z
      .object({
        equity: positive,
        cash: nonnegative,
        lots: z.array(lot).max(500),
        trades: z.array(trade).max(1000),
        journal: z
          .array(
            z
              .object({
                id: text,
                date: text,
                ticker: text,
                action: text,
                detail: text,
              })
              .strict()
          )
          .max(2000),
        reviewDue: text,
        cycleStarted: text,
      })
      .strict(),
    proposals: z.array(proposal).max(500),
    reviews: z
      .array(
        z
          .object({
            bias: text,
            reviewed: z.boolean(),
            note: text,
            timestamp: text.nullable(),
          })
          .strict()
      )
      .length(16),
  })
  .strict();

export function browserStorage(): MockStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
export function readStoredState(
  storage: MockStorage | null,
  fallback: MockState
): MockState {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 2000000) return fallback;
    const result = persistedState.safeParse(JSON.parse(raw));
    if (!result.success) return fallback;
    const parsed = result.data as MockState;
    const tickerSet = new Set(fallback.candidates.map(c => c.ticker));
    const biases = new Set(fallback.reviews.map(r => r.bias));
    if (
      new Set(parsed.candidates.map(c => c.ticker)).size !== tickerSet.size ||
      parsed.candidates.some(c => !tickerSet.has(c.ticker)) ||
      new Set(parsed.reviews.map(r => r.bias)).size !== 16 ||
      parsed.reviews.some(r => !biases.has(r.bias))
    )
      return fallback;
    if (
      parsed.portfolio.cash > parsed.portfolio.equity + 0.01 ||
      parsed.portfolio.lots.some(
        l => !tickerSet.has(l.ticker) || l.stop >= l.marketPrice
      ) ||
      parsed.proposals.some(
        p =>
          !tickerSet.has(p.ticker) ||
          p.stop >= p.entry ||
          p.ticker !== p.inputs.ticker
      )
    )
      return fallback;
    const ids = [
      ...parsed.portfolio.lots,
      ...parsed.portfolio.trades,
      ...parsed.proposals,
      ...parsed.portfolio.journal,
    ].map(item => item.id);
    if (new Set(ids).size !== ids.length) return fallback;
    // Only lifecycle state/history are editable; storage cannot silently promote unknown evidence.
    parsed.candidates = fallback.candidates.map(seed => {
      const saved = parsed.candidates.find(
        candidate => candidate.ticker === seed.ticker
      )!;
      return {
        ...seed,
        state: saved.state,
        phase: saved.phase,
        history: saved.history,
      };
    });
    for (const proposal of parsed.proposals) {
      const seed = fallback.candidates.find(
        candidate => candidate.ticker === proposal.ticker
      )!;
      const expectedEntry = seed.breakoutHigh + proposal.inputs.buffer;
      const expectedStop =
        proposal.inputs.stopMethod === "Donchian 20 Low"
          ? seed.donchianLow
          : expectedEntry -
            seed.atr * (proposal.inputs.stopMethod === "ATR × 3" ? 3 : 4);
      if (
        Math.abs(proposal.entry - expectedEntry) > 0.000001 ||
        Math.abs(proposal.stop - expectedStop) > 0.000001 ||
        Math.abs(
          proposal.riskBudget -
            (proposal.inputs.equity * proposal.inputs.riskPercent) / 100
        ) > 0.000001 ||
        proposal.actualRisk > proposal.riskBudget + 0.000001
      )
        return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}
export function storeState(
  storage: MockStorage | null,
  state: MockState
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Quota/private-mode failures do not disable the in-memory demo. */
  }
}
export function clearStoredState(storage: MockStorage | null): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* Storage is optional. */
  }
}
