import { beforeEach, describe, expect, it } from "vitest";
import { MockAppServices } from "../services/mock/MockAppServices";
import { aggregateRisk, BIAS_LABELS, rankSectors } from "../domain";
import {
  DEMO_FILL_SESSION,
  DEMO_SESSION,
  seedState,
} from "../services/mock/seed";
import { STORAGE_KEY, type MockStorage } from "../services/mock/persistence";
import type { ChartContext, OrderInputs } from "../services/contracts";

const inputs: OrderInputs = {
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
let app: MockAppServices;
beforeEach(() => {
  app = new MockAppServices({ persist: false });
});

class MemoryStorage implements MockStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("Deterministic synthetic adapter contract", () => {
  it("has stable market, 10 candidates/sectors, three open symbols with independent lots, wins and losses", async () => {
    const other = new MockAppServices({ persist: false });
    expect(await app.getMarket()).toEqual(await other.getMarket());
    expect(await app.getCandidates()).toEqual(await other.getCandidates());
    expect((await app.getMarket()).close).toBe(6824.12);
    expect((await app.getMarket()).session).toBe(DEMO_SESSION);
    expect(await app.getCandidates()).toHaveLength(10);
    expect(await app.getSectors()).toHaveLength(10);
    const p = await app.getPortfolio();
    expect(new Set(p.lots.map(l => l.ticker)).size).toBe(3);
    expect(p.lots).toHaveLength(6);
    expect(p.trades.some(t => t.pnl > 0)).toBe(true);
    expect(p.trades.some(t => t.pnl < 0)).toBe(true);
    expect(p.cash + aggregateRisk(p.lots, p.equity).grossExposure).toBeCloseTo(
      p.equity
    );
    expect(await app.getProposals()).toEqual([]);
    expect(await app.getReviews()).toHaveLength(16);
  });
  it("clones every getter and does not expose private mutable state", async () => {
    const candidates = await app.getCandidates();
    candidates[0].history.length = 0;
    candidates[0].evidence[0].status = "FAIL";
    expect((await app.getCandidates())[0].history.length).toBeGreaterThan(0);
    expect((await app.getCandidates())[0].evidence[0].status).toBe("PASS");
    const portfolio = await app.getPortfolio();
    portfolio.lots[0].shares = 99999;
    portfolio.journal.length = 0;
    expect((await app.getPortfolio()).lots[0].shares).toBe(180);
    expect((await app.getPortfolio()).journal.length).toBeGreaterThan(0);
    const market = await app.getMarket();
    market.observations[0].close = 1;
    expect((await app.getMarket()).observations[0].close).toBe(6824.12);
    const sectors = await app.getSectors();
    sectors[0].returns[3] = 999;
    expect((await app.getSectors())[0].returns[3]).toBe(14.2);
    const reviews = await app.getReviews();
    reviews[0].note = "mutated";
    expect((await app.getReviews())[0].note).not.toBe("mutated");
    const diagnostics = await app.getDiagnostics();
    diagnostics.rows[0].postExit[5] = 999;
    expect((await app.getDiagnostics()).rows[0].postExit[5]).not.toBe(999);
    const research = await app.getBacktests();
    research[0].equity[0].value = 1;
    expect((await app.getBacktests())[0].equity[0].value).toBe(100000);
    const status = await app.getDataStatus();
    status.commits[0].symbols.length = 0;
    expect(
      (await app.getDataStatus()).commits[0].symbols.length
    ).toBeGreaterThan(0);
    const indicators = await app.getIndicators();
    indicators[0].formula = "invented";
    expect((await app.getIndicators())[0].formula).not.toBe("invented");
    const methods = await app.getMethodology();
    methods[0].implementation = "invented";
    expect((await app.getMethodology())[0].implementation).not.toBe("invented");
  });
  it.each([
    "Monthly Analysis",
    "Weekly Analysis",
    "Daily Analysis",
    "Daily Execution",
  ] as ChartContext[])(
    "has ordered coherent OHLCV in separate %s context",
    async context => {
      const chart = await app.getChart("NVDA", context);
      expect(chart.bars.length).toBeGreaterThan(60);
      expect(chart.source).toContain("DEMO DATA");
      chart.bars.forEach((b, i) => {
        expect(b.high).toBeGreaterThanOrEqual(Math.max(b.open, b.close));
        expect(b.low).toBeLessThanOrEqual(Math.min(b.open, b.close));
        expect(b.volume).toBeGreaterThan(0);
        if (i) expect(b.time > chart.bars[i - 1].time).toBe(true);
      });
      expect(chart.previousYearHigh).toBeGreaterThan(chart.previousYearLow);
      chart.bars[0].close = 0;
      expect(
        (await app.getChart("NVDA", context)).bars[0].close
      ).toBeGreaterThan(0);
    }
  );
  it("maps SPX/SPY to their synthetic broad market close with 200+ daily and weekly bars", async () => {
    const spx = await app.getChart("SPX", "Daily Analysis"),
      spy = await app.getChart("SPY", "Daily Execution");
    expect(spx.bars.at(-1)?.close).toBe(6824.12);
    expect(spy.bars.at(-1)?.close).toBe(682.41);
    expect(spx.bars.length).toBeGreaterThanOrEqual(220);
    expect(
      (await app.getChart("SPX", "Weekly Analysis")).bars.length
    ).toBeGreaterThanOrEqual(220);
  });
  it("keeps unknown mapping and proprietary evidence inspectable, never passed or hidden", async () => {
    const unknown = (await app.getCandidates()).find(c => c.ticker === "PLTR")!;
    expect(unknown.benchmark).toBeNull();
    expect(unknown.sectorReturn).toBeNull();
    expect(
      unknown.evidence.filter(e => e.label.includes("mapping"))[0].status
    ).toBe("UNKNOWN");
    const indicators = await app.getIndicators();
    for (const label of ["H.O.T", "pyHL", "wTF50", "dTF50", "BoS"])
      expect(indicators.find(i => i.label === label)?.status).toBe(
        "UNKNOWN_DEFINITION"
      );
    expect(
      (await app.getChart("PLTR", "Daily Analysis")).bars.length
    ).toBeGreaterThan(0);
  });
  it("baseline and experiment research metrics reconstruct from seeded synthetic path, not live results", async () => {
    const research = await app.getBacktests();
    expect(research.map(b => b.kind)).toEqual(["BASELINE", "EXPERIMENT"]);
    for (const run of research) {
      expect(run.equity).toHaveLength(73);
      expect(run.monthlyReturns).toHaveLength(72);
      expect(run.cagr).toBeCloseTo(
        ((run.equity.at(-1)!.value / 100000) ** (1 / 6) - 1) * 100,
        4
      );
      expect(run.drawdown).toBeCloseTo(
        Math.abs(Math.min(...run.equity.map(e => e.drawdown)))
      );
      expect(run.phases).toHaveLength(3);
      expect(run.trials).toHaveLength(8);
    }
    expect((await app.getDataStatus()).commits[0].parent).toBe(
      (await app.getDataStatus()).commits[1].id
    );
  });
});

describe("Demo states and optional safe local persistence", () => {
  it("freshness is relative to fixed demo snapshot, not the real wall clock", async () => {
    const m = await app.getMarket();
    expect(m.fresh).toBe(true);
    expect(m.permissions.can_open_long).toBe(true);
  });
  it("empty mode hides collections without destroying seed or local edits", async () => {
    await app.addJournalNote("NVDA", "REVIEW", "Preserved edit");
    await app.setDemoCondition("empty");
    expect(await app.getCandidates()).toEqual([]);
    expect(await app.getSectors()).toEqual([]);
    expect((await app.getPortfolio()).lots).toEqual([]);
    expect(await app.getReviews()).toEqual([]);
    expect((await app.getDiagnostics()).rows).toEqual([]);
    expect(await app.getBacktests()).toEqual([]);
    expect((await app.getDataStatus()).commits).toEqual([]);
    expect((await app.getChart("NVDA", "Daily Execution")).bars).toEqual([]);
    expect((await app.getMarket()).permissions.can_open_long).toBe(false);
    await expect(app.saveProposal(inputs)).rejects.toThrow("DEMO_EMPTY");
    await app.setDemoCondition("fresh");
    expect(await app.getCandidates()).toHaveLength(10);
    expect((await app.getPortfolio()).journal[0].detail).toBe("Preserved edit");
  });
  it.each(["error", "unavailable"] as const)(
    "%s rejects rather than returning fabricated collections and reset recovers",
    async condition => {
      await app.setDemoCondition(condition);
      await expect(app.getMarket()).rejects.toThrow();
      await expect(app.getCandidates()).rejects.toThrow();
      await expect(app.getPortfolio()).rejects.toThrow();
      await expect(app.saveProposal(inputs)).rejects.toThrow();
      await app.resetDemo();
      expect(await app.getCandidates()).toHaveLength(10);
    }
  );
  it("stale blocks entries/additions and pending fills, but does not liquidate or block exits", async () => {
    const p = await app.saveProposal(inputs);
    await app.setDemoCondition("stale");
    expect((await app.getMarket()).regime).toBe("BULLISH");
    expect((await app.getMarket()).permissions.can_scan).toBe(true);
    expect((await app.getMarket()).permissions.can_open_long).toBe(false);
    expect((await app.getDataStatus()).stale).toContain("SPX");
    expect((await app.getPortfolio()).lots).toHaveLength(6);
    await expect(
      app.saveProposal({ ...inputs, ticker: "AMZN" })
    ).rejects.toThrow("MARKET_BLOCKED");
    await expect(app.recordFill(p.id, p.entry, 4, "stale")).rejects.toThrow(
      "MARKET_BLOCKED"
    );
    await expect(
      app.recordAddition("NVDA", 10, 190, 176, "stale")
    ).rejects.toThrow("MARKET_BLOCKED");
    await app.recordExit(
      "lot-seed-1",
      10,
      185,
      2,
      "Risk reduction remains available"
    );
    expect((await app.getPortfolio()).lots[0].shares).toBe(170);
  });
  it("persists only in injected mock storage and safely reloads / resets", async () => {
    const storage = new MemoryStorage(),
      first = new MockAppServices({ storage });
    await first.addJournalNote("NVDA", "REVIEW", "Persistence test");
    expect(storage.values.has(STORAGE_KEY)).toBe(true);
    const second = new MockAppServices({ storage });
    expect((await second.getPortfolio()).journal[0].detail).toBe(
      "Persistence test"
    );
    await second.resetDemo();
    expect(storage.values.has(STORAGE_KEY)).toBe(false);
    expect(await second.getPortfolio()).toEqual(await app.getPortfolio());
  });
  it.each([
    "not json",
    "{}",
    '{"schema":999}',
    '{"schema":1,"portfolio":{"cash":-100}}',
  ])("rejects invalid stored payload %s", async payload => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, payload);
    expect(await new MockAppServices({ storage }).getPortfolio()).toEqual(
      await app.getPortfolio()
    );
  });
  it("rejects structurally typed but semantically invalid stored state", async () => {
    const storage = new MemoryStorage(),
      state = seedState();
    state.portfolio.cash = -1;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    expect(
      (await new MockAppServices({ storage }).getPortfolio()).cash
    ).toBeGreaterThan(0);
    const state2 = seedState();
    state2.reviews[0].bias = "Invented score";
    storage.setItem(STORAGE_KEY, JSON.stringify(state2));
    expect((await new MockAppServices({ storage }).getReviews())[0].bias).toBe(
      "Overconfidence"
    );
  });
  it("handles throwing storage without failing getters or edits", async () => {
    const storage: MockStorage = {
      getItem() {
        throw Error("blocked");
      },
      setItem() {
        throw Error("quota");
      },
      removeItem() {
        throw Error("blocked");
      },
    };
    const local = new MockAppServices({ storage });
    await local.addJournalNote("NVDA", "REVIEW", "Still in memory");
    expect((await local.getPortfolio()).journal[0].detail).toBe(
      "Still in memory"
    );
    await local.resetDemo();
    expect((await local.getPortfolio()).lots).toHaveLength(6);
  });
});

