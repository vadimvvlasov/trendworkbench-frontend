import { describe, expect, it } from "vitest";
import {
  aggregateRisk,
  BIAS_LABELS,
  canAddPosition,
  canTransition,
  diagnosticMetrics,
  marketPermissions,
  marketRegime,
  rankSectors,
  relativeStrength,
  reviewEvidence,
  sizePosition,
} from "../domain";
import type { Observation, OrderInputs, Regime } from "../services/contracts";
import {
  seedCandidates,
  seedMarket,
  seedPortfolio,
  seedSectors,
  seedTrades,
} from "../services/mock/seed";

const candidate = seedCandidates().find(c => c.ticker === "GOOGL")!;
const base: OrderInputs = {
  ticker: "GOOGL",
  equity: 250000,
  cash: 125000,
  buffer: 0.25,
  stopMethod: "ATR × 3",
  riskPercent: 1,
  entrySlippagePerShare: 0.15,
  exitSlippagePerShare: 0.15,
  entryFee: 4,
  exitFee: 4,
};
const pair = (daily: Observation["slope"], weekly: Observation["slope"]) =>
  seedMarket().observations.map(o => ({
    ...o,
    slope: o.timeframe === "Daily" ? daily : weekly,
  }));

describe("Market direction and separate Long Only permission", () => {
  it.each([
    ["RISING", "RISING", "BULLISH"],
    ["FALLING", "FALLING", "BEARISH"],
    ["RISING", "FALLING", "TRANSITION"],
    ["FALLING", "RISING", "TRANSITION"],
    ["FLAT", "FLAT", "TRANSITION"],
    ["UNKNOWN", "RISING", "UNKNOWN"],
  ] as const)("%s/%s gives %s", (daily, weekly, regime) =>
    expect(marketRegime(pair(daily, weekly))).toBe(regime)
  );
  it("requires both observed timeframes and does not infer sideways from flat slopes", () => {
    expect(marketRegime([])).toBe("UNKNOWN");
    expect(marketRegime(pair("FLAT", "FLAT"))).not.toBe("SIDEWAYS");
  });
  it("separates price position from direction", () => {
    const m = seedMarket();
    m.observations[0].position = "BELOW";
    m.observations[0].close = 6200;
    expect(marketRegime(m.observations)).toBe("BULLISH");
    expect(marketPermissions(m).can_open_long).toBe(false);
    expect(marketPermissions(m).reasons.join(" ")).toContain(
      "DAILY_PRICE_BELOW"
    );
  });
  it.each(["BEARISH", "TRANSITION", "SIDEWAYS", "UNKNOWN"] as Regime[])(
    "blocks %s even when supplied slopes rise",
    regime => {
      const p = marketPermissions({ ...seedMarket(), regime });
      expect(p.can_open_long).toBe(false);
      expect(p.can_add_position).toBe(false);
      expect(p.can_place_new_entry_order).toBe(false);
      expect(p.can_scan).toBe(true);
    }
  );
  it("blocks stale, invalid, unknown position and inconsistent raw prices with explicit reasons", () => {
    const m = seedMarket();
    expect(marketPermissions(m).can_open_long).toBe(true);
    expect(marketPermissions({ ...m, fresh: false }).reasons[0]).toContain(
      "STALE_DATA"
    );
    expect(marketPermissions({ ...m, valid: false }).can_scan).toBe(false);
    m.observations[0].position = "UNKNOWN";
    expect(marketPermissions(m).can_open_long).toBe(false);
    m.observations[0].position = "ABOVE";
    m.observations[0].close = Number.NaN;
    expect(marketPermissions(m).can_open_long).toBe(false);
  });
});

describe("Identical-window contextual relative strength and source sectors", () => {
  it("uses price excess in percentage points and preserves unknown mapping", () => {
    expect(relativeStrength(14.2, 6.2)).toBeCloseTo(8);
    expect(relativeStrength(14.2, null)).toBeNull();
  });
  it.each([1, 3, 6, 12] as const)(
    "ranks %s-month absolute return with same-window SPY excess",
    window => {
      const sectors = seedSectors(),
        ranked = rankSectors(sectors, window);
      expect(ranked).toHaveLength(10);
      expect(ranked[0].name).toBe("Technology");
      expect(ranked[0].rank).toBe(1);
      expect(ranked[0].excess).toBeCloseTo(
        ranked[0].returns[window] - ranked[0].spyReturns[window]
      );
      expect(ranked[0].rankChange).toBe(1);
      expect(sectors[0]).not.toHaveProperty("rank");
    }
  );
  it("does not mutate source rank history or apply RS as a stock exclusion", () => {
    const sectors = seedSectors();
    rankSectors(sectors, 3)[0].rankHistory.push(99);
    expect(sectors[0].rankHistory).not.toContain(99);
    const unknown = seedCandidates().find(c => c.ticker === "PLTR")!;
    expect(unknown.benchmark).toBeNull();
    expect(unknown.sectorReturn).toBeNull();
    expect(
      unknown.evidence.find(e => e.label === "Sector benchmark mapping")?.status
    ).toBe("UNKNOWN");
  });
});

