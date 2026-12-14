import type {
  Backtest,
  Candidate,
  ChartContext,
  ChartData,
  DataStatus,
  Diagnostics,
  DisciplineReview,
  Indicator,
  Market,
  MethodologyRule,
  Portfolio,
  Proposal,
  Sector,
  Trade,
} from "../contracts";
import {
  BIAS_LABELS,
  diagnosticMetrics,
  marketPermissions,
  marketRegime,
} from "../../domain";

export const DEMO_SESSION = "2026-12-11";
export const DEMO_NOW = "2026-12-14T14:35:00.000Z";
export const DEMO_FILL_SESSION = "2026-12-14";
export const DATA_COMMIT = "demo-c91e7b2";
export const DEMO_VERSION = "phoenix-demo-2.1";
const round = (n: number) => Math.round(n * 100) / 100;
export const clone = <T>(value: T): T => structuredClone(value);

export function seedMarket(): Market {
  // Chart generation depends on candidates/sectors, never on seedMarket: no recursion.
  const observations: Market["observations"] = (
    ["Daily", "Weekly"] as const
  ).map(timeframe => {
    const chart = seedChart(
      "SPX",
      timeframe === "Daily" ? "Daily Analysis" : "Weekly Analysis"
    );
    const mean = (end: number) =>
      chart.bars
        .slice(end - 200, end)
        .reduce((sum, bar) => sum + bar.close, 0) / 200;
    const sma200 = mean(chart.bars.length),
      previous = mean(chart.bars.length - 5);
    const close = chart.bars.at(-1)!.close,
      slopeChange = sma200 - previous;
    return {
      timeframe,
      close,
      sma200: round(sma200),
      slopeChange: round(slopeChange),
      slope:
        Math.abs((slopeChange / previous) * 100) <= 0.05
          ? "FLAT"
          : slopeChange > 0
            ? "RISING"
            : "FALLING",
      position: close > sma200 ? "ABOVE" : close < sma200 ? "BELOW" : "NEAR",
    };
  });
  const market: Market = {
    symbol: "SPX",
    name: "S&P 500 · DEMO DATA",
    session: DEMO_SESSION,
    close: 6824.12,
    change: 24.68,
    changePercent: round((24.68 / (6824.12 - 24.68)) * 100),
    observations,
    regime: marketRegime(observations),
    fresh: true,
    valid: true,
    permissions: {
      can_scan: false,
      can_open_long: false,
      can_add_position: false,
      can_place_new_entry_order: false,
      reasons: [],
    },
    settings: { slopeLookback: 5, flatTolerance: 0.05 },
    events: [
      {
        time: "16:10",
        title: "Completed EOD snapshot",
        detail:
          "Synthetic 11 Dec 2026 session; freshness is relative to this fixed demo, not live markets.",
        kind: "DATA",
      },
      {
        time: "16:12",
        title: "Long permission available",
        detail:
          "Daily and Weekly 200 SMAs rising; both completed closes above. Engineering-provisional rule.",
        kind: "MARKET",
      },
      {
        time: "16:15",
        title: "Sector cycle review",
        detail:
          "18-month portfolio review due soon. Context only; no automatic liquidation or rebalance.",
        kind: "REVIEW",
      },
    ],
  };
  market.permissions = marketPermissions(market);
  return market;
}

export function seedSectors(): Sector[] {
  const spyReturns = { 1: 2.4, 3: 6.2, 6: 12.8, 12: 18.6 };
  const records: [string, string, number[], number[], string][] = [
    [
      "Technology",
      "XLK",
      [5.8, 14.2, 24.7, 34.8],
      [3, 2, 2, 1, 1, 2],
      "#1f5745",
    ],
    [
      "Communication Services",
      "XLC",
      [4.3, 11.8, 20.4, 29.2],
      [5, 4, 3, 2, 2, 1],
      "#37816b",
    ],
    [
      "Financials",
      "XLF",
      [3.5, 8.5, 16.9, 24.6],
      [6, 5, 5, 4, 3, 4],
      "#578c80",
    ],
    [
      "Consumer Discretionary",
      "XLY",
      [2.8, 7.9, 14.6, 21.3],
      [4, 3, 4, 3, 4, 3],
      "#75a095",
    ],
    [
      "Health Care",
      "XLV",
      [1.9, 5.4, 10.2, 15.8],
      [2, 6, 6, 5, 5, 6],
      "#667e90",
    ],
    ["Materials", "XLB", [1.2, 4.8, 8.9, 11.4], [7, 7, 7, 6, 6, 5], "#819c72"],
    ["Utilities", "XLU", [0.7, 3.1, 7.4, 10.6], [8, 8, 8, 7, 7, 8], "#a5ab86"],
    [
      "Consumer Staples",
      "XLP",
      [0.2, 2.4, 5.2, 8.1],
      [9, 9, 9, 8, 8, 7],
      "#b1a586",
    ],
    [
      "Real Estate",
      "XLRE",
      [-0.8, 0.6, 3.4, 5.7],
      [10, 10, 10, 10, 9, 10],
      "#b19a8a",
    ],
    ["Energy", "XLE", [-2.1, -1.7, 1.8, 3.9], [1, 1, 1, 9, 10, 9], "#bc8972"],
  ];
  return records.map(([name, benchmark, r, rankHistory, color], index) => ({
    name,
    benchmark,
    returns: { 1: r[0], 3: r[1], 6: r[2], 12: r[3] },
    spyReturns: { ...spyReturns },
    rankHistory: [...rankHistory.slice(1), index + 1],
    color,
  }));
}

