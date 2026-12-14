import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { services } from "@/services";
import type { Backtest } from "@/services/contracts";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  Stat,
} from "@/components/desk";

type Props = { onNavigate?: (page: string) => void };
type Metric = {
  label: string;
  key: keyof Pick<
    Backtest,
    | "cagr"
    | "drawdown"
    | "sharpe"
    | "sortino"
    | "calmar"
    | "profitFactor"
    | "expectancy"
    | "winRate"
    | "avgR"
    | "medianR"
    | "exposure"
    | "turnover"
    | "trades"
  >;
  unit: string;
};
const metrics: Metric[] = [
  { label: "CAGR", key: "cagr", unit: "%" },
  { label: "Max drawdown", key: "drawdown", unit: "%" },
  { label: "Sharpe", key: "sharpe", unit: "" },
  { label: "Sortino", key: "sortino", unit: "" },
  { label: "Calmar", key: "calmar", unit: "" },
  { label: "Profit factor", key: "profitFactor", unit: "" },
  { label: "Expectancy", key: "expectancy", unit: "R" },
  { label: "Win rate", key: "winRate", unit: "%" },
  { label: "Average R", key: "avgR", unit: "R" },
  { label: "Median R", key: "medianR", unit: "R" },
  { label: "Exposure", key: "exposure", unit: "%" },
  { label: "Turnover", key: "turnover", unit: "×" },
  { label: "Trade count", key: "trades", unit: "" },
];
const format = (value: number, unit = "") =>
  `${value.toLocaleString("en-US", { maximumFractionDigits: unit === "" && Number.isInteger(value) ? 0 : 2 })}${unit}`;

