import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { services } from "@/services";
import type {
  DiagnosticRow,
  Diagnostics as DiagnosticsData,
} from "@/services/contracts";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  Stat,
} from "@/components/desk";

type Props = { onNavigate?: (page: string) => void };
type FilterKey =
  | "sector"
  | "regime"
  | "stopMethod"
  | "rsBucket"
  | "setup"
  | "version"
  | "category";
type Filters = Record<FilterKey, string> & { from: string; to: string };
const initialFilters: Filters = {
  sector: "",
  regime: "",
  stopMethod: "",
  rsBucket: "",
  setup: "",
  version: "",
  category: "",
  from: "",
  to: "",
};
const filterLabels: [FilterKey, string][] = [
  ["sector", "Sector"],
  ["regime", "Market regime"],
  ["stopMethod", "Stop / exit method"],
  ["rsBucket", "Stock RS bucket"],
  ["setup", "Setup"],
  ["version", "Strategy version"],
  ["category", "Failure / review category"],
];
const number = (value: number, digits = 2) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-US", {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      })
    : "—";
const money = (value: number) =>
  `${value < 0 ? "−" : ""}$${number(Math.abs(value))}`;
const tone = (value: number) => (value >= 0 ? "positive" : "negative");
const unobserved = (row: DiagnosticRow) => row.category.includes("unobserved");