export function seedCandidates(): Candidate[] {
  const records: [
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    Candidate["state"],
    Candidate["phase"],
  ][] = [
    [
      "NVDA",
      "NVIDIA",
      "Technology",
      "Semiconductors",
      186.4,
      31.6,
      4.8,
      "POSITION_OPEN",
      4,
    ],
    [
      "MSFT",
      "Microsoft",
      "Technology",
      "Software",
      486.2,
      17.8,
      7.2,
      "POSITION_OPEN",
      4,
    ],
    [
      "AAPL",
      "Apple",
      "Technology",
      "Consumer electronics",
      258.1,
      19.2,
      4.1,
      "POSITION_OPEN",
      4,
    ],
    [
      "GOOGL",
      "Alphabet",
      "Communication Services",
      "Internet services",
      326.8,
      25.4,
      5.6,
      "BREAKOUT_CONFIRMED",
      3,
    ],
    [
      "META",
      "Meta Platforms",
      "Communication Services",
      "Internet services",
      714.6,
      14.8,
      12.8,
      "WATCHLIST",
      2,
    ],
    [
      "AMZN",
      "Amazon",
      "Consumer Discretionary",
      "Broadline retail",
      244.3,
      13.6,
      4.7,
      "SETUP_READY",
      2,
    ],
    [
      "JPM",
      "JPMorgan Chase",
      "Financials",
      "Banks",
      312.5,
      11.9,
      4.4,
      "CANDIDATE",
      1,
    ],
    [
      "XOM",
      "Exxon Mobil",
      "Energy",
      "Integrated energy",
      113.8,
      -3.2,
      2.1,
      "NOT_ALIGNED",
      2,
    ],
    [
      "LLY",
      "Eli Lilly",
      "Health Care",
      "Pharmaceuticals",
      936.4,
      8.9,
      17.2,
      "BLOCKED_EVENT_RISK",
      2,
    ],
    [
      "PLTR",
      "Palantir",
      "Unmapped",
      "Software / pending classification",
      172.6,
      36.1,
      6.4,
      "CANDIDATE",
      1,
    ],
  ];
  const sectors = seedSectors();
  return records.map(
    (
      [ticker, name, sector, industry, price, stockReturn, atr, state, phase],
      i
    ) => {
      const mapping = sectors.find(s => s.name === sector);
      const volume = [
        42800000, 21300000, 36500000, 19800000, 12600000, 33100000, 8400000,
        16200000, 3200000, 51400000,
      ][i];
      const alignment =
        ticker === "XOM"
          ? "NOT_ALIGNED"
          : ticker === "PLTR"
            ? "UNKNOWN"
            : "ALIGNED";
      const eventRisk =
        ticker === "LLY" ? "EARNINGS" : ticker === "PLTR" ? "UNKNOWN" : "CLEAR";
      const candidate: Candidate = {
        ticker,
        name,
        sector,
        benchmark: mapping?.benchmark ?? null,
        industry,
        price,
        change: i % 3 === 0 ? 0.8 : i % 3 === 1 ? 0.4 : -0.3,
        volume,
        dollarVolume: round(volume * price),
        dailyPosition: ticker === "XOM" ? "BELOW" : "ABOVE",
        weeklyPosition: "ABOVE",
        dailySlope: ticker === "XOM" ? "FALLING" : "RISING",
        weeklySlope: "RISING",
        alignment,
        stockReturn,
        spyReturn: 6.2,
        sectorReturn: mapping?.returns[3] ?? null,
        phase,
        state,
        eventRisk,
        earningsDays:
          ticker === "LLY" ? 9 : ticker === "PLTR" ? null : 32 + i * 3,
        atr,
        breakoutHigh: round(price + atr * 0.35),
        donchianLow: round(price - atr * 3.3),
        evidence: [
          {
            label: "Share liquidity (20-session demo mean)",
            status: volume >= 1000000 ? "PASS" : "FAIL",
            reason: `${volume.toLocaleString("en-US")} shares; source indicative threshold ~1M, lookback provisional. Dollar volume is separate.`,
            filter: 1,
          },
          {
            label: "Daily / Weekly 200 SMA price and slope",
            status: ticker === "XOM" ? "FAIL" : "PASS",
            reason:
              ticker === "XOM"
                ? "Daily close below a falling 200 SMA."
                : "Both prices above rising averages in the completed synthetic snapshot.",
            filter: 1,
          },
          {
            label: "Base / ATH breakout context",
            status: phase >= 2 ? "PASS" : "UNKNOWN",
            reason:
              phase >= 2
                ? "Seeded four-month base; chart evidence available."
                : "Manual base-duration review pending; not silently passed.",
            filter: 1,
          },
          {
            label: "14-day earnings / M&A exclusion",
            status:
              eventRisk === "CLEAR"
                ? "PASS"
                : eventRisk === "EARNINGS"
                  ? "FAIL"
                  : "UNKNOWN",
            reason:
              eventRisk === "CLEAR"
                ? "No known earnings in the next 14 days or M&A in this sample."
                : eventRisk === "EARNINGS"
                  ? "Synthetic earnings in 9 days: new entries blocked."
                  : "Event calendar not verified; entry blocked until resolved.",
            filter: 1,
          },
          {
            label: "Monthly / Weekly / Daily alignment",
            status:
              alignment === "ALIGNED"
                ? "PASS"
                : alignment === "NOT_ALIGNED"
                  ? "FAIL"
                  : "UNKNOWN",
            reason:
              alignment === "ALIGNED"
                ? "Manual multi-timeframe review recorded."
                : alignment === "NOT_ALIGNED"
                  ? "Daily direction conflicts with Weekly."
                  : "Monthly review is pending.",
            filter: 2,
          },
          {
            label: "Sector benchmark mapping",
            status: mapping ? "PASS" : "UNKNOWN",
            reason: mapping
              ? `Source taxonomy maps ${sector} → ${mapping.benchmark}; contextual RS, not a hard exclusion.`
              : "Mapping unavailable. Keep candidate visible and RS unknown.",
            filter: 2,
          },
          {
            label: "Known quality-review evidence",
            status: "PASS",
            reason:
              "Readable price history and manually reviewed base context; no invented numerical quality score.",
            filter: 3,
          },
          {
            label: "Proprietary Trend Filter / full Blueprint checklist",
            status: "UNKNOWN",
            reason:
              "Formula and complete criteria not supplied. Charts remain available; never fabricate a PASS.",
            filter: 3,
          },
        ],
        history: [
          {
            date: "2026-11-23",
            state: "CANDIDATE",
            reason: "SCAN_SEED: included in deterministic Tier 1 universe.",
          },
          {
            date: DEMO_SESSION,
            state,
            reason:
              state === "BLOCKED_EVENT_RISK"
                ? "EARNINGS_14D: calendar exclusion."
                : state === "NOT_ALIGNED"
                  ? "MTF_CONFLICT: Daily direction differs."
                  : "DEMO_REVIEW: synthetic lifecycle evidence recorded.",
          },
        ],
      };
      return candidate;
    }
  );
}