describe("Lifecycle, proposal status, costs and cash/exposure protections", () => {
  it("calculate is nonmutating, exposes checks, and clone proposals after save", async () => {
    const preview = await app.calculateProposal(inputs);
    expect(preview.id).toBe("preview");
    expect(preview.checks.filter(c => c.status === "BLOCKED")).toEqual([]);
    expect(await app.getProposals()).toEqual([]);
    const saved = await app.saveProposal(inputs);
    saved.inputs.entryFee = 100000;
    expect((await app.getProposals())[0].inputs.entryFee).toBe(4);
    expect(
      (await app.getCandidates()).find(c => c.ticker === "GOOGL")?.state
    ).toBe("ENTRY_ORDER_PENDING");
    expect(preview.checks.some(c => c.name === "No same-bar fill")).toBe(true);
    expect(DEMO_FILL_SESSION > DEMO_SESSION).toBe(true);
  });
  it("uses actual fill slippage/fees/notes, updates initial lot, cash, state and journal", async () => {
    const before = await app.getPortfolio(),
      p = await app.saveProposal(inputs),
      price = p.entry + inputs.entrySlippagePerShare;
    await app.recordFill(p.id, price, 4, "Reviewed entry");
    const after = await app.getPortfolio(),
      lot = after.lots.find(l => l.ticker === "GOOGL")!;
    expect(lot.entry).toBe(price);
    expect(lot.fees).toBe(4);
    expect(lot.note).toBe("Reviewed entry");
    expect(lot.entryDate).toBe(DEMO_FILL_SESSION);
    expect(lot.entryDate > DEMO_SESSION).toBe(true);
    expect(lot.initialRisk).toBeCloseTo(
      p.shares * (price - p.stop + inputs.exitSlippagePerShare) +
        4 +
        inputs.exitFee
    );
    expect(after.cash).toBeCloseTo(before.cash - p.shares * price - 4);
    expect(after.equity).toBeCloseTo(before.equity - 4);
    expect((await app.getProposals())[0].status).toBe("FILLED");
    expect(after.journal[0].detail).toContain("Reviewed entry");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "GOOGL")?.state
    ).toBe("POSITION_OPEN");
    await expect(app.recordFill(p.id, price, 4, "duplicate")).rejects.toThrow(
      "PROPOSAL_NOT_PENDING"
    );
  });
  it("blocks below-stop trigger, actual excessive fees/gap risk and leaves draft unchanged", async () => {
    const p = await app.saveProposal(inputs),
      before = await app.getPortfolio();
    await expect(app.recordFill(p.id, p.entry - 1, 4, "")).rejects.toThrow(
      "BUY_STOP_NOT_TRIGGERED"
    );
    await expect(app.recordFill(p.id, p.entry + 20, 4, "")).rejects.toThrow(
      "FILL_RISK_CAP"
    );
    await expect(app.recordFill(p.id, p.entry, 1000000, "")).rejects.toThrow(
      "FILL_RISK_CAP"
    );
    expect(await app.getPortfolio()).toEqual(before);
    expect((await app.getProposals())[0].status).toBe("PROPOSED");
  });
  it("cancellation/expiry release reservations, forbid fill and preserve explicit lifecycle history", async () => {
    const p = await app.saveProposal(inputs);
    await app.updateProposal(p.id, "CANCELLED");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "GOOGL")?.state
    ).toBe("BREAKOUT_CONFIRMED");
    await expect(app.recordFill(p.id, p.entry, 4, "")).rejects.toThrow(
      "PROPOSAL_NOT_PENDING"
    );
    const next = await app.saveProposal(inputs);
    await app.updateProposal(next.id, "EXPIRED");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "GOOGL")?.state
    ).toBe("EXPIRED");
    await expect(app.updateProposal(next.id, "CANCELLED")).rejects.toThrow(
      "PROPOSAL_NOT_PENDING"
    );
  });
  it("guards cash, 2% sizing ceiling, inflated account values and duplicate symbol proposals", async () => {
    await expect(app.saveProposal({ ...inputs, cash: 0 })).rejects.toThrow(
      "PROPOSAL_BLOCKED"
    );
    await expect(
      app.saveProposal({ ...inputs, riskPercent: 2.01 })
    ).rejects.toThrow("INVALID_SIZING");
    await expect(
      app.saveProposal({ ...inputs, equity: 1000000 })
    ).rejects.toThrow("PROPOSAL_BLOCKED");
    const p = await app.saveProposal(inputs);
    expect(p.inputs.cash).toBeLessThanOrEqual((await app.getPortfolio()).cash);
    await expect(app.saveProposal(inputs)).rejects.toThrow("PROPOSAL_BLOCKED");
  });
  it("blocks existing symbols, unconfirmed setups, unknown event evidence and lifecycle bypass", async () => {
    await expect(
      app.saveProposal({ ...inputs, ticker: "NVDA" })
    ).rejects.toThrow("PROPOSAL_BLOCKED");
    await expect(
      app.saveProposal({ ...inputs, ticker: "AMZN" })
    ).rejects.toThrow("PROPOSAL_BLOCKED");
    await expect(
      app.saveProposal({ ...inputs, ticker: "PLTR" })
    ).rejects.toThrow("PROPOSAL_BLOCKED");
    await expect(
      app.transitionCandidate("JPM", "POSITION_OPEN", "bypass")
    ).rejects.toThrow("ACTION_REQUIRED");
    await expect(
      app.transitionCandidate("JPM", "WATCHLIST", " ")
    ).rejects.toThrow("REASON_REQUIRED");
    await expect(
      app.transitionCandidate("NVDA", "REJECTED", "review")
    ).rejects.toThrow("INVALID_TRANSITION");
  });
  it("allows staged Tier 1/Tier 2 review without quotas but requires known alignment evidence", async () => {
    await app.transitionCandidate("JPM", "WATCHLIST", "Manual inspection");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "JPM")?.history.at(-1)
        ?.reason
    ).toContain("Manual inspection");
    await expect(
      app.transitionCandidate("JPM", "SETUP_READY", "base unknown")
    ).rejects.toThrow("EVIDENCE_BLOCKED");
    await app.transitionCandidate(
      "AMZN",
      "BREAKOUT_CONFIRMED",
      "Completed base breakout reviewed"
    );
    expect(
      (await app.getCandidates()).find(c => c.ticker === "AMZN")?.phase
    ).toBe(3);
    expect(await app.getCandidates()).toHaveLength(10);
  });
  it("serializes concurrent duplicate proposals atomically", async () => {
    const results = await Promise.allSettled([
      app.saveProposal(inputs),
      app.saveProposal(inputs),
    ]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(await app.getProposals()).toHaveLength(1);
  });
});