export default function Diagnostics(_props: Props = {}) {
  const query = useQuery<DiagnosticsData>({
    queryKey: ["diagnostics"],
    queryFn: () => services.getDiagnostics(),
  });
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [horizon, setHorizon] = useState<5 | 10 | 20>(10);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hypothesisSearch, setHypothesisSearch] = useState("");
  const [decision, setDecision] = useState("");
  const [expandedHypothesis, setExpandedHypothesis] = useState<string | null>(
    null
  );
  const rows = query.data?.rows ?? [];
  const filtered = rows.filter(
    row =>
      filterLabels.every(
        ([key]) => !filters[key] || row[key] === filters[key]
      ) &&
      (!filters.from || row.date.slice(0, 10) >= filters.from) &&
      (!filters.to || row.date.slice(0, 10) <= filters.to)
  );
  const selected = filtered.find(row => row.id === selectedId);
  const totalPnl = filtered.reduce((sum, row) => sum + row.pnl, 0);
  const meanR = filtered.length
    ? filtered.reduce((sum, row) => sum + row.r, 0) / filtered.length
    : 0;
  const groups = Object.entries(
    filtered.reduce<Record<string, number>>(
      (counts, row) => ({
        ...counts,
        [row.category]: (counts[row.category] ?? 0) + 1,
      }),
      {}
    )
  ).map(([name, count]) => ({ name, count }));
  const hypotheses = (query.data?.hypotheses ?? []).filter(
    item =>
      (!decision || item.decision === decision) &&
      `${item.observation} ${item.rule} ${item.result} ${item.tradeoff}`
        .toLowerCase()
        .includes(hypothesisSearch.toLowerCase())
  );
  const setFilter = (key: keyof Filters, value: string) => {
    setSelectedId(null);
    setFilters(previous => ({ ...previous, [key]: value }));
  };
  const retry = () => {
    void query.refetch();
  };

  return (
    <div className="page-grid">
      <PageHeading
        eyebrow="Consistency / Trade review"
        title="Trade diagnostics"
        description="Separate losses, missed upside, and execution effects. Form a hypothesis before changing a rule."
        action={<Badge tone="amber">SAMPLE · RETROSPECTIVE</Badge>}
      />
      <div className="info-banner">
        Synthetic historical-path review—not live results or guaranteed
        capturable profit. Post-exit favorable movement is separate from
        realized P&L and R.
      </div>
      {query.isPending ? (
        <Panel>
          <div role="status" className="muted">
            Loading trade diagnostics…
          </div>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <EmptyState
            title="Diagnostics unavailable"
            description={
              query.error instanceof Error
                ? query.error.message
                : "Could not load this sample."
            }
            onRetry={retry}
          />
        </Panel>
      ) : !query.data ? (
        <Panel>
          <EmptyState
            title="No diagnostic dataset"
            description="Retry or restore the global demo seed."
            onRetry={retry}
          />
        </Panel>
      ) : (
        <>
          <Panel
            title="Observation sample"
            subtitle={`${query.data.period} · Universe: ${query.data.universe}`}
            action={
              <Button
                variant="ghost"
                disabled={query.isFetching}
                onClick={retry}
              >
                {query.isFetching ? "Refreshing…" : "Refresh sample"}
              </Button>
            }
          >
            <div className="row" style={{ flexWrap: "wrap" }}>
              <Badge tone="gray">{rows.length} source observations</Badge>
              <Badge tone="gray">{filtered.length} in current slice</Badge>
              <span className="mono small">
                Data commit: {query.data.dataCommit}
              </span>
              <span className="mono small">Version: {query.data.version}</span>
            </div>
          </Panel>
          <Panel
            title="Filter the evidence"
            action={
              <Button
                variant="ghost"
                onClick={() => {
                  setFilters({ ...initialFilters });
                  setSelectedId(null);
                }}
              >
                Clear filters
              </Button>
            }
          >
            <div className="form-grid">
              {filterLabels.map(([key, label]) => (
                <label key={key} className="small">
                  {label}
                  <select
                    className="field"
                    aria-label={label}
                    value={filters[key]}
                    onChange={event => setFilter(key, event.target.value)}
                  >
                    <option value="">All {label.toLowerCase()}</option>
                    {Array.from(new Set(rows.map(row => row[key])))
                      .sort()
                      .map(value => (
                        <option key={value} value={value}>
                          {value.replaceAll("_", " ")}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
              <label className="small">
                From session
                <input
                  className="field"
                  aria-label="From session"
                  type="date"
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={event => setFilter("from", event.target.value)}
                />
              </label>
              <label className="small">
                Through session
                <input
                  className="field"
                  aria-label="Through session"
                  type="date"
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={event => setFilter("to", event.target.value)}
                />
              </label>
            </div>
            {filters.from && filters.to && filters.from > filters.to && (
              <p role="alert" className="negative small">
                The start date is after the end date. Correct the range or clear
                filters.
              </p>
            )}
            <div className="toolbar" style={{ marginTop: 16 }}>
              <span className="small muted">Post-exit horizon</span>
              <div className="tabs" aria-label="Post-exit session horizon">
                {([5, 10, 20] as const).map(value => (
                  <button
                    key={value}
                    className={`tab ${horizon === value ? "active" : ""}`}
                    aria-pressed={horizon === value}
                    onClick={() => setHorizon(value)}
                  >
                    {value} sessions
                  </button>
                ))}
              </div>
            </div>
          </Panel>
          <div className="stats-row">
            <Stat
              label="Slice P&L"
              value={filtered.length ? money(totalPnl) : "—"}
              detail="Realized · not post-exit movement"
              tone={totalPnl >= 0 ? "green" : "red"}
            />
            <Stat
              label="Mean realized R"
              value={filtered.length ? `${number(meanR)}R` : "—"}
              detail={`${filtered.length} sample trade observations`}
            />
            <Stat
              label="Loss observations"
              value={filtered.filter(row => row.pnl < 0).length}
              detail="Review context before rule changes"
              tone="amber"
            />
          </div>
          <Panel
            title="Trade-level evidence"
            subtitle="Select a ticker to inspect its attribution. Dollar excursions and risk-normalized excursions remain distinct."
          >
            {!filtered.length ? (
              <EmptyState
                title={
                  rows.length
                    ? "No observations match these filters"
                    : "No trade observations available"
                }
                description={
                  rows.length
                    ? "Clear filters or widen the date range."
                    : "The adapter returned an empty sample."
                }
                onRetry={
                  rows.length ? () => setFilters({ ...initialFilters }) : retry
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Trade / lot</th>
                      <th>Session</th>
                      <th>P&L ($)</th>
                      <th>Realized R</th>
                      <th>MAE ($)</th>
                      <th>MFE ($)</th>
                      <th>MAE_R</th>
                      <th>MFE_R</th>
                      <th>Exit efficiency</th>
                      <th>Profit giveback ($)</th>
                      <th>Post-exit {horizon}s (%)</th>
                      <th>Review category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(row => (
                      <tr
                        key={row.id}
                        style={
                          row.id === selectedId
                            ? { background: "#f0f6f2" }
                            : undefined
                        }
                      >
                        <td>
                          <Button
                            variant="ghost"
                            aria-label={`Inspect ${row.ticker} trade ${row.id}`}
                            onClick={() =>
                              setSelectedId(
                                row.id === selectedId ? null : row.id
                              )
                            }
                          >
                            {row.ticker}
                          </Button>
                          <div className="muted small">
                            {row.id} · {row.lotKind}
                          </div>
                        </td>
                        <td className="mono small">{row.date.slice(0, 10)}</td>
                        <td className={`mono ${tone(row.pnl)}`}>
                          {money(row.pnl)}
                        </td>
                        <td className={`mono ${tone(row.r)}`}>
                          {number(row.r)}R
                        </td>
                        <td className="mono negative">
                          {unobserved(row) ? "Unknown" : money(row.mae)}
                        </td>
                        <td className="mono positive">
                          {unobserved(row) ? "Unknown" : money(row.mfe)}
                        </td>
                        <td className="mono">
                          {unobserved(row) ? "Unknown" : `${number(row.maeR)}R`}
                        </td>
                        <td className="mono">
                          {unobserved(row) ? "Unknown" : `${number(row.mfeR)}R`}
                        </td>
                        <td className="mono">
                          {unobserved(row)
                            ? "Unknown"
                            : `${number(row.efficiency, 1)}%`}
                        </td>
                        <td className="mono">
                          {unobserved(row) ? "Unknown" : money(row.giveback)}
                        </td>
                        <td className="mono">
                          {unobserved(row)
                            ? "Unknown"
                            : `${number(row.postExit[horizon])}%`}
                        </td>
                        <td>
                          <Badge tone={row.pnl < 0 ? "amber" : "gray"}>
                            {row.category}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted small" style={{ marginTop: 12 }}>
              MAE / MFE = whole-lot adverse / favorable dollar excursion during
              the trade; *_R expresses the excursion magnitude in initial-risk
              units. Post-exit favorable price movement is a percentage, not
              dollars. Giveback is distinct from movement after exit.
            </p>
            {rows.some(unobserved) && (
              <div className="info-banner">
                Manual exits have valid recorded P&L/R but no observed
                intratrade or future path. Their excursion, efficiency, giveback
                and forward metrics are Unknown, not measured zeros.
              </div>
            )}
          </Panel>
          {selected && (
            <TradeDetail
              row={selected}
              horizon={horizon}
              onClose={() => setSelectedId(null)}
            />
          )}
          {filtered.length > 0 && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: 20,
              }}
            >
              <Panel
                title="Review attribution"
                subtitle="SAMPLE · observation counts, not causal proof"
              >
                <div style={{ width: "100%", height: 240 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={groups}
                      layout="vertical"
                      margin={{ left: 8, right: 16 }}
                    >
                      <CartesianGrid stroke="#e8ede9" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 10 }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Observations"
                        fill="#1f5745"
                        radius={[0, 3, 3, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel
                title="Realized R by observation"
                subtitle={`SAMPLE · same ${filtered.length}-observation slice`}
              >
                <div style={{ width: "100%", height: 240 }}>
                  <ResponsiveContainer>
                    <BarChart
                      data={filtered.map(row => ({
                        name: `${row.ticker} · ${row.id}`,
                        r: row.r,
                      }))}
                    >
                      <CartesianGrid stroke="#e8ede9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <ReferenceLine y={0} stroke="#88958e" />
                      <Tooltip />
                      <Bar
                        dataKey="r"
                        name="Realized R"
                        fill="#1f5745"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>
          )}
          <Panel
            title="Hypothesis register"
            subtitle="Read-only seeded research records. Inspect evidence and trade-offs; no backtest is launched from this screen."
          >
            <div className="toolbar" style={{ marginBottom: 16 }}>
              <input
                className="field grow"
                aria-label="Search hypotheses"
                placeholder="Search observation, rule, or result…"
                value={hypothesisSearch}
                onChange={event => setHypothesisSearch(event.target.value)}
              />
              <select
                className="field"
                aria-label="Hypothesis decision"
                value={decision}
                onChange={event => setDecision(event.target.value)}
              >
                <option value="">All decisions</option>
                {Array.from(
                  new Set(query.data.hypotheses.map(item => item.decision))
                ).map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
            {!hypotheses.length ? (
              <EmptyState
                title="No hypotheses in this view"
                description="No hypotheses were returned, or your search is too narrow."
                onRetry={() => {
                  setHypothesisSearch("");
                  setDecision("");
                }}
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Observed failure</th>
                      <th>Affected trades</th>
                      <th>Proposed rule</th>
                      <th>Decision</th>
                      <th>Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hypotheses.map(item => (
                      <tr key={item.id}>
                        <td style={{ whiteSpace: "normal", minWidth: 220 }}>
                          <strong>{item.id}</strong>
                          <p>{item.observation}</p>
                          {expandedHypothesis === item.id && (
                            <div className="small">
                              <p>
                                <strong>Expected benefit / trade-off:</strong>{" "}
                                {item.tradeoff}
                              </p>
                              <p>
                                <strong>
                                  Backtest / out-of-sample result:
                                </strong>{" "}
                                {item.result}
                              </p>
                              <p className="muted">
                                Seeded hypothesis, not a new executed
                                experiment.
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="mono">{item.trades}</td>
                        <td style={{ whiteSpace: "normal", minWidth: 210 }}>
                          {item.rule}
                        </td>
                        <td>
                          <Badge tone="amber">{item.decision}</Badge>
                        </td>
                        <td>
                          <Button
                            variant="ghost"
                            aria-expanded={expandedHypothesis === item.id}
                            onClick={() =>
                              setExpandedHypothesis(
                                expandedHypothesis === item.id ? null : item.id
                              )
                            }
                          >
                            {expandedHypothesis === item.id
                              ? "Close evidence"
                              : "Inspect hypothesis"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <div className="info-banner small">
            Coverage boundary: sector, regime, stock RS, setup, stop method,
            version, lot type and review category are present in this DTO.
            Sector-leadership rank, MTF alignment, industry, base duration,
            liquidity, event-risk, gap and execution-drag attribution need
            richer backend evidence; they are not inferred or fabricated here.
            Alternative-rule execution is not implemented.
          </div>
        </>
      )}
    </div>
  );
}

function TradeDetail({
  row,
  horizon,
  onClose,
}: {
  row: DiagnosticRow;
  horizon: 5 | 10 | 20;
  onClose: () => void;
}) {
  return (
    <Panel
      title={`${row.ticker} · ${row.id}`}
      subtitle="Attribution from the seeded diagnostic observation"
      action={
        <Button variant="ghost" onClick={onClose}>
          Close detail
        </Button>
      }
    >
      <div className="row" style={{ flexWrap: "wrap" }}>
        <Badge tone="gray">{row.sector}</Badge>
        <Badge tone="gray">{row.regime}</Badge>
        <Badge tone="gray">RS: {row.rsBucket}</Badge>
        <Badge tone="gray">{row.setup}</Badge>
        <Badge tone="gray">{row.stopMethod}</Badge>
        <Badge tone="gray">{row.lotKind} lot</Badge>
        <Badge tone="gray">{row.version}</Badge>
      </div>
      <div className="stats-row" style={{ marginTop: 16 }}>
        <Stat
          label="Realized result"
          value={`${money(row.pnl)} / ${number(row.r)}R`}
        />
        <Stat
          label="Risk-normalized path"
          value={
            unobserved(row)
              ? "Not observed"
              : `${number(row.maeR)} / ${number(row.mfeR)}R`
          }
          detail="MAE_R / MFE_R"
        />
        <Stat
          label={`After exit · ${horizon} sessions`}
          value={
            unobserved(row)
              ? "Not observed"
              : `${number(row.postExit[horizon])}%`
          }
          detail="Favorable price movement, not realized profit"
        />
      </div>
      <p className="muted small">
        Review category: {row.category}. This observation alone does not
        establish causation or justify a rule change.
      </p>
    </Panel>
  );
}