export function seedTrades(): Trade[] {
  const records: [string, number, number, number, number, number, string][] = [
    ["NVDA", 120, 128, 164, 2100, 5800, "2026-10-23"],
    ["MSFT", 60, 392, 378, 480, 620, "2026-09-18"],
    ["AAPL", 100, 205, 236, 900, 4700, "2026-08-14"],
    ["XOM", 90, 121, 113, 780, 240, "2026-07-17"],
    ["META", 25, 610, 668, 460, 2700, "2026-06-19"],
    ["AMZN", 80, 214, 204, 860, 520, "2026-05-22"],
    ["GOOGL", 70, 244, 282, 510, 3880, "2026-04-17"],
    ["JPM", 55, 274, 283, 320, 1100, "2026-03-20"],
  ];
  const candidates = seedCandidates();
  return records.map(([ticker, shares, entry, exit, mae, mfe, date], i) => {
    const fees = 8,
      initialRisk = shares * (i % 2 === 0 ? 12 : 10),
      pnl = round((exit - entry) * shares - fees);
    return {
      id: `trade-seed-${i + 1}`,
      ticker,
      lotKind: i === 4 ? "ADDITION" : "INITIAL",
      shares,
      entry,
      exit,
      fees,
      initialRisk,
      pnl,
      r: pnl / initialRisk,
      date,
      sector: candidates.find(c => c.ticker === ticker)!.sector,
      regime: i === 3 ? "TRANSITION" : "BULLISH",
      stopMethod: i % 2 ? "Donchian 20 Low" : "ATR × 3",
      reason:
        pnl < 0
          ? "STOP_EXIT: failed breakout"
          : "TRAIL_EXIT: manual recorded exit",
      mae,
      mfe,
      postExit: {
        5: round(1.1 + i * 0.3),
        10: round(2.6 + i * 0.4),
        20: round(4.1 + i * 0.5),
      },
      note: "SAMPLE closed trade; excursions are whole-lot dollars, post-exit favorable price movement is percent.",
    };
  });
}

