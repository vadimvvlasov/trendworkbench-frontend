import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookmarkPlus,
  Info,
  BookOpen,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { services } from "@/services";
import { refreshDesk } from "@/hooks/refreshDesk";
import type { ChartContext } from "@/services/contracts";
import { useUI } from "@/stores/ui";
import {
  Panel,
  Button,
  Badge,
  PageHeading,
  StateBadge,
  Loading,
  EmptyState,
  money,
  pct,
} from "@/components/desk";
import PriceChart from "@/components/PriceChart";
const contexts: ChartContext[] = [
  "Monthly Analysis",
  "Weekly Analysis",
  "Daily Analysis",
  "Daily Execution",
];
export default function StockAnalysis({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const { ticker, setTicker, chartContext, setChartContext } = useUI(),
    [averages, setAverages] = useState(true),
    [registry, setRegistry] = useState(false);
  const qc = useQueryClient();
  const cs = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  const chart = useQuery({
    queryKey: ["chart", ticker, chartContext],
    queryFn: () => services.getChart(ticker, chartContext),
  });
  const indicators = useQuery({
    queryKey: ["indicators"],
    queryFn: () => services.getIndicators(),
  });
  const portfolio = useQuery({
    queryKey: ["portfolio"],
    queryFn: () => services.getPortfolio(),
  });
  const proposal = useQuery({
    queryKey: ["execution-proposal", ticker, portfolio.data?.equity, portfolio.data?.cash],
    enabled: Boolean(portfolio.data),
    queryFn: () =>
      services.calculateProposal({
        ticker,
        equity: portfolio.data!.equity,
        cash: portfolio.data!.cash,
        buffer: 0.1,
        stopMethod: "ATR × 3",
        riskPercent: 1,
        entrySlippagePerShare: 0.02,
        exitSlippagePerShare: 0.02,
        entryFee: 1,
        exitFee: 1,
      }),
    retry: false,
  });
  const watch = useMutation({
    mutationFn: () =>
      services.transitionCandidate(ticker, "WATCHLIST", "MANUAL_CHART_REVIEW"),
    onSuccess: async () => {
      await refreshDesk(qc);
      toast.success("Added to watchlist");
    },
    onError: e => toast.error(e.message),
  });
  if (cs.isPending) return <Loading />;
  if (cs.isError)
    return (
      <EmptyState
        title="Candidate snapshot unavailable"
        onRetry={() => cs.refetch()}
      />
    );
  const c = cs.data?.find(c => c.ticker === ticker);
  if (!c)
    return (
      <EmptyState
        title="Candidate unavailable"
        description="Choose a candidate from the screening workspace."
        onRetry={() => onNavigate("screening")}
      />
    );
  const tf = chartContext.split(" ")[0],
    isExec = chartContext === "Daily Execution";
  const sizing = proposal.data;
  const levels = isExec && sizing
    ? [
        { price: sizing.entry, title: "Proposed buy stop", color: "#32735b" },
        { price: sizing.stop, title: "ATR × 3 stop (demo)", color: "#bc7468" },
        {
          price: sizing.entry + sizing.stopDistance,
          title: "Nominal +1R reference",
          color: "#b99556",
        },
      ]
    : chart.data &&
        chart.data.bars.length > 0 &&
        chartContext === "Monthly Analysis"
      ? [
          {
            price: chart.data.previousYearHigh,
            title: "Prior calendar-year high",
            color: "#869ab1",
          },
          {
            price: chart.data.previousYearLow,
            title: "Prior calendar-year low",
            color: "#b99556",
          },
          {
            price: Math.max(...chart.data.bars.map(b => b.high)),
            title: "Sample history high (not lifetime ATH)",
            color: "#60826b",
          },
        ]
      : [];
  return (
    <>
      <PageHeading
        eyebrow="CONTROL / FOUR CONTEXTS, ONE DECISION"
        title="Stock analysis"
        description="From the long-term picture to a precisely defined proposal."
        action={
          <>
            <select
              aria-label="Selected stock"
              value={ticker}
              onChange={e => setTicker(e.target.value)}
            >
              {cs.data?.map(c => (
                <option key={c.ticker} value={c.ticker}>
                  {c.ticker} · {c.name}
                </option>
              ))}
            </select>
            <Button variant="primary" onClick={() => onNavigate("orders")}>
              Calculate order
              <ArrowRight size={15} />
            </Button>
          </>
        }
      />
      <div className="stock-head">
        <div className="stock-monogram">{ticker.slice(0, 1)}</div>
        <div>
          <div className="row">
            <h2>{c.ticker}</h2>
            <StateBadge state={c.state} />
            <Badge>DEMO DATA</Badge>
          </div>
          <p>
            {c.name} · {c.sector} · {c.benchmark || "Unknown sector benchmark"}
          </p>
        </div>
        <div className="stock-quote">
          <strong>{money(c.price)}</strong>
          <span className={c.change >= 0 ? "positive" : "negative"}>
            {pct(c.change, 2)}
          </span>
        </div>
        <Button
          onClick={() => watch.mutate()}
          disabled={
            watch.isPending || ["WATCHLIST", "POSITION_OPEN"].includes(c.state)
          }
        >
          <BookmarkPlus size={15} />
          Watchlist
        </Button>
      </div>
      <div className="chart-tabs">
        {contexts.map((ctx, i) => (
          <button
            key={ctx}
            className={chartContext === ctx ? "active" : ""}
            onClick={() => setChartContext(ctx)}
          >
            <span>0{i + 1}</span>
            {ctx}
          </button>
        ))}
      </div>
      <div className="analysis-layout">
        <Panel
          title={chartContext}
          subtitle={
            chartContext === "Monthly Analysis"
              ? "Trend history, calendar-year levels & price discovery"
              : chartContext === "Weekly Analysis"
                ? "Intermediate trend, support / resistance & alignment"
                : chartContext === "Daily Analysis"
                  ? "Daily alignment, volume & breakout evidence"
                  : "Completed breakout bar and proposed execution levels"
          }
          action={
            <button
              className="icon-button"
              onClick={() => setAverages(!averages)}
              aria-label="Toggle configured moving averages"
              title="Toggle configured SMA 20/50/200"
            >
              <SlidersHorizontal size={17} />
            </button>
          }
        >
          <div className="quote-row">
            <span className="small muted">
              {ticker} ·{" "}
              {tf === "Monthly" ? "1M" : tf === "Weekly" ? "1W" : "1D"} ·
              Synthetic OHLCV
            </span>
            {averages && (
              <div className="chart-legend">
                <span>
                  <i style={{ background: "#d6ac57" }} />
                  SMA 20
                </span>
                <span>
                  <i style={{ background: "#859ab8" }} />
                  SMA 50
                </span>
                {chart.data && chart.data.bars.length >= 200 && (
                  <span>
                    <i style={{ background: "#7d8a83" }} />
                    SMA 200
                  </span>
                )}
              </div>
            )}
          </div>
          {chart.isPending ? (
            <Loading label="Loading chart context…" />
          ) : chart.isError ? (
            <EmptyState
              title="Chart context unavailable"
              onRetry={() => qc.invalidateQueries({ queryKey: ["chart"] })}
            />
          ) : chart.data ? (
            <PriceChart
              data={chart.data}
              height={410}
              levels={levels}
              averages={averages}
              volume={tf !== "Monthly"}
            />
          ) : (
            <EmptyState
              title="Chart context unavailable"
              onRetry={() => qc.invalidateQueries({ queryKey: ["chart"] })}
            />
          )}
          <div className="chart-footnote">
            <span>Seeded sample bars · not live quotes</span>
            <span>Drag to pan · scroll to zoom</span>
          </div>
          {isExec && sizing ? (
            <div className="execution-grid">
              <div>
                <span>Breakout high</span>
                <strong>{money(c.breakoutHigh)}</strong>
              </div>
              <div>
                <span>Proposed Buy Stop</span>
                <strong className="positive">{money(sizing.entry)}</strong>
              </div>
              <div>
                <span>ATR × 3 stop example</span>
                <strong>{money(sizing.stop)}</strong>
              </div>
              <div>
                <span>Buffer</span>
                <strong>$0.10 · configurable</strong>
              </div>
            </div>
          ) : isExec ? (
            <EmptyState
              title="Execution proposal unavailable"
              description="The shared AppServices proposal is not configured or could not be calculated. No chart levels are fabricated."
              onRetry={() => proposal.refetch()}
            />
          ) : (
            <div className="info-banner borderless">
              <Info size={16} />
              <p>
                {chartContext === "Monthly Analysis"
                  ? "Basic calendar-year high/low is shown transparently; proprietary pyHL is not inferred. H.O.T, 55-Day+ BO and mPiv9 definitions remain unresolved."
                  : "Standard SMA 20/50/200 can be configured. The proprietary Trend Filter and pivot formulas are not invented or treated as passed."}
              </p>
            </div>
          )}
        </Panel>
        <div className="analysis-sidebar">
          <Panel
            title={registry ? "Indicator registry" : "Decision evidence"}
            action={
              <button
                aria-label="Toggle indicator registry"
                className="icon-button"
                onClick={() => setRegistry(!registry)}
              >
                <BookOpen size={17} />
              </button>
            }
          >
            <div className="segmented full-width">
              <button
                className={!registry ? "active" : ""}
                onClick={() => setRegistry(false)}
              >
                Evidence
              </button>
              <button
                className={registry ? "active" : ""}
                onClick={() => setRegistry(true)}
              >
                Indicators
              </button>
            </div>
            {registry && indicators.isError ? (
              <EmptyState
                title="Indicator registry unavailable"
                onRetry={() => indicators.refetch()}
              />
            ) : registry ? (
              <div className="indicator-list">
                {indicators.data
                  ?.filter(i => i.timeframe === tf)
                  .map(i => (
                    <div key={i.label}>
                      <div className="row">
                        <strong className="mono">{i.label}</strong>
                        <StateBadge state={i.status} />
                      </div>
                      <p>{i.formula}</p>
                      <small>{i.source}</small>
                    </div>
                  ))}
              </div>
            ) : (
              <>
                <div className="evidence-summary">
                  <div>
                    <span>4PS phase</span>
                    <Badge tone="green">
                      P{c.phase} ·{" "}
                      {
                        [
                          "Proven History",
                          "Consolidation",
                          "Breakout",
                          "Uptrend",
                        ][c.phase - 1]
                      }
                    </Badge>
                  </div>
                  <div>
                    <span>Timeframe alignment</span>
                    <StateBadge state={c.alignment} />
                  </div>
                  <div>
                    <span>RS vs. SPY · 3M</span>
                    <strong className="positive mono">
                      {pct(c.stockReturn - c.spyReturn)}
                    </strong>
                  </div>
                  <div>
                    <span>RS vs. {c.benchmark || "sector"}</span>
                    <strong className="mono">
                      {c.sectorReturn === null
                        ? "Unknown"
                        : pct(c.stockReturn - c.sectorReturn)}
                    </strong>
                  </div>
                  <div>
                    <span>Event risk</span>
                    <StateBadge state={c.eventRisk} />
                  </div>
                </div>
                <div className="divider" />
                {c.evidence.map((e, i) => (
                  <div className="compact-evidence" key={i}>
                    <StateBadge state={e.status} />
                    <div>
                      <strong>{e.label}</strong>
                      <p>{e.reason}</p>
                    </div>
                  </div>
                ))}
              </>
            )}
          </Panel>
          <div className="info-banner">
            <Info size={16} />
            <p>
              {isExec
                ? "Proposals cannot fill on the breakout bar. Additions require a winning position and the initial stop at nominal breakeven; gaps and execution risk remain."
                : "Missing proprietary criteria stay unknown. There is no fabricated stock Quality Score."}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
