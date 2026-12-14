import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Info,
  Search,
} from "lucide-react";
import { services } from "@/services";
import type { WindowMonths } from "@/services/contracts";
import { rankSectors, relativeStrength } from "@/domain";
import { useUI } from "@/stores/ui";
import {
  PageHeading,
  Panel,
  Badge,
  Button,
  Sparkline,
  Loading,
  EmptyState,
  pct,
} from "@/components/desk";
export default function Sectors({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const [window, setWindow] = useState<WindowMonths>(3),
    [filter, setFilter] = useState("All sectors"),
    [view, setView] = useState("Performance");
  const { sector, setSector, setTicker } = useUI();
  const data = useQuery({
    queryKey: ["sectors"],
    queryFn: () => services.getSectors(),
  });
  const candidates = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  if (data.isPending) return <Loading />;
  if (data.isError || candidates.isError || !data.data)
    return (
      <EmptyState
        title="Sector snapshot unavailable"
        onRetry={() => data.refetch()}
      />
    );
  const ranked = rankSectors(data.data, window),
    visible = ranked.filter(
      s =>
        filter === "All sectors" ||
        (filter === "Leaders" ? s.excess >= 0 : s.excess < 0)
    );
  const stocks = (candidates.data || []).filter(
    c => sector === "All sectors" || c.sector === sector
  );
  return (
    <>
      <PageHeading
        eyebrow="CONTROL / CONTEXT BEFORE CANDIDATES"
        title="Sector analysis & relative strength"
        description="Follow leadership. Compare like-for-like price returns, not total returns."
        action={<Badge>DEMO DATA</Badge>}
      />
      <div className="stats-row">
        {ranked.slice(0, 3).map((s, i) => (
          <div className="stat sector-stat" key={s.name}>
            <span className="stat-label">
              {i === 0 ? "Leading sector" : `Rank ${i + 1}`}
            </span>
            <strong>{s.name}</strong>
            <div className="row">
              <span className="positive mono">{pct(s.returns[window])}</span>
              <span className="small muted">
                {s.benchmark} · {window}-month
              </span>
            </div>
          </div>
        ))}
      </div>
      <Panel
        title="Sector leadership"
        subtitle="RS excess = sector price return − SPY price return, over the same window."
        action={
          <div className="segmented">
            {([1, 3, 6, 12] as const).map(w => (
              <button
                className={window === w ? "active" : ""}
                onClick={() => {
                  setWindow(w);
                  if (view === "Rotation history" && w !== 3)
                    setView("Performance");
                }}
                key={w}
              >
                {w}M
              </button>
            ))}
          </div>
        }
      >
        <div className="toolbar">
          <div className="tabs">
            {["Performance", "Rotation history"].map(v => (
              <button
                className={`tab ${view === v ? "active" : ""}`}
                key={v}
                onClick={() => {
                  setView(v);
                  if (v === "Rotation history") setWindow(3);
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            aria-label="Sector leadership filter"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            {["All sectors", "Leaders", "Laggards"].map(f => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        {view === "Rotation history" && (
          <p className="small muted" style={{ margin: "0 20px 15px" }}>
            Rotation history tracks 3-month leadership ranks across six demo
            snapshots; lower ranks indicate stronger leadership.
          </p>
        )}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Sector</th>
                <th>Benchmark</th>
                {view === "Performance" ? (
                  <>
                    <th>1M</th>
                    <th>3M</th>
                    <th>6M</th>
                    <th>12M</th>
                    <th>SPY ({window}M)</th>
                    <th>Excess ({window}M)</th>
                    <th>Rank change · 3M only</th>
                  </>
                ) : (
                  <>
                    <th>−5 months</th>
                    <th>−4 months</th>
                    <th>−3 months</th>
                    <th>−2 months</th>
                    <th>−1 month</th>
                    <th>Current</th>
                    <th>Rotation</th>
                  </>
                )}
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map(s => (
                <tr
                  key={s.name}
                  className={sector === s.name ? "selected-row" : ""}
                  onClick={() => setSector(s.name)}
                >
                  <td>
                    <span className="rank-number">
                      {s.rank.toString().padStart(2, "0")}
                    </span>
                  </td>
                  <td>
                    <span className="sector-name">
                      <i
                        className="sector-dot"
                        style={{ background: s.color }}
                      />
                      <strong>{s.name}</strong>
                    </span>
                  </td>
                  <td className="mono muted">{s.benchmark}</td>
                  {view === "Performance" ? (
                    <>
                      {([1, 3, 6, 12] as const).map(w => (
                        <td
                          key={w}
                          className={`${s.returns[w] >= 0 ? "positive" : "negative"} mono ${window === w ? "emphasis-cell" : ""}`}
                        >
                          {pct(s.returns[w])}
                        </td>
                      ))}
                      <td className="mono muted">
                        {pct(s.spyReturns[window])}
                      </td>
                      <td
                        className={
                          s.excess >= 0 ? "positive mono" : "negative mono"
                        }
                      >
                        {pct(s.excess)}
                      </td>
                      <td>
                        {window === 3 ? (
                          <span
                            className={
                              s.rankChange >= 0 ? "positive" : "negative"
                            }
                          >
                            {s.rankChange >= 0 ? (
                              <ArrowUpRight size={13} />
                            ) : (
                              <ArrowDownRight size={13} />
                            )}{" "}
                            {Math.abs(s.rankChange)}
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </>
                  ) : (
                    <>
                      {s.rankHistory.slice(-6).map((r, i) => (
                        <td key={i}>
                          <span
                            className={`rotation-rank rank-${r <= 3 ? "leader" : r >= 8 ? "laggard" : "middle"}`}
                          >
                            {r}
                          </span>
                        </td>
                      ))}
                      <td>
                        <Sparkline values={s.rankHistory.map(r => 11 - r)} />
                      </td>
                    </>
                  )}
                  <td>
                    <ArrowUpRight size={14} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visible.length === 0 && (
          <EmptyState
            title="No sectors in this view"
            description="Try the all-sectors filter."
          />
        )}
      </Panel>
      <Panel
        title={`${sector === "All sectors" ? "Stock" : sector} relative strength`}
        subtitle="Stock RS vs. SPY and sector are separate contextual signals. Stock window: 3 months."
        action={
          <Button variant="primary" onClick={() => onNavigate("screening")}>
            Open candidate list
            <ArrowRight size={15} />
          </Button>
        }
      >
        <div className="toolbar">
          <select
            aria-label="Selected sector"
            value={sector}
            onChange={e => setSector(e.target.value)}
          >
            <option>All sectors</option>
            {data.data.map(s => (
              <option key={s.name}>{s.name}</option>
            ))}
          </select>
          <span className="small muted">
            {stocks.length} candidates · unknown mappings remain visible
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticker / company</th>
                <th>Sector benchmark</th>
                <th>Stock return</th>
                <th>SPY return</th>
                <th>RS vs. SPY</th>
                <th>Sector return</th>
                <th>RS vs. sector</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {stocks.map(c => (
                <tr
                  key={c.ticker}
                  onClick={() => {
                    setTicker(c.ticker);
                    onNavigate("analysis");
                  }}
                >
                  <td>
                    <strong>{c.ticker}</strong>
                    <small className="cell-subtitle">{c.name}</small>
                  </td>
                  <td>
                    {c.benchmark ? (
                      <span className="mono">{c.benchmark}</span>
                    ) : (
                      <Badge tone="amber">Unknown mapping</Badge>
                    )}
                  </td>
                  <td className="mono">{pct(c.stockReturn)}</td>
                  <td className="mono muted">{pct(c.spyReturn)}</td>
                  <td className="mono positive">
                    {pct(relativeStrength(c.stockReturn, c.spyReturn))}
                  </td>
                  <td className="mono">
                    {c.sectorReturn === null ? "Unknown" : pct(c.sectorReturn)}
                  </td>
                  <td>
                    {c.sectorReturn === null ? (
                      <Badge tone="amber">Unknown</Badge>
                    ) : (
                      <span className="mono">
                        {pct(relativeStrength(c.stockReturn, c.sectorReturn))}
                      </span>
                    )}
                  </td>
                  <td>
                    <ArrowUpRight size={14} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {stocks.length === 0 && (
          <EmptyState
            title="No candidates mapped to this sector"
            description="Unknown sectors remain in the all-sectors view."
          />
        )}
      </Panel>
      <div className="info-banner">
        <Info size={20} />
        <div>
          <strong>Leadership is context, not a hard exclusion rule.</strong>
          <p>
            Sector price performance is distinct from portfolio sector exposure.
            Source sector terminology may not be a complete standardized
            taxonomy. Review the portfolio cycle every 12–24 months; never
            auto-sell or force a rebalance.
          </p>
        </div>
      </div>
    </>
  );
}