export function seedPortfolio(): Portfolio {
  const candidates = seedCandidates();
  const records: [
    string,
    "INITIAL" | "ADDITION",
    number,
    number,
    number,
    string,
  ][] = [
    ["NVDA", "INITIAL", 180, 142, 142, "2026-08-03"],
    ["NVDA", "ADDITION", 60, 172, 158, "2026-10-19"],
    ["MSFT", "INITIAL", 80, 405, 410, "2026-08-10"],
    ["MSFT", "ADDITION", 20, 454, 442, "2026-10-26"],
    ["AAPL", "INITIAL", 120, 220, 222, "2026-08-17"],
    ["AAPL", "ADDITION", 40, 244, 232, "2026-11-02"],
  ];
  const lots = records.map(
    ([ticker, kind, shares, entry, stop, entryDate], i) => {
      const c = candidates.find(c => c.ticker === ticker)!;
      return {
        id: `lot-seed-${i + 1}`,
        ticker,
        kind,
        shares,
        entry,
        marketPrice: c.price,
        stop,
        initialRisk: shares * (kind === "INITIAL" ? 15 : entry - stop) + 8,
        stopMethod: "ATR × 3" as const,
        entryDate,
        fees: 4,
        note:
          kind === "INITIAL"
            ? "Initial stop moved to nominal risk-free; gaps and fees remain."
            : "Independent winning-position addition; no fixed count/schedule.",
        sector: c.sector,
        correlatedGroup: "US mega-cap growth",
      };
    }
  );
  const equity = 250000,
    gross = lots.reduce((sum, lot) => sum + lot.marketPrice * lot.shares, 0);
  return {
    equity,
    cash: round(equity - gross),
    lots,
    trades: seedTrades(),
    journal: [
      {
        id: "journal-seed-1",
        date: "2026-11-02",
        ticker: "AAPL",
        action: "ADDITION",
        detail:
          "40 shares manually confirmed after initial nominal breakeven; independent lot.",
      },
      {
        id: "journal-seed-2",
        date: "2026-12-10",
        ticker: "MSFT",
        action: "STOP_MOVED",
        detail:
          "Initial stop raised to $410.00; nominal risk-free is not guaranteed risk-free.",
      },
      {
        id: "journal-seed-3",
        date: DEMO_SESSION,
        ticker: "GOOGL",
        action: "BREAKOUT_CONFIRMED",
        detail:
          "Completed breakout bar reviewed; any Buy Stop can fill only in a subsequent session.",
      },
    ],
    reviewDue: "2027-01-15",
    cycleStarted: "2025-07-15",
  };
}

export function seedReviews(): DisciplineReview[] {
  return BIAS_LABELS.map((bias, i) => ({
    bias,
    reviewed: i < 5,
    note:
      i === 0
        ? "Check conviction against disconfirming evidence; this is reflection, not a stock score."
        : "",
    timestamp: i < 5 ? "2026-12-11T21:20:00.000Z" : null,
  }));
}

export function seedIndicators(): Indicator[] {
  const records: [
    string,
    Indicator["timeframe"],
    Indicator["status"],
    string,
  ][] = [
    [
      "H.O.T",
      "Monthly",
      "UNKNOWN_DEFINITION",
      "Proprietary abbreviation: no supplied definition.",
    ],
    [
      "pyHL",
      "Monthly",
      "UNKNOWN_DEFINITION",
      "Source abbreviation unresolved; separately show transparent previous-calendar-year extrema.",
    ],
    [
      "ATH",
      "Monthly",
      "IMPLEMENTED",
      "Maximum high across available synthetic history; not a verified lifetime ATH.",
    ],
    [
      "55-Day+ BO",
      "Monthly",
      "NOT_IMPLEMENTED",
      "Known label; precise breakout and lookback criteria need confirmation.",
    ],
    [
      "mPiv9 Levels",
      "Monthly",
      "UNKNOWN_DEFINITION",
      "No supplied pivot formula.",
    ],
    ["RNs", "Monthly", "UNKNOWN_DEFINITION", "Source abbreviation unresolved."],
    [
      "w200sma",
      "Weekly",
      "IMPLEMENTED",
      "Arithmetic mean of last 200 completed weekly closes.",
    ],
    [
      "wTF50",
      "Weekly",
      "UNKNOWN_DEFINITION",
      "Proprietary Trend Filter formula not supplied; not SMA 50.",
    ],
    [
      "wPiv11 Levels",
      "Weekly",
      "UNKNOWN_DEFINITION",
      "No supplied pivot formula.",
    ],
    [
      "wPiv4 Levels",
      "Weekly",
      "UNKNOWN_DEFINITION",
      "No supplied pivot formula.",
    ],
    [
      "d200sma",
      "Daily",
      "IMPLEMENTED",
      "Arithmetic mean of last 200 completed daily closes.",
    ],
    [
      "dTF50",
      "Daily",
      "UNKNOWN_DEFINITION",
      "Proprietary Trend Filter formula not supplied.",
    ],
    [
      "d20sma",
      "Daily",
      "IMPLEMENTED",
      "Arithmetic mean of last 20 completed daily closes.",
    ],
    [
      "dwPiv Levels",
      "Daily",
      "UNKNOWN_DEFINITION",
      "No supplied pivot formula.",
    ],
    [
      "Volume",
      "Daily",
      "IMPLEMENTED",
      "Synthetic shares traded per completed bar; not dollar volume.",
    ],
    ["BoS", "Daily", "UNKNOWN_DEFINITION", "No supplied definition."],
    [
      "w20sma (configurable)",
      "Weekly",
      "IMPLEMENTED",
      "Arithmetic mean of last 20 completed weekly closes; source variants differ.",
    ],
    [
      "SMA 50 (transparent)",
      "Weekly",
      "IMPLEMENTED",
      "Arithmetic mean of last 50 completed closes, not the proprietary Trend Filter.",
    ],
  ];
  return records.map(([label, timeframe, status, formula]) => ({
    label,
    timeframe,
    status,
    formula,
    source:
      "Supplied Phoenix frontend specification · DEMO registry; no invented proprietary definitions.",
  }));
}