describe("Independent additions, exits, stops, journal and discipline", () => {
  it("records multiple independent winning additions, never a fixed-count schedule", async () => {
    const before = await app.getPortfolio();
    await app.recordAddition("NVDA", 10, 190, 176, "First independent add");
    await app.recordAddition("NVDA", 5, 194, 182, "Second independent add");
    const after = await app.getPortfolio();
    expect(after.lots.filter(l => l.ticker === "NVDA")).toHaveLength(4);
    expect(after.cash).toBeCloseTo(before.cash - 10 * 190 - 5 * 194);
    expect(after.journal[0].detail).toContain("Second independent add");
    expect(after.lots.at(-1)?.fees).toBe(0);
  });
  it("blocks averaging down, nonexistent initial lot, oversized shares/risk and invalid stop", async () => {
    const before = await app.getPortfolio();
    await expect(
      app.recordAddition("NVDA", 10, 170, 160, "down")
    ).rejects.toThrow("AVERAGING_DOWN");
    await expect(app.recordAddition("GOOGL", 10, 330, 310, "")).rejects.toThrow(
      "ADDITION_BLOCKED"
    );
    await expect(
      app.recordAddition("NVDA", 1000, 190, 180, "")
    ).rejects.toThrow("ADDITION_RISK_CAP");
    await expect(app.recordAddition("NVDA", 10, 190, 191, "")).rejects.toThrow(
      "INVALID_STOP"
    );
    await expect(app.recordAddition("NVDA", 0.5, 190, 176, "")).rejects.toThrow(
      "WHOLE_SHARES"
    );
    expect(await app.getPortfolio()).toEqual(before);
  });
  it("blocks additions until a new initial lot is nominally risk-free", async () => {
    const p = await app.saveProposal(inputs);
    await app.recordFill(p.id, p.entry, 4, "new initial");
    await expect(
      app.recordAddition("GOOGL", 5, p.entry + 2, p.stop, "not risk-free")
    ).rejects.toThrow("INITIAL_NOT_RISK_FREE");
  });
  it("enforces 2% total-symbol ceiling and no-leverage gross exposure on additions", async () => {
    await app.recordAddition("NVDA", 10, 190, 40, "Large independent risk");
    await app.recordAddition("NVDA", 10, 194, 44, "Second risk");
    await expect(
      app.recordAddition("NVDA", 10, 198, 48, "third risk")
    ).rejects.toThrow("SYMBOL_RISK_CAP");
  });
  it("moves stops only upward below mark, records nominal risk warning and does not auto-exit", async () => {
    await app.moveStop("lot-seed-2", 172);
    expect(
      (await app.getPortfolio()).lots.find(l => l.id === "lot-seed-2")?.stop
    ).toBe(172);
    expect((await app.getPortfolio()).journal[0].detail).toContain(
      "gap and execution risk"
    );
    await expect(app.moveStop("lot-seed-2", 160)).rejects.toThrow(
      "STOP_LOOSENING"
    );
    await expect(app.moveStop("lot-seed-2", 200)).rejects.toThrow(
      "STOP_ABOVE_MARKET"
    );
    expect((await app.getPortfolio()).lots).toHaveLength(6);
  });
  it("partial exit proportionally allocates fees/initial risk, records realized R and preserves other lots", async () => {
    const before = await app.getPortfolio(),
      original = before.lots[0];
    await app.recordExit(original.id, 30, 191, 3, "Partial profit");
    const after = await app.getPortfolio(),
      remaining = after.lots.find(l => l.id === original.id)!,
      trade = after.trades[0];
    expect(remaining.shares).toBe(original.shares - 30);
    expect(remaining.initialRisk).toBeCloseTo(
      original.initialRisk * (1 - 30 / original.shares)
    );
    expect(trade.fees).toBeCloseTo(3 + (original.fees * 30) / original.shares);
    expect(trade.pnl).toBeCloseTo((191 - original.entry) * 30 - trade.fees);
    expect(trade.r).toBeCloseTo(trade.pnl / trade.initialRisk);
    expect(trade.note).toContain("Partial profit");
    expect(trade.note).toContain("not observed");
    expect(after.cash).toBeCloseTo(before.cash + 30 * 191 - 3);
    expect(after.journal[0].action).toBe("MANUAL_PARTIAL_EXIT");
    expect(after.lots).toHaveLength(6);
    expect((await app.getDiagnostics()).rows[0].r).toBeCloseTo(trade.r);
  });
  it("full exit closes only the selected lot; final symbol lot closes lifecycle", async () => {
    await app.recordExit("lot-seed-1", 180, 187, 4, "Initial exit");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "NVDA")?.state
    ).toBe("POSITION_OPEN");
    expect(
      (await app.getPortfolio()).lots.filter(l => l.ticker === "NVDA")
    ).toHaveLength(1);
    await app.recordExit("lot-seed-2", 60, 188, 4, "Final exit");
    expect(
      (await app.getCandidates()).find(c => c.ticker === "NVDA")?.state
    ).toBe("POSITION_CLOSED");
    expect(
      (await app.getPortfolio()).lots.filter(l => l.ticker === "NVDA")
    ).toEqual([]);
  });
  it("guards exit overfill/nonfinite values and keeps portfolio unchanged", async () => {
    const before = await app.getPortfolio();
    await expect(app.recordExit("lot-seed-1", 181, 190, 4, "")).rejects.toThrow(
      "EXIT_SHARES"
    );
    await expect(
      app.recordExit("lot-seed-1", 1, Number.NaN, 4, "")
    ).rejects.toThrow("INVALID_INPUT");
    expect(await app.getPortfolio()).toEqual(before);
  });
  it("records consideration/skipped notes without creating lots and sector reminders never auto-sell", async () => {
    const before = await app.getPortfolio();
    await app.addJournalNote(
      "AAPL",
      "ADDITION_SKIPPED",
      "Concentration already high"
    );
    const after = await app.getPortfolio();
    expect(after.lots).toEqual(before.lots);
    expect(after.reviewDue).toBe("2027-01-15");
    expect(after.journal[0].action).toBe("ADDITION_SKIPPED");
  });
  it("bias reviews are distinct, optional and not trade permission gates", async () => {
    const reviews = await app.getReviews();
    expect(reviews.map(r => r.bias)).toEqual([...BIAS_LABELS]);
    await app.saveReview({
      ...reviews[15],
      reviewed: true,
      note: "Pause before confirming",
      timestamp: null,
    });
    const saved = (await app.getReviews())[15];
    expect(saved.reviewed).toBe(true);
    expect(saved.timestamp).not.toBeNull();
    await app.saveReview({ ...saved, reviewed: false });
    expect((await app.getReviews())[15].timestamp).toBeNull();
    await expect(
      app.saveReview({
        bias: "Quality Score",
        reviewed: true,
        note: "",
        timestamp: null,
      })
    ).rejects.toThrow("UNKNOWN_BIAS");
    expect(
      (await app.calculateProposal(inputs)).checks.filter(
        c => c.status === "BLOCKED"
      )
    ).toEqual([]);
  });
  it("reset restores deterministic initial state after every kind of mutation", async () => {
    await app.recordAddition("NVDA", 10, 190, 176, "edit");
    await app.recordExit("lot-seed-3", 10, 488, 2, "exit");
    await app.moveStop("lot-seed-2", 170);
    const review = (await app.getReviews())[10];
    await app.saveReview({ ...review, reviewed: true, note: "edit" });
    await app.saveProposal(inputs);
    await app.resetDemo();
    expect(await app.getPortfolio()).toEqual(
      await new MockAppServices({ persist: false }).getPortfolio()
    );
    expect(await app.getProposals()).toEqual([]);
    expect(await app.getReviews()).toEqual(
      await new MockAppServices({ persist: false }).getReviews()
    );
  });
});