describe("Sizing absolute buffer, alternatives, cash and cost constraints", () => {
  it.each([
    [[], "REVIEW_REQUIRED"],
    [[{ filter: 3, status: "UNKNOWN" }], "UNKNOWN"],
    [[{ filter: 3, status: "FAIL" }], "FAIL"],
    [[{ filter: 3, status: "PASS" }, { filter: 3, status: "UNKNOWN" }], "PARTIAL"],
    [[{ filter: 3, status: "PASS" }], "PASS"],
  ] as const)("classifies evidence as %s", (evidence, expected) => {
    expect(reviewEvidence(evidence, 3)).toBe(expected);
  });

  it("uses breakout high + absolute buffer, ATR × 3 and 1% risk", () => {
    const result = sizePosition(base, candidate);
    expect(result.entry).toBeCloseTo(candidate.breakoutHigh + 0.25);
    expect(result.stopDistance).toBeCloseTo(candidate.atr * 3);
    expect(result.riskBudget).toBe(2500);
    expect(result.shares).toBeGreaterThan(0);
    expect(result.actualRisk).toBeLessThanOrEqual(result.riskBudget);
    expect(result.actualRisk).toBeCloseTo(
      result.shares * result.stopDistance + result.estimatedCosts
    );
  });
  it("defaults missing runtime risk percent to 1%", () => {
    const result = sizePosition(
      { ...base, riskPercent: undefined as unknown as number },
      candidate
    );
    expect(result.riskBudget).toBe(2500);
  });
  it("supports ATR × 4 and Donchian independently", () => {
    expect(
      sizePosition({ ...base, stopMethod: "ATR × 4" }, candidate).stopDistance
    ).toBeCloseTo(candidate.atr * 4);
    expect(
      sizePosition({ ...base, stopMethod: "Donchian 20 Low" }, candidate).stop
    ).toBe(candidate.donchianLow);
  });
  it("includes absolute-dollar slippage and assumed round-trip fees", () => {
    const withCosts = sizePosition(base, candidate),
      noCosts = sizePosition({ ...base, entrySlippagePerShare: 0, exitSlippagePerShare: 0, entryFee: 0, exitFee: 0 }, candidate);
    expect(withCosts.shares).toBeLessThanOrEqual(noCosts.shares);
    expect(withCosts.estimatedCosts).toBeCloseTo(
      withCosts.shares *
        (base.entrySlippagePerShare + base.exitSlippagePerShare) +
        base.entryFee +
        base.exitFee
    );
  });
  it("caps cash including entry slippage and fees without leverage", () => {
    const input = { ...base, cash: 1000 };
    const result = sizePosition(input, candidate);
    expect(
      result.shares * (result.entry + input.entrySlippagePerShare) + input.entryFee
    ).toBeLessThanOrEqual(1000);
    expect(result.bindingConstraint).toContain("cash");
    expect(sizePosition({ ...base, cash: 0 }, candidate).shares).toBe(0);
  });
  it("accepts 2% ceiling and rejects excessive, zero, negative, nonfinite or mismatched inputs", () => {
    expect(
      sizePosition({ ...base, riskPercent: 2 }, candidate).riskBudget
    ).toBe(5000);
    for (const change of [
      { riskPercent: 2.01 },
      { riskPercent: 0 },
      { riskPercent: -1 },
      { equity: 0 },
      { buffer: 0 },
      { entryFee: -1 },
      { entrySlippagePerShare: Number.NaN },
      { ticker: "MSFT" },
    ])
      expect(() => sizePosition({ ...base, ...change }, candidate)).toThrow();
    expect(() => sizePosition(base, { ...candidate, atr: 10000 })).toThrow(
      "INVALID_STOP"
    );
  });
});