export function seedChart(ticker: string, context: ChartContext): ChartData {
  const candidate = seedCandidates().find(c => c.ticker === ticker);
  const close =
    ticker === "SPX" ? 6824.12 : ticker === "SPY" ? 682.41 : candidate?.price;
  if (close === undefined) throw new Error(`UNKNOWN_SYMBOL: ${ticker}`);
  const monthly = context === "Monthly Analysis",
    weekly = context === "Weekly Analysis";
  const count = monthly ? 84 : weekly ? 260 : 520;
  const dates: string[] = [];
  let day = new Date(`${DEMO_SESSION}T00:00:00Z`);
  if (monthly) {
    for (let i = count - 1; i >= 0; i--) {
      const date = new Date(Date.UTC(2026, 10 - i + 1, 0));
      dates.push(date.toISOString().slice(0, 10));
    }
  } else {
    while (dates.length < count) {
      if (
        day.getUTCDay() !== 0 &&
        day.getUTCDay() !== 6 &&
        (!weekly || day.getUTCDay() === 5)
      )
        dates.unshift(day.toISOString().slice(0, 10));
      day.setUTCDate(day.getUTCDate() - 1);
    }
  }
  const phase =
    [...ticker].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 11;
  const shape = (i: number) =>
    0.62 +
    (0.38 * i) / (count - 1) +
    Math.sin(i * 0.19 + phase) * 0.019 +
    Math.cos(i * 0.047) * 0.022;
  const scale = close / shape(count - 1);
  const bars = dates.map((time, i) => {
    const c = round(shape(i) * scale),
      o = round(c * (1 + Math.sin(i * 1.7 + phase) * 0.006)),
      spread = close * (monthly ? 0.023 : weekly ? 0.014 : 0.007);
    return {
      time,
      open: o,
      high: round(Math.max(o, c) + spread * (0.6 + (i % 5) * 0.1)),
      low: round(Math.min(o, c) - spread * (0.5 + (i % 7) * 0.08)),
      close: c,
      volume: Math.round(
        (candidate?.volume ?? 78000000) * (0.65 + (i % 13) * 0.057)
      ),
    };
  });
  if (!monthly && !weekly && candidate)
    bars[bars.length - 1].high = Math.max(
      candidate.breakoutHigh,
      bars[bars.length - 1].open,
      close
    );
  if (ticker === "SPX" && !monthly) {
    // Preserve final close while making chart SMA200 equal the market snapshot.
    const target = weekly ? 5238.16 : 6381.47;
    const mean =
      bars.slice(-200).reduce((sum, bar) => sum + bar.close, 0) / 200;
    const factor = (target - close) / (mean - close);
    for (const bar of bars) {
      bar.open = round(close + (bar.open - close) * factor);
      bar.high = round(close + (bar.high - close) * factor);
      bar.low = round(close + (bar.low - close) * factor);
      bar.close = round(close + (bar.close - close) * factor);
    }
    if (!weekly) {
      const prior = bars.at(-2)!;
      prior.close = round(close - 24.68);
      prior.high = Math.max(prior.high, prior.open, prior.close);
      prior.low = Math.min(prior.low, prior.open, prior.close);
    }
    const delta = round(
      target * 200 - bars.slice(-200).reduce((sum, bar) => sum + bar.close, 0)
    );
    const correction = bars.at(-200)!;
    correction.open = round(correction.open + delta);
    correction.high = round(correction.high + delta);
    correction.low = round(correction.low + delta);
    correction.close = round(correction.close + delta);
  }
  const previous = bars.filter(bar => bar.time.startsWith("2025"));
  return {
    ticker,
    context,
    bars,
    previousYearHigh: Math.max(...previous.map(bar => bar.high)),
    previousYearLow: Math.min(...previous.map(bar => bar.low)),
    source:
      "DEMO DATA · deterministic synthetic OHLCV; weekdays-only calendar (not exchange holiday adjusted); Monthly through Nov 2026, Daily/Weekly through 11 Dec. Price returns only.",
  };
}