it("real-service workflow smoke: market → leaders → candidate → four charts → proposal → discipline → fill → portfolio → diagnostics", async () => {
  expect((await app.getMarket()).permissions.can_open_long).toBe(true);
  const leaders = rankSectors(await app.getSectors(), 3);
  expect(leaders[0].name).toBe("Technology");
  const candidates = await app.getCandidates();
  expect(
    candidates.filter(c => c.sector === leaders[0].name).length
  ).toBeGreaterThan(0);
  const candidate = candidates.find(c => c.ticker === "GOOGL")!;
  expect(candidate.state).toBe("BREAKOUT_CONFIRMED");
  for (const context of [
    "Monthly Analysis",
    "Weekly Analysis",
    "Daily Analysis",
    "Daily Execution",
  ] as ChartContext[])
    expect(
      (await app.getChart(candidate.ticker, context)).bars.length
    ).toBeGreaterThan(0);
  const preview = await app.calculateProposal(inputs);
  expect(preview.actualRisk).toBeLessThanOrEqual(preview.riskBudget);
  const review = (await app.getReviews())[0];
  await app.saveReview({
    ...review,
    reviewed: true,
    note: "Evidence reviewed without a quality score",
  });
  const proposal = await app.saveProposal(inputs);
  await app.recordFill(proposal.id, proposal.entry, 4, "Smoke manual fill");
  expect(
    (await app.getPortfolio()).lots.some(l => l.ticker === candidate.ticker)
  ).toBe(true);
  expect((await app.getDiagnostics()).rows.length).toBeGreaterThan(0);
});