describe("Multi-lot nominal risk, exposure and addition guards", () => {
  it("aggregates each independent lot, not symbol-average stops", () => {
    const p = seedPortfolio(),
      result = aggregateRisk(p.lots, p.equity);
    expect(result.openRisk).toBe(1560);
    expect(result.openRiskPercent).toBeCloseTo(0.624);
    expect(result.grossExposure).toBeCloseTo(
      p.lots.reduce((sum, l) => sum + l.shares * l.marketPrice, 0)
    );
    expect(result.grossExposurePercent).toBeCloseTo(
      (result.grossExposure / p.equity) * 100
    );
    expect(
      Object.values(result.sectorExposure).reduce((a, b) => a + b, 0)
    ).toBeCloseTo(result.grossExposure);
    expect(result.groupExposure["US mega-cap growth"]).toBeCloseTo(
      result.grossExposure
    );
  });
  it("does not offset addition risk with an initial stop above entry", () => {
    const lots = seedPortfolio().lots.filter(l => l.ticker === "MSFT");
    expect(aggregateRisk(lots, 250000).openRisk).toBe(240);
  });
  it("blocks no initial lot, non-risk-free initial lot, losing position and market independently", () => {
    const lots = seedPortfolio().lots.filter(l => l.ticker === "NVDA");
    expect(canAddPosition(lots).allowed).toBe(true);
    expect(canAddPosition([]).allowed).toBe(false);
    expect(
      canAddPosition(lots.map(l => ({ ...l, stop: l.entry - 1 }))).reasons.join(
        " "
      )
    ).toContain("INITIAL_NOT_RISK_FREE");
    expect(
      canAddPosition(lots.map(l => ({ ...l, marketPrice: 100 }))).reasons.join(
        " "
      )
    ).toContain("NOT_WINNING");
    expect(
      canAddPosition(
        lots,
        marketPermissions({ ...seedMarket(), fresh: false })
      ).reasons.join(" ")
    ).toContain("MARKET_PERMISSION");
  });
  it("empty portfolio risk is zero and invalid equity is rejected", () => {
    expect(aggregateRisk([], 10000).openRisk).toBe(0);
    expect(() => aggregateRisk([], 0)).toThrow();
  });
});

describe("Lifecycle, bias separation and diagnostics", () => {
  it("allows staged lifecycle without fixed quotas and forbids skipped fills", () => {
    expect(canTransition("CANDIDATE", "WATCHLIST")).toBe(true);
    expect(canTransition("WATCHLIST", "SETUP_READY")).toBe(true);
    expect(canTransition("SETUP_READY", "BREAKOUT_CONFIRMED")).toBe(true);
    expect(canTransition("BREAKOUT_CONFIRMED", "ENTRY_ORDER_PENDING")).toBe(
      true
    );
    expect(canTransition("ENTRY_ORDER_PENDING", "POSITION_OPEN")).toBe(true);
    expect(canTransition("CANDIDATE", "POSITION_OPEN")).toBe(false);
    expect(canTransition("POSITION_OPEN", "REJECTED")).toBe(false);
  });
  it("contains exactly the 16 distinct source bias labels, not quality criteria", () => {
    expect(BIAS_LABELS).toHaveLength(16);
    expect(new Set(BIAS_LABELS).size).toBe(16);
    expect(BIAS_LABELS[2]).toBe("Herd Follower / Herd Following");
    expect(seedCandidates()[0]).not.toHaveProperty("qualityScore");
    expect(
      seedCandidates()[0].evidence.every(
        e => !BIAS_LABELS.includes(e.label as (typeof BIAS_LABELS)[number])
      )
    ).toBe(true);
  });
  it("keeps realized R, MAE/MFE normalization, efficiency, giveback and post-exit separate", () => {
    const trade = seedTrades()[0],
      metrics = diagnosticMetrics(trade);
    expect(metrics.r).toBeCloseTo(trade.pnl / trade.initialRisk);
    expect(metrics.maeR).toBeCloseTo(trade.mae / trade.initialRisk);
    expect(metrics.mfeR).toBeCloseTo(trade.mfe / trade.initialRisk);
    expect(metrics.efficiency).toBeCloseTo((trade.pnl / trade.mfe) * 100);
    expect(metrics.giveback).toBeCloseTo(trade.mfe - trade.pnl);
    expect(metrics.postExit[20]).toBe(trade.postExit[20]);
    metrics.postExit[5] = 99;
    expect(trade.postExit[5]).not.toBe(99);
  });
  it("uses zero-denominator safe diagnostic values without conflating adverse and favorable excursion", () => {
    const m = diagnosticMetrics({
      pnl: -50,
      initialRisk: 100,
      mae: -75,
      mfe: 0,
      postExit: { 5: 1, 10: 2, 20: 3 },
    });
    expect(m.r).toBe(-0.5);
    expect(m.maeR).toBe(0.75);
    expect(m.efficiency).toBe(0);
    expect(
      diagnosticMetrics({
        pnl: 0,
        initialRisk: 0,
        mae: 0,
        mfe: 0,
        postExit: { 5: 0, 10: 0, 20: 0 },
      }).r
    ).toBe(0);
  });
});