export function seedDiagnostics(trades = seedTrades()): Diagnostics {
  return {
    rows: trades.map((t, i) => ({
      id: t.id,
      ticker: t.ticker,
      sector: t.sector,
      regime: t.regime,
      pnl: t.pnl,
      ...diagnosticMetrics(t),
      mae: t.mae,
      mfe: t.mfe,
      category: !t.id.startsWith("trade-seed-")
        ? "Manual exit — excursions / forward horizons unobserved"
        : t.pnl < 0
          ? "False breakout"
          : i % 3 === 0
            ? "Early exit / missed upside"
            : "Profit giveback",
      stopMethod: t.stopMethod,
      date: t.date,
      lotKind: t.lotKind,
      rsBucket: !t.id.startsWith("trade-seed-")
        ? "Not measured"
        : i % 2
          ? "SPY laggard"
          : "SPY leader",
      setup: !t.id.startsWith("trade-seed-")
        ? "Manual exit; path context not measured"
        : "4-month base breakout",
      version: DEMO_VERSION,
    })),
    hypotheses: [
      {
        id: "hyp-1",
        observation:
          "Two failed breakouts have negative stock RS in this sample.",
        trades: 2,
        rule: "Shadow-test RS > SPY, not a live hard filter.",
        tradeoff:
          "May miss early emerging trends; no causal inference from tiny sample.",
        result:
          "SAMPLE experiment only; no actual optimization or out-of-sample proof.",
        decision: "RESEARCH — no rule adoption",
      },
      {
        id: "hyp-2",
        observation: "Four winners show favorable movement after exit.",
        trades: 4,
        rule: "Compare Donchian one-close vs two-close exits on the same path.",
        tradeoff: "Reduced early exits may increase loss and profit giveback.",
        result:
          "Retrospective shadow comparison pending; upside not guaranteed capturable.",
        decision: "PENDING — keep baseline",
      },
    ],
    period: "2026-03-20 — 2026-12-14 (fixed demo)",
    universe:
      "10 synthetic US candidates; realized-trade diagnostics, no live universe",
    dataCommit: DATA_COMMIT,
    version: DEMO_VERSION,
  };
}