export default function ResearchLab(_props: Props = {}) {
  const query = useQuery<Backtest[]>({
    queryKey: ["backtests"],
    queryFn: () => services.getBacktests(),
  });
  const [baselineId, setBaselineId] = useState("");
  const [experimentId, setExperimentId] = useState("");
  const [compare, setCompare] = useState(true);
  const [focus, setFocus] = useState<"BASELINE" | "EXPERIMENT">("BASELINE");
  const [view, setView] = useState<"metrics" | "returns" | "trials">("metrics");
  const [trialAtr, setTrialAtr] = useState("");
  const [trialWindow, setTrialWindow] = useState("");
  const [selectedTrialId, setSelectedTrialId] = useState<number | null>(null);
  const runs = query.data ?? [];
  const baselines = runs.filter(run => run.kind === "BASELINE");
  const experiments = runs.filter(run => run.kind === "EXPERIMENT");
  const baseline = baselines.find(run => run.id === baselineId) ?? baselines[0];
  const experiment =
    experiments.find(run => run.id === experimentId) ?? experiments[0];
  const active =
    (focus === "BASELINE" ? baseline : experiment) ?? baseline ?? experiment;
  const comparing = compare && !!baseline && !!experiment;
  const displayed = comparing
    ? [baseline!, experiment!]
    : active
      ? [active]
      : [];
  const dates = Array.from(
    new Set(displayed.flatMap(run => run.equity.map(point => point.date)))
  ).sort();
  const curves = dates.map(date => {
    const b = baseline?.equity.find(point => point.date === date);
    const e = experiment?.equity.find(point => point.date === date);
    const a = active?.equity.find(point => point.date === date);
    return {
      date,
      baseline: b?.value,
      experiment: e?.value,
      active: a?.value,
      benchmark: a?.benchmark,
      baselineDrawdown: b?.drawdown,
      experimentDrawdown: e?.drawdown,
      activeDrawdown: a?.drawdown,
    };
  });
  const trials = (active?.trials ?? []).filter(
    trial =>
      (!trialAtr || String(trial.atr) === trialAtr) &&
      (!trialWindow || String(trial.window) === trialWindow)
  );
  const selectedTrial = trials.find(trial => trial.id === selectedTrialId);
  const years = Array.from(
    new Set(displayed.flatMap(run => run.annualReturns.map(row => row.year)))
  ).sort();
  const months = Math.max(
    0,
    ...displayed.map(run => run.monthlyReturns.length)
  );
  const resetTrials = () => {
    setTrialAtr("");
    setTrialWindow("");
    setSelectedTrialId(null);
  };
  const retry = () => {
    void query.refetch();
  };

  return (
    <div className="page-grid">
      <PageHeading
        eyebrow="Research / Hypothesis testing"
        title="Research lab"
        description="Compare a fixed baseline with a separate experiment. Favor stability over the best-looking historical return."
        action={<Badge tone="amber">SAMPLE RESULTS ONLY</Badge>}
      />
      <div className="info-banner">
        All curves, returns and trial records are synthetic seeded examples. No
        backtest, Optuna optimization, or out-of-sample evaluation has actually
        run in this frontend.
      </div>
      {query.isPending ? (
        <Panel>
          <div role="status" className="muted">
            Loading sample research records…
          </div>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <EmptyState
            title="Research records unavailable"
            description={
              query.error instanceof Error
                ? query.error.message
                : "Could not load sample backtests."
            }
            onRetry={retry}
          />
        </Panel>
      ) : !runs.length ? (
        <Panel>
          <EmptyState
            title="No research records"
            description="Retry or restore the global demo seed. This screen cannot launch a real research job."
            onRetry={retry}
          />
        </Panel>
      ) : (
        <>
          <Panel
            title="Run selection"
            subtitle="Baseline and experiment records remain separate."
            action={
              <Button
                variant="ghost"
                disabled={query.isFetching}
                onClick={retry}
              >
                {query.isFetching ? "Refreshing…" : "Refresh records"}
              </Button>
            }
          >
            <div className="form-grid">
              <label className="small">
                Baseline
                <select
                  className="field"
                  aria-label="Baseline run"
                  value={baseline?.id ?? ""}
                  disabled={!baselines.length}
                  onChange={event => {
                    setBaselineId(event.target.value);
                    resetTrials();
                  }}
                >
                  <option value="" disabled>
                    Select baseline
                  </option>
                  {baselines.map(run => (
                    <option key={run.id} value={run.id}>
                      {run.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="small">
                Experiment
                <select
                  className="field"
                  aria-label="Experiment run"
                  value={experiment?.id ?? ""}
                  disabled={!experiments.length}
                  onChange={event => {
                    setExperimentId(event.target.value);
                    resetTrials();
                  }}
                >
                  <option value="" disabled>
                    Select experiment
                  </option>
                  {experiments.map(run => (
                    <option key={run.id} value={run.id}>
                      {run.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="toolbar" style={{ marginTop: 16 }}>
              <label className="row small">
                <input
                  type="checkbox"
                  checked={compare}
                  disabled={!baseline || !experiment}
                  onChange={event => setCompare(event.target.checked)}
                  style={{ accentColor: "#1f5745" }}
                />
                Compare baseline & experiment
              </label>
              <div className="tabs" aria-label="Focused research run">
                {(["BASELINE", "EXPERIMENT"] as const).map(kind => (
                  <button
                    key={kind}
                    className={`tab ${active?.kind === kind ? "active" : ""}`}
                    aria-pressed={active?.kind === kind}
                    disabled={kind === "BASELINE" ? !baseline : !experiment}
                    onClick={() => {
                      setFocus(kind);
                      resetTrials();
                    }}
                  >
                    {kind === "BASELINE" ? "Baseline" : "Experiment"} detail
                  </button>
                ))}
              </div>
            </div>
            {(!baseline || !experiment) && (
              <p className="muted small">
                The adapter has not supplied both run types. The available run
                is shown without inventing a comparator.
              </p>
            )}
            {active && (
              <p className="muted small">
                Focused record: <strong>{active.name}</strong> · {active.id} ·{" "}
                {active.period}.{" "}
                {comparing
                  ? "Curves align on supplied date keys; missing observations are not interpolated."
                  : "Single-run view is active."}
              </p>
            )}
          </Panel>
          {active && (
            <>
              <div className="stats-row">
                <Stat
                  label="Focused sample CAGR"
                  value={format(active.cagr, "%")}
                  detail={active.name}
                />
                <Stat
                  label="Sample max drawdown"
                  value={format(active.drawdown, "%")}
                  detail="Historical sample, not a risk ceiling"
                  tone="amber"
                />
                <Stat
                  label="Trade observations"
                  value={active.trades}
                  detail={active.period}
                />
                <Stat
                  label="Sample profit factor"
                  value={format(active.profitFactor)}
                  detail="Synthetic performance only"
                />
              </div>
              <Panel
                title="Equity curve"
                subtitle="SAMPLE · account equity and supplied benchmark values"
              >
                {!curves.length ? (
                  <EmptyState
                    title="No equity observations"
                    description="The selected sample contains no curve points."
                    onRetry={retry}
                  />
                ) : (
                  <div style={{ width: "100%", height: 320 }}>
                    <ResponsiveContainer>
                      <LineChart
                        data={curves}
                        margin={{ top: 12, right: 18, bottom: 4, left: 12 }}
                      >
                        <CartesianGrid stroke="#e8ede9" vertical={false} />
                        <XAxis
                          dataKey="date"
                          minTickGap={45}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis
                          tickFormatter={value =>
                            `$${Math.round(Number(value) / 1000)}k`
                          }
                          tick={{ fontSize: 11 }}
                          width={65}
                          domain={["auto", "auto"]}
                        />
                        <Tooltip
                          formatter={(value: number, name: string) => [
                            `$${format(value)}`,
                            name,
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        {comparing ? (
                          <>
                            <Line
                              type="monotone"
                              dataKey="baseline"
                              name={baseline!.name}
                              stroke="#1f5745"
                              strokeWidth={2.5}
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="experiment"
                              name={experiment!.name}
                              stroke="#b18a44"
                              strokeWidth={2}
                              dot={false}
                            />
                          </>
                        ) : (
                          <Line
                            type="monotone"
                            dataKey="active"
                            name={active.name}
                            stroke="#1f5745"
                            strokeWidth={2.5}
                            dot={false}
                          />
                        )}
                        <Line
                          type="monotone"
                          dataKey="benchmark"
                          name="Supplied benchmark"
                          stroke="#87968c"
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>
              <Panel
                title="Drawdown curve"
                subtitle="SAMPLE · drawdown percentages from the selected run records"
              >
                {!curves.length ? (
                  <EmptyState title="No drawdown observations" />
                ) : (
                  <div style={{ width: "100%", height: 190 }}>
                    <ResponsiveContainer>
                      <AreaChart data={curves} margin={{ right: 18, left: 12 }}>
                        <CartesianGrid stroke="#e8ede9" vertical={false} />
                        <XAxis
                          dataKey="date"
                          minTickGap={45}
                          tick={{ fontSize: 10 }}
                        />
                        <YAxis
                          tickFormatter={value => `${value}%`}
                          tick={{ fontSize: 10 }}
                          width={65}
                        />
                        <ReferenceLine y={0} stroke="#b7c1ba" />
                        <Tooltip
                          formatter={(value: number, name: string) => [
                            format(value, "%"),
                            name,
                          ]}
                        />
                        {comparing ? (
                          <>
                            <Area
                              type="monotone"
                              dataKey="baselineDrawdown"
                              name={baseline!.name}
                              stroke="#1f5745"
                              fill="#1f5745"
                              fillOpacity={0.12}
                            />
                            <Area
                              type="monotone"
                              dataKey="experimentDrawdown"
                              name={experiment!.name}
                              stroke="#b18a44"
                              fill="#b18a44"
                              fillOpacity={0.09}
                            />
                          </>
                        ) : (
                          <Area
                            type="monotone"
                            dataKey="activeDrawdown"
                            name={active.name}
                            stroke="#1f5745"
                            fill="#1f5745"
                            fillOpacity={0.12}
                          />
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>
              <Panel
                title="Research phases"
                subtitle="Development, walk-forward and out-of-sample periods are supplied metadata—not proof of validation."
              >
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Run</th>
                        <th>Phase</th>
                        <th>Period</th>
                        <th>Execution status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayed.flatMap(run =>
                        run.phases.map((phase, index) => (
                          <tr key={`${run.id}-${index}`}>
                            <td>{run.name}</td>
                            <td>
                              <Badge
                                tone={
                                  phase.name.toLowerCase().includes("out")
                                    ? "amber"
                                    : "gray"
                                }
                              >
                                {phase.name}
                              </Badge>
                            </td>
                            <td className="mono">{phase.period}</td>
                            <td className="muted">
                              Seeded record · not executed
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {!displayed.some(run => run.phases.length) && (
                  <EmptyState
                    title="Phase metadata unavailable"
                    description="No periods are inferred from the equity curve."
                  />
                )}
              </Panel>
              <div className="tabs" aria-label="Research detail views">
                {(["metrics", "returns", "trials"] as const).map(tab => (
                  <button
                    key={tab}
                    className={`tab ${view === tab ? "active" : ""}`}
                    aria-pressed={view === tab}
                    onClick={() => setView(tab)}
                  >
                    {tab === "metrics"
                      ? "Performance metrics"
                      : tab === "returns"
                        ? "Annual / monthly returns"
                        : "Seeded trial records"}
                  </button>
                ))}
              </div>
              {view === "metrics" && (
                <Panel
                  title="Performance metrics"
                  subtitle="SAMPLE · columns reflect the currently selected run(s)"
                >
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Metric</th>
                          {displayed.map(run => (
                            <th key={run.id}>
                              {run.name}
                              <div className="muted small">{run.kind}</div>
                            </th>
                          ))}
                          {comparing && <th>Experiment − baseline</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.map(metric => (
                          <tr key={metric.key}>
                            <td>{metric.label}</td>
                            {displayed.map(run => (
                              <td key={run.id} className="mono">
                                {format(run[metric.key], metric.unit)}
                              </td>
                            ))}
                            {comparing && (
                              <td className="mono">
                                {format(
                                  experiment![metric.key] -
                                    baseline![metric.key],
                                  metric.unit === "%" ? " pp" : metric.unit
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted small">
                    Differences are descriptive, not an improvement score.
                    Expectancy is shown in R; benchmark lines use the supplied
                    series. Period, risk-free-rate, costs and benchmark
                    assumptions require an actual backend research
                    specification.
                  </p>
                </Panel>
              )}
              {view === "returns" && (
                <>
                  <Panel
                    title="Annual returns"
                    subtitle="SAMPLE · strategy versus each run’s supplied benchmark"
                  >
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Year</th>
                            {displayed.map(run => (
                              <th key={run.id}>
                                {run.name}
                                <div className="muted small">
                                  Strategy / benchmark
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {years.map(year => (
                            <tr key={year}>
                              <td className="mono">{year}</td>
                              {displayed.map(run => {
                                const row = run.annualReturns.find(
                                  item => item.year === year
                                );
                                return (
                                  <td key={run.id} className="mono">
                                    {row
                                      ? `${format(row.strategy, "%")} / ${format(row.benchmark, "%")}`
                                      : "Unavailable"}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!years.length && (
                      <EmptyState title="No annual return observations" />
                    )}
                  </Panel>
                  <Panel
                    title="Monthly returns"
                    subtitle="SAMPLE · sequential period indices; the DTO does not provide calendar-month dates"
                  >
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Sample month</th>
                            {displayed.map(run => (
                              <th key={run.id}>{run.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: months }, (_, index) => (
                            <tr key={index}>
                              <td className="mono">
                                M{String(index + 1).padStart(2, "0")}
                              </td>
                              {displayed.map(run => {
                                const value = run.monthlyReturns[index];
                                return (
                                  <td
                                    key={run.id}
                                    className={`mono ${value === undefined ? "muted" : value >= 0 ? "positive" : "negative"}`}
                                  >
                                    {value === undefined
                                      ? "Unavailable"
                                      : format(value, "%")}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!months && (
                      <EmptyState title="No monthly return observations" />
                    )}
                  </Panel>
                </>
              )}
              {view === "trials" && (
                <Panel
                  title={`Seeded trial records · ${active.name}`}
                  subtitle="Optuna-style mock records only. Filtering inspects existing records; it does not execute or optimize anything."
                  action={<Badge tone="amber">NOT EXECUTED</Badge>}
                >
                  <div className="toolbar" style={{ marginBottom: 16 }}>
                    <label className="small">
                      ATR multiplier
                      <select
                        className="field"
                        aria-label="Trial ATR multiplier"
                        value={trialAtr}
                        onChange={event => {
                          setTrialAtr(event.target.value);
                          setSelectedTrialId(null);
                        }}
                      >
                        <option value="">All multipliers</option>
                        {Array.from(
                          new Set(active.trials.map(trial => trial.atr))
                        )
                          .sort((a, b) => a - b)
                          .map(value => (
                            <option key={value}>{value}</option>
                          ))}
                      </select>
                    </label>
                    <label className="small">
                      Window
                      <select
                        className="field"
                        aria-label="Trial window"
                        value={trialWindow}
                        onChange={event => {
                          setTrialWindow(event.target.value);
                          setSelectedTrialId(null);
                        }}
                      >
                        <option value="">All windows</option>
                        {Array.from(
                          new Set(active.trials.map(trial => trial.window))
                        )
                          .sort((a, b) => a - b)
                          .map(value => (
                            <option key={value}>{value}</option>
                          ))}
                      </select>
                    </label>
                    <Button variant="ghost" onClick={resetTrials}>
                      Clear trial filters
                    </Button>
                  </div>
                  {!trials.length ? (
                    <EmptyState
                      title="No trial records in this view"
                      description="Change filters or select another focused sample run."
                      onRetry={resetTrials}
                    />
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Trial</th>
                            <th>ATR multiplier</th>
                            <th>Window (sessions)</th>
                            <th>Sample CAGR</th>
                            <th>Sample max drawdown</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trials.map(trial => (
                            <tr
                              key={trial.id}
                              style={
                                selectedTrialId === trial.id
                                  ? { background: "#f0f6f2" }
                                  : undefined
                              }
                            >
                              <td>
                                <Button
                                  variant="ghost"
                                  onClick={() =>
                                    setSelectedTrialId(
                                      trial.id === selectedTrialId
                                        ? null
                                        : trial.id
                                    )
                                  }
                                >
                                  Inspect trial #{trial.id}
                                </Button>
                              </td>
                              <td className="mono">{trial.atr}</td>
                              <td className="mono">{trial.window}</td>
                              <td className="mono">
                                {format(trial.cagr, "%")}
                              </td>
                              <td className="mono">
                                {format(trial.drawdown, "%")}
                              </td>
                              <td>
                                <Badge tone="gray">Seeded · not executed</Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {selectedTrial && (
                    <div
                      className="info-banner small"
                      style={{ marginTop: 16 }}
                    >
                      Trial #{selectedTrial.id} inspects ATR ×{" "}
                      {selectedTrial.atr} with a {selectedTrial.window}-session
                      window. Sample CAGR {format(selectedTrial.cagr, "%")};
                      sample drawdown {format(selectedTrial.drawdown, "%")}.
                      These records illustrate parameter sensitivity only; no
                      optimizer, objective, or stability test was executed.
                    </div>
                  )}
                </Panel>
              )}
              <div className="info-banner small">
                Research boundary: run-level metrics and seeded parameter trials
                are available. Sector / RS-regime sensitivity, confidence
                intervals, actual validation provenance, and data-commit
                metadata are not supplied by this DTO; no stability or
                production-performance claim is made.
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