describe("Seed coherence regressions", () => {
  it("market SMA200 and five-bar slope changes reconstruct exactly from SPX charts", async () => {
    const market = await app.getMarket();
    for (const observation of market.observations) {
      const chart = await app.getChart(
        "SPX",
        observation.timeframe === "Daily" ? "Daily Analysis" : "Weekly Analysis"
      );
      const mean = (end: number) =>
        chart.bars
          .slice(end - 200, end)
          .reduce((sum, bar) => sum + bar.close, 0) / 200;
      expect(observation.sma200).toBeCloseTo(mean(chart.bars.length), 6);
      expect(observation.slopeChange).toBeCloseTo(
        mean(chart.bars.length) -
          mean(chart.bars.length - market.settings.slopeLookback),
        2
      );
    }
    const daily = await app.getChart("SPX", "Daily Analysis");
    expect(market.change).toBeCloseTo(
      daily.bars.at(-1)!.close - daily.bars.at(-2)!.close
    );
  });
  it("each Current sector rank matches its sorted 3-month rank and rotation uses the prior column", async () => {
    const sectors = await app.getSectors();
    for (const sector of rankSectors(sectors, 3)) {
      expect(sector.rankHistory.at(-1)).toBe(sector.rank);
      expect(sector.rankChange).toBe(sector.rankHistory.at(-2)! - sector.rank);
    }
    for (let column = 0; column < 6; column++)
      expect(new Set(sectors.map(s => s.rankHistory[column])).size).toBe(10);
  });
  it("candidate change uses percentage-point units expected by quote UI", async () => {
    const candidates = await app.getCandidates();
    expect(candidates.slice(0, 3).map(c => c.change)).toEqual([0.8, 0.4, -0.3]);
  });
  it("persistence cannot promote unknown proprietary evidence or invent stock quotes", async () => {
    const storage = new MemoryStorage(),
      state = seedState();
    state.candidates[0].evidence.at(-1)!.status = "PASS";
    state.candidates[0].price = 999999;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    const loaded = await new MockAppServices({ storage }).getCandidates();
    expect(loaded[0].evidence.at(-1)!.status).toBe("UNKNOWN");
    expect(loaded[0].price).toBe(186.4);
  });
});

it("manual addition stops do not inherit an ATR formula and persist the honest label", async () => {
  const storage = new MemoryStorage(),
    first = new MockAppServices({ storage });
  await first.recordAddition("NVDA", 10, 190, 176, "Independent manual stop");
  expect((await first.getPortfolio()).lots.at(-1)?.stopMethod).toBe(
    "Manual price level"
  );
  const restored = new MockAppServices({ storage });
  expect((await restored.getPortfolio()).lots.at(-1)?.stopMethod).toBe(
    "Manual price level"
  );
  expect((await restored.getPortfolio()).journal[0].detail).toContain(
    "No ATR/Donchian formula inferred"
  );
});