export function seedBacktests(): Backtest[] {
  return [false, true].map(experiment => {
    const monthlyReturns = Array.from({ length: 72 }, (_, i) =>
      round(
        1.05 +
          Math.sin(i * 0.67) * 3.3 +
          Math.cos(i * 0.21) * 1.9 +
          (experiment ? 0.1 + Math.sin(i) * 0.35 : 0)
      )
    );
    let value = 100000,
      benchmark = 100000,
      peak = 100000;
    const equity: Backtest["equity"] = [
      { date: "2020-11-30", value, benchmark, drawdown: 0 },
    ];
    monthlyReturns.forEach((r, i) => {
      value *= 1 + r / 100;
      benchmark *= 1 + (0.88 + Math.sin(i * 0.58) * 4.1) / 100;
      peak = Math.max(peak, value);
      const date = new Date(Date.UTC(2020, 11 + i + 1, 0))
        .toISOString()
        .slice(0, 10);
      equity.push({
        date,
        value: round(value),
        benchmark: round(benchmark),
        drawdown: (value / peak - 1) * 100,
      });
    });
    const mean = monthlyReturns.reduce((a, b) => a + b, 0) / 72;
    const std = Math.sqrt(
      monthlyReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / 71
    );
    const downside = Math.sqrt(
      monthlyReturns.reduce((a, b) => a + Math.min(0, b) ** 2, 0) / 72
    );
    const cagr = ((value / 100000) ** (1 / 6) - 1) * 100,
      drawdown = Math.abs(Math.min(...equity.map(e => e.drawdown)));
    // Synthetic closed-trade R sample, not outputs from an executed trading engine.
    const rs = Array.from({ length: 64 }, (_, i) =>
      i % 5 < 3
        ? 0.6 + (i % 7) * 0.35 + (experiment ? 0.06 : 0)
        : -0.65 - (i % 3) * 0.15
    );
    const wins = rs.filter(r => r > 0),
      losses = rs.filter(r => r < 0),
      avgR = rs.reduce((a, b) => a + b, 0) / rs.length,
      sorted = [...rs].sort((a, b) => a - b);
    const annualReturns: Backtest["annualReturns"] = [];
    for (let year = 2021; year <= 2026; year++) {
      const end = equity.filter(e => e.date.startsWith(String(year))).at(-1)!;
      const prior = equity
        .filter(e => Number(e.date.slice(0, 4)) < year)
        .at(-1)!;
      annualReturns.push({
        year: year === 2026 ? "2026 YTD (Nov)" : String(year),
        strategy: (end.value / prior.value - 1) * 100,
        benchmark: (end.benchmark / prior.benchmark - 1) * 100,
      });
    }
    return {
      id: experiment ? "research-atr4" : "research-baseline",
      name: experiment
        ? "ATR × 4 sensitivity · SAMPLE"
        : "ATR × 3 baseline · SAMPLE",
      kind: experiment ? "EXPERIMENT" : "BASELINE",
      period: "2020-11-30 — 2026-11-30",
      cagr,
      drawdown,
      sharpe: (mean / std) * Math.sqrt(12),
      sortino: (mean / downside) * Math.sqrt(12),
      calmar: cagr / drawdown,
      profitFactor:
        wins.reduce((a, b) => a + b, 0) /
        Math.abs(losses.reduce((a, b) => a + b, 0)),
      expectancy: avgR,
      winRate: (wins.length / rs.length) * 100,
      avgR,
      medianR: (sorted[31] + sorted[32]) / 2,
      exposure: experiment ? 48.6 : 46.2,
      turnover: experiment ? 1.7 : 1.9,
      trades: rs.length,
      equity,
      annualReturns,
      monthlyReturns,
      phases: [
        { name: "Development", period: "2020-12 — 2023-12" },
        { name: "Walk-forward", period: "2024-01 — 2025-12" },
        { name: "Out-of-sample (synthetic only)", period: "2026-01 — 2026-11" },
      ],
      trials: Array.from({ length: 8 }, (_, i) => ({
        id: i + 1,
        atr: 3 + (i % 3) * 0.5,
        window: [20, 40, 55, 80][i % 4],
        cagr: round(cagr - 1.2 + Math.sin(i) * 1.1),
        drawdown: round(drawdown + Math.cos(i) * 0.8),
      })),
    };
  });
}

export function seedMethodology(): MethodologyRule[] {
  const records: [string, MethodologyRule["classification"], string, string][] =
    [
      [
        "Long-only trend direction matrix",
        "SOURCE_CONFIRMED",
        "Daily/Weekly rising → bullish; falling → bearish; disagreement → transition.",
        "Source direction only; no invented sideways range rule.",
      ],
      [
        "Provisional Long permission",
        "ENGINEERING_PROVISIONAL",
        "Both prices above rising 200 SMAs; data valid and fresh.",
        "Permission is separate from regime and does not auto-liquidate holdings.",
      ],
      [
        "Price-return RS and sector mapping",
        "ENGINEERING_PROVISIONAL",
        "Same-window stock/sector return minus SPY; 10 source sector labels.",
        "Not dividend-inclusive returns, not a complete standardized taxonomy, not hard screening quotas.",
      ],
      [
        "16 behavioral biases",
        "SOURCE_CONFIRMED",
        "Separate reflective checklist; no stock-quality score.",
        "Never treated as 16 stock-quality criteria or psychological diagnosis.",
      ],
      [
        "1% sizing default / 2% ceiling",
        "ENGINEERING_PROVISIONAL",
        "Whole shares; cash cap; absolute dollar buffer; costs/slippage.",
        "Entry high + buffer; stop alternatives explicit. No leverage or same-bar fill.",
      ],
      [
        "Nominal risk-free initial lot before additions",
        "SOURCE_CONFIRMED",
        "Winning symbol only; initial stops at entry or higher.",
        "Independent lots; never average down; gap and execution risk remain.",
      ],
      [
        "Proprietary Trend Filter",
        "UNRESOLVED",
        "UNKNOWN_DEFINITION; no formula fabricated.",
        "wTF50/dTF50 are not silently replaced with SMA50.",
      ],
      [
        "LTI",
        "UNRESOLVED",
        "Not implemented.",
        "Source proprietary formula not supplied.",
      ],
      [
        "Full Blueprint high-probability checklist",
        "UNRESOLVED",
        "Known evidence only, missing evidence UNKNOWN.",
        "Missing Filter 3 rules do not block ordinary chart browsing or fabricate a quality score.",
      ],
      [
        "H.O.T / pyHL / pivot / RNs / BoS abbreviations",
        "UNRESOLVED",
        "Registry labels retained; no proprietary formulas.",
        "Previous calendar-year extrema are a separate transparent chart overlay, not a guessed pyHL formula.",
      ],
      [
        "Slope lookback / flat tolerance",
        "UNRESOLVED",
        "Configurable demo: 5 bars / 0.05%.",
        "Not a source-confirmed Sublime parameter; flat is not automatically SIDEWAYS.",
      ],
      [
        "10–20% above/below entry-bar phrase",
        "UNRESOLVED",
        "Not implemented literally; user selects absolute-dollar buffer.",
        "Ambiguous source wording requires clarification.",
      ],
      [
        "Initial / trailing stop variants",
        "UNRESOLVED",
        "ATR × 3, ATR × 4 or Donchian 20 Low initial stops.",
        "Donchian one/two closes and SMA20 trailing comparisons are research variants, not universal canonical rules.",
      ],
      [
        "Compound trigger / spacing",
        "UNRESOLVED",
        "Manual winning additions guarded by nominal risk-free initial lot.",
        "No hard-coded addition count or schedule; exact trigger remains unconfirmed.",
      ],
      [
        "Risk per day 4–8%",
        "UNRESOLVED",
        "Informational only; not enforced.",
        "Calculation is undefined in the source.",
      ],
      [
        "Maximum risk allocation 10–20%",
        "UNRESOLVED",
        "Informational only; not enforced.",
        "No defined portfolio-risk calculation; do not reinterpret exposure as risk.",
      ],
      [
        "20% CFD / spread-betting exposure mapping",
        "UNRESOLVED",
        "Not applicable to cash-equity prototype.",
        "Do not treat this source exposure value as portfolio open risk.",
      ],
      [
        "Sector-cycle review",
        "ENGINEERING_PROVISIONAL",
        "18-month reminder in the source 12–24 month range.",
        "Context only: no forced sale or rebalance.",
      ],
    ];
  return records.map(([rule, classification, implementation, detail], i) => ({
    id: `rule-${i + 1}`,
    rule,
    classification,
    implementation,
    detail,
    source:
      "Supplied frontend specification § Core methodology / source registry. Presentation page numbers not provided; no fabricated references.",
  }));
}

