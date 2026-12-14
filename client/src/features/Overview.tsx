import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ShieldCheck,
  CircleDot,
  ListFilter,
  Layers3,
  Wallet,
  Clock3,
  ChevronRight,
  CalendarDays,
  Info,
} from "lucide-react";
import { services } from "@/services";
import { useUI } from "@/stores/ui";
import {
  Badge,
  Button,
  Panel,
  PageHeading,
  Sparkline,
  TextLink,
  Modal,
  Loading,
  EmptyState,
  money,
  pct,
} from "@/components/desk";
import PriceChart from "@/components/PriceChart";
import MarketMatrix from "./MarketMatrix";
import { aggregateRisk, rankSectors } from "@/domain";

export default function Overview({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const [matrix, setMatrix] = useState(false),
    [timeframe, setTimeframe] = useState<"Daily" | "Weekly">("Daily");
  const { setSector } = useUI();
  const market = useQuery({
    queryKey: ["market"],
    queryFn: () => services.getMarket(),
  });
  const sectors = useQuery({
    queryKey: ["sectors"],
    queryFn: () => services.getSectors(),
  });
  const candidates = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  const portfolio = useQuery({
    queryKey: ["portfolio"],
    queryFn: () => services.getPortfolio(),
  });
  const proposals = useQuery({
    queryKey: ["proposals"],
    queryFn: () => services.getProposals(),
  });
  const chart = useQuery({
    queryKey: ["chart", "SPX", timeframe],
    queryFn: () =>
      services.getChart(
        "SPX",
        timeframe === "Daily" ? "Daily Analysis" : "Weekly Analysis"
      ),
  });
  if (market.isPending || candidates.isPending || portfolio.isPending)
    return <Loading />;
  if (
    market.isError ||
    candidates.isError ||
    portfolio.isError ||
    !market.data ||
    !candidates.data ||
    !portfolio.data
  )
    return (
      <EmptyState
        title="Demo snapshot unavailable"
        description="Restore the fresh demo state from the top-bar data menu, then retry."
        onRetry={() => {
          market.refetch();
          candidates.refetch();
          portfolio.refetch();
        }}
      />
    );
  const m = market.data,
    cs = candidates.data,
    p = portfolio.data,
    risk = aggregateRisk(p.lots, p.equity);
  const leaders = rankSectors(sectors.data || [], 3).slice(0, 5);
  const watchlist = cs.filter(c =>
    ["WATCHLIST", "SETUP_READY", "BREAKOUT_CONFIRMED"].includes(c.state)
  );
  const pending = (proposals.isError ? [] : proposals.data || []).filter(
    o => o.status === "PROPOSED"
  );
  const obs = m.observations.find(o => o.timeframe === timeframe)!;
  if (!m.valid || m.observations.length < 2)
    return (
      <EmptyState
        title="No market observations in this demo state"
        description="New entries are blocked. Choose Fresh state from the EOD snapshot menu to restore the preserved sample."
      />
    );
  const symbols = new Set(p.lots.map(l => l.ticker)).size;
  return (
    <>
      <PageHeading
        eyebrow="YOUR DAILY PERSPECTIVE"
        title="Market overview"
        description="Clarity before capital. Your end-of-day decision starts here."
        action={
          <>
            <span className="date-chip">
              <CalendarDays size={14} />
              Dec 11, 2026
            </span>
            <Button variant="primary" onClick={() => onNavigate("screening")}>
              Start daily review
              <ArrowRight size={15} />
            </Button>
          </>
        }
      />
      <div className="workflow-ribbon">
        <button
          className="workflow-step current"
          onClick={() => onNavigate("overview")}
        >
          <span className="step-number">01</span>
          <div>
            <strong>Clarity</strong>
            <span>Understand the market</span>
          </div>
          <Badge tone="green">You are here</Badge>
        </button>
        <ChevronRight size={16} />
        <button className="workflow-step" onClick={() => onNavigate("sectors")}>
          <span className="step-number">02</span>
          <div>
            <strong>Control</strong>
            <span>Find the right opportunities</span>
          </div>
        </button>
        <ChevronRight size={16} />
        <button className="workflow-step" onClick={() => onNavigate("orders")}>
          <span className="step-number">03</span>
          <div>
            <strong>Consistency</strong>
            <span>Plan, execute & review</span>
          </div>
        </button>
      </div>
      <div className="overview-stats">
        <button className="metric-card" onClick={() => setMatrix(true)}>
          <div className="metric-top">
            <span>Market regime</span>
            <CircleDot size={17} />
          </div>
          <div
            className={`metric-value ${m.regime === "BULLISH" ? "positive" : ""}`}
          >
            {m.regime.charAt(0) + m.regime.slice(1).toLowerCase()}
            <span className="metric-dot" />
          </div>
          <div className="metric-bottom">
            <span className="positive">
              <Check size={12} />{" "}
              {m.permissions.can_open_long
                ? "Long entries permitted"
                : "New entries blocked"}
            </span>
            <ArrowUpRight size={15} />
          </div>
        </button>
        <button className="metric-card" onClick={() => onNavigate("screening")}>
          <div className="metric-top">
            <span>Screening candidates</span>
            <ListFilter size={17} />
          </div>
          <div className="metric-value">
            {cs.length}
            <Sparkline values={[3, 4, 3, 5, 5, 7, 6, 8, 8, cs.length]} />
          </div>
          <div className="metric-bottom">
            <span>
              {
                cs.filter(c =>
                  c.evidence
                    .filter(e => e.filter === 1)
                    .every(e => e.status === "PASS")
                ).length
              }{" "}
              passed Tier 1 scan
            </span>
            <ArrowUpRight size={15} />
          </div>
        </button>
        <button className="metric-card" onClick={() => onNavigate("screening")}>
          <div className="metric-top">
            <span>Watchlist setups</span>
            <Layers3 size={17} />
          </div>
          <div className="metric-value">
            {watchlist.length}
            <span className="tiny-tag">
              {cs.filter(c => c.state === "SETUP_READY").length} ready
            </span>
          </div>
          <div className="metric-bottom">
            <span>{pending.length} pending order proposals</span>
            <ArrowUpRight size={15} />
          </div>
        </button>
        <button className="metric-card" onClick={() => onNavigate("portfolio")}>
          <div className="metric-top">
            <span>Portfolio open risk</span>
            <Wallet size={17} />
          </div>
          <div className="metric-value">
            {risk.openRiskPercent.toFixed(2)}
            <span className="unit">%</span>
          </div>
          <div className="metric-bottom">
            <span>
              {symbols} positions · {risk.grossExposurePercent.toFixed(1)}%
              gross exposure
            </span>
            <ArrowUpRight size={15} />
          </div>
        </button>
      </div>
      <div className="overview-main">
        <Panel
          className="market-panel"
          title="S&P 500 market barometer"
          subtitle="The broad-market view. Not a prediction."
          action={
            <div className="segmented">
              {(["Daily", "Weekly"] as const).map(t => (
                <button
                  key={t}
                  className={timeframe === t ? "active" : ""}
                  onClick={() => setTimeframe(t)}
                >
                  {t === "Daily" ? "D" : "W"}
                </button>
              ))}
            </div>
          }
        >
          <div className="quote-row">
            <div>
              <span className="quote-symbol">
                SPX <Badge>DEMO DATA</Badge>
              </span>
              <div className="quote-value">
                {m.close.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                <span className={m.change >= 0 ? "positive" : "negative"}>
                  <ArrowUpRight size={14} />
                  {m.change.toFixed(2)} ({pct(m.changePercent, 2)})
                </span>
              </div>
            </div>
            <div className="chart-legend">
              <span>
                <i style={{ background: "#d6ac57" }} />
                SMA 20
              </span>
              <span>
                <i style={{ background: "#859ab8" }} />
                SMA 50
              </span>
              <span>
                <i style={{ background: "#7d8a83" }} />
                SMA 200
              </span>
            </div>
          </div>
          {chart.isError ? (
            <EmptyState
              title="Market chart unavailable"
              onRetry={() => chart.refetch()}
            />
          ) : chart.data ? (
            <PriceChart data={chart.data} height={265} volume={false} />
          ) : (
            <Loading label="Loading chart…" />
          )}
          <div className="market-observations">
            {m.observations.map(o => (
              <div key={o.timeframe}>
                <span className="small muted">{o.timeframe} 200 SMA</span>
                <strong>{o.sma200.toLocaleString()}</strong>
                <Badge tone={o.position === "ABOVE" ? "green" : "amber"}>
                  {o.position.toLowerCase()}
                </Badge>
                <span className="slope-label">
                  <ArrowUpRight size={13} />
                  {o.slope.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
          <div className="chart-footnote">
            <span>
              <Clock3 size={12} />
              Last completed session · {m.session}
            </span>
            <span>Synthetic OHLCV · price returns</span>
          </div>
        </Panel>
        <Panel
          className="permission-panel"
          title="Long Only permission"
          action={<ShieldCheck size={19} className="positive" />}
        >
          <div
            className={`permission-result ${!m.permissions.can_open_long ? "blocked" : ""}`}
          >
            <span className="permission-icon">
              <ShieldCheck size={22} />
            </span>
            <div>
              <strong>
                {m.permissions.can_open_long
                  ? "New entries allowed"
                  : "New entries blocked"}
              </strong>
              <span>Provisional demo rule</span>
            </div>
            <span className="status-dot" />
          </div>
          <div className="permission-checks">
            {[
              {
                label: "Daily 200 SMA rising",
                ok: m.observations[0].slope === "RISING",
              },
              {
                label: "Weekly 200 SMA rising",
                ok: m.observations[1].slope === "RISING",
              },
              {
                label: "Price above both averages",
                ok: m.observations.every(o => o.position === "ABOVE"),
              },
              { label: "Valid & fresh demo snapshot", ok: m.valid && m.fresh },
            ].map(c => (
              <div key={c.label}>
                <span className={c.ok ? "check-circle" : "unknown-circle"}>
                  {c.ok ? <Check size={11} /> : <Info size={11} />}
                </span>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
          <div className="divider" />
          <button
            className="matrix-preview-button"
            onClick={() => setMatrix(true)}
          >
            <div className="row">
              <strong className="small">Slope-direction matrix</strong>
              <ArrowUpRight size={14} />
            </div>
            <MarketMatrix market={m} compact />
          </button>
          <div className="permission-note">
            <Info size={13} />
            <p>
              Permission is not an entry signal. Review stock alignment, event
              risk and sizing separately.
            </p>
          </div>
          {!m.permissions.can_open_long &&
            m.permissions.reasons.map(r => (
              <p className="small negative" key={r}>
                {r}
              </p>
            ))}
        </Panel>
      </div>
      <div className="overview-lower">
        <Panel
          title="Sector leadership"
          subtitle="3-month price return · compared with SPY"
          action={
            <TextLink onClick={() => onNavigate("sectors")}>
              View sectors
            </TextLink>
          }
        >
          <div className="table-wrap">
            <table className="data-table sector-summary">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Sector / benchmark</th>
                  <th>Performance</th>
                  <th>vs. SPY</th>
                  <th>Trend</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leaders.map(s => (
                  <tr
                    key={s.name}
                    onClick={() => {
                      setSector(s.name);
                      onNavigate("sectors");
                    }}
                  >
                    <td>
                      <span className="rank-number">
                        {s.rank.toString().padStart(2, "0")}
                      </span>
                    </td>
                    <td>
                      <div className="sector-name">
                        <span
                          className="sector-dot"
                          style={{ background: s.color }}
                        />
                        <strong>{s.name}</strong>
                      </div>
                      <small className="muted sector-benchmark">
                        {s.benchmark}
                      </small>
                    </td>
                    <td className="mono positive">{pct(s.returns[3])}</td>
                    <td
                      className={
                        s.excess >= 0 ? "mono positive" : "mono negative"
                      }
                    >
                      {pct(s.excess)}
                    </td>
                    <td>
                      <Sparkline values={s.rankHistory.map(r => 11 - r)} />
                    </td>
                    <td>
                      <ChevronRight size={14} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel
          title="Your screening funnel"
          subtitle="Actual counts. Evidence over quotas."
          action={<ListFilter size={17} className="muted" />}
        >
          <div className="funnel-summary">
            {[
              {
                label: "Broad scan",
                detail: "Tier 1 · Filter 1",
                count: cs.length,
                color: "gray",
              },
              {
                label: "Chart review",
                detail: "Tier 2 · Filters 2 & 3",
                count: cs.filter(
                  c => c.alignment === "ALIGNED" && c.eventRisk === "CLEAR"
                ).length,
                color: "sage",
              },
              {
                label: "Ready for a decision",
                detail: "Setup-ready candidates",
                count: cs.filter(c =>
                  ["SETUP_READY", "BREAKOUT_CONFIRMED"].includes(c.state)
                ).length,
                color: "green",
              },
            ].map((f, i) => (
              <div className={`funnel-item funnel-${f.color}`} key={f.label}>
                <span className="funnel-index">{i + 1}</span>
                <div>
                  <strong>{f.label}</strong>
                  <span>{f.detail}</span>
                </div>
                <strong className="funnel-count">{f.count}</strong>
              </div>
            ))}
          </div>
          <div className="funnel-footer">
            <span className="small muted">
              4PS phases are tracked separately.
            </span>
            <TextLink onClick={() => onNavigate("screening")}>
              Explore candidates
            </TextLink>
          </div>
        </Panel>
      </div>
      <Panel
        title="Recent desk activity"
        action={
          <TextLink onClick={() => onNavigate("data")}>System status</TextLink>
        }
      >
        <div className="activity-grid">
          {m.events.slice(0, 3).map((event, i) => (
            <div className="activity-item" key={i}>
              <span className="activity-icon">
                {i === 0 ? (
                  <Check size={15} />
                ) : i === 1 ? (
                  <Layers3 size={15} />
                ) : (
                  <Clock3 size={15} />
                )}
              </span>
              <div>
                <strong>{event.title}</strong>
                <p>{event.detail}</p>
                <span>{event.time}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
      {matrix && (
        <Modal
          title="Market direction & entry permission"
          description="S&P 500 · seeded demo snapshot"
          onClose={() => setMatrix(false)}
          wide
        >
          <MarketMatrix market={m} />
        </Modal>
      )}
    </>
  );
}