export function seedDataStatus(): DataStatus {
  return {
    lastIngestion: "2026-12-11T21:10:00.000Z",
    lastSession: DEMO_SESSION,
    backfill: "2019-12 — 2026-12 · synthetic source history only",
    updated: 22,
    failed: [],
    stale: [],
    newRows: 22,
    unchangedRows: 11340,
    correctedRows: 2,
    warnings: [
      "DEMO DATA: no actual ingestion, live provider, Parquet files, DuckDB jobs or PostgreSQL database.",
      "Canonical future architecture: compressed Parquet + DuckDB analytics + PostgreSQL manifests; commits are metadata/delta summaries, not full data copies.",
      "Sector source taxonomy contains 10 labels; PLTR mapping and proprietary indicators remain unresolved.",
      "Chart calendar omits weekends but does not model exchange holidays.",
    ],
    commits: [
      {
        id: DATA_COMMIT,
        parent: "demo-17ab8f4",
        timestamp: "2026-12-11T21:10:00.000Z",
        symbols: ["SPX", "SPY", "NVDA", "MSFT", "AAPL", "GOOGL"],
        files: [
          "bars/session=2026-12-11/part-000.parquet",
          "patches/demo-c91e7b2.json",
        ],
        addedBars: 22,
        corrections: 2,
        source: "DEMO synthetic generator v2.1",
        message:
          "SAMPLE EOD delta + two synthetic volume corrections; metadata only.",
      },
      {
        id: "demo-17ab8f4",
        parent: "demo-042ae31",
        timestamp: "2026-12-10T21:10:00.000Z",
        symbols: ["SPX", "SPY", "XLK", "XLC", "XLF"],
        files: ["bars/session=2026-12-10/part-000.parquet"],
        addedBars: 22,
        corrections: 0,
        source: "DEMO synthetic generator v2.1",
        message: "SAMPLE session delta; no full data copy.",
      },
      {
        id: "demo-042ae31",
        parent: "ROOT",
        timestamp: "2026-12-09T21:00:00.000Z",
        symbols: [
          "SPX",
          "SPY",
          ...seedCandidates().map(c => c.ticker),
          ...seedSectors().map(s => s.benchmark),
        ],
        files: ["bars/historical/part-000.parquet", "manifest.json"],
        addedBars: 11340,
        corrections: 0,
        source: "DEMO synthetic generator v2.1",
        message:
          "SAMPLE initial backfill manifest; no files ingested by this frontend.",
      },
    ],
  };
}

export interface MockState {
  schema: 1;
  sequence: number;
  candidates: Candidate[];
  portfolio: Portfolio;
  proposals: Proposal[];
  reviews: DisciplineReview[];
}
export function seedState(): MockState {
  return {
    schema: 1,
    sequence: 100,
    candidates: seedCandidates(),
    portfolio: seedPortfolio(),
    proposals: [],
    reviews: seedReviews(),
  };
}
