import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  Copy,
  CheckCircle2,
  Info,
  ShieldCheck,
  Save,
  Calculator,
} from "lucide-react";
import { toast } from "sonner";
import { services } from "@/services";
import { refreshDesk } from "@/hooks/refreshDesk";
import type { OrderInputs, StopMethod } from "@/services/contracts";
import { useUI } from "@/stores/ui";
import {
  Panel,
  PageHeading,
  Badge,
  Button,
  Stat,
  StateBadge,
  Loading,
  EmptyState,
  money,
} from "@/components/desk";
export default function OrderCalculator({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const { ticker, setTicker } = useUI(),
    qc = useQueryClient();
  const [inputs, setInputs] = useState<OrderInputs>({
    ticker,
    equity: 100000,
    buffer: 0.1,
    stopMethod: "ATR × 3",
    riskPercent: 1,
    entrySlippagePerShare: 0.02,
    exitSlippagePerShare: 0.02,
    entryFee: 1,
    exitFee: 1,
    cash: 50000,
  });
  const [copied, setCopied] = useState(false);
  const portfolio = useQuery({
    queryKey: ["portfolio"],
    queryFn: () => services.getPortfolio(),
  });
  const candidates = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  const market = useQuery({
    queryKey: ["market"],
    queryFn: () => services.getMarket(),
  });
  useEffect(() => {
    setInputs(i => ({ ...i, ticker }));
  }, [ticker]);
  useEffect(() => {
    if (portfolio.data)
      setInputs(i => ({
        ...i,
        equity: portfolio.data.equity,
        cash: portfolio.data.cash,
      }));
  }, [portfolio.data]);
  const result = useQuery({
    queryKey: ["proposal-calculation", inputs],
    queryFn: () => services.calculateProposal(inputs),
    retry: false,
  });
  const save = useMutation({
    mutationFn: () => services.saveProposal(inputs),
    onSuccess: async () => {
      await refreshDesk(qc);
      toast.success("Mock proposal saved. No broker order was placed.");
    },
    onError: e => toast.error(e.message),
  });
  if (candidates.isPending || portfolio.isPending) return <Loading />;
  if (
    candidates.isError ||
    portfolio.isError ||
    market.isError ||
    !candidates.data ||
    !portfolio.data
  )
    return (
      <EmptyState
        title="Risk workspace unavailable"
        onRetry={() => {
          candidates.refetch();
          portfolio.refetch();
        }}
      />
    );
  const candidate = candidates.data.find(c => c.ticker === ticker),
    p = result.data;
  const set = (key: keyof OrderInputs, value: number | string) =>
    setInputs(i => ({ ...i, [key]: value }));
  const summary = p
    ? `DEMO PROPOSAL — NOT A BROKER ORDER\n${p.ticker}: Buy Stop ${p.shares} shares at ${money(p.entry)}; stop ${money(p.stop)} (${inputs.stopMethod}).\nRisk ${money(p.actualRisk)} / budget ${money(p.riskBudget)}. Estimated costs ${money(p.estimatedCosts)}.\nBuffer ${money(inputs.buffer)}, expiry ${p.expiry}. Cannot fill on breakout bar. Cash equities only; no leverage.`
    : "";
  return (
    <>
      <PageHeading
        eyebrow="CONSISTENCY / DEFINE RISK FIRST"
        title="Order & risk calculator"
        description="A proposed plan, not a placed order. Every constraint stays visible."
        action={<Badge>DEMO DATA · CASH EQUITIES</Badge>}
      />
      <div className="order-layout">
        <Panel
          title="Proposal inputs"
          subtitle="Changes immediately recalculate the proposed position."
          action={<Calculator size={19} className="muted" />}
        >
          <div className="form-grid">
            <label className="field wide-field">
              Candidate
              <select
                value={ticker}
                onChange={e => setTicker(e.target.value)}
                aria-label="Order candidate"
              >
                {candidates.data.map(c => (
                  <option value={c.ticker} key={c.ticker}>
                    {c.ticker} · {c.name} · {c.state.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Account equity ($)
              <input
                aria-label="Account equity"
                type="number"
                min="1"
                value={inputs.equity}
                onChange={e => set("equity", Number(e.target.value))}
              />
            </label>
            <label className="field">
              Available cash ($)
              <input
                aria-label="Available cash"
                type="number"
                min="0"
                max={portfolio.data.cash}
                value={inputs.cash}
                onChange={e => set("cash", Number(e.target.value))}
              />
              <small>Actual demo cash: {money(portfolio.data.cash)}</small>
            </label>
            <label className="field">
              Entry buffer ($)
              <input
                aria-label="Entry buffer"
                type="number"
                min=".01"
                step=".01"
                value={inputs.buffer}
                onChange={e => set("buffer", Number(e.target.value))}
              />
              <small>Above completed breakout-bar high.</small>
            </label>
            <label className="field">
              Risk per position (%)
              <input
                aria-label="Risk percent"
                type="number"
                min=".1"
                max="2"
                step=".1"
                value={inputs.riskPercent}
                onChange={e => set("riskPercent", Number(e.target.value))}
              />
              <small>1% default · 2% ceiling</small>
            </label>
            <label className="field wide-field">
              Initial stop method
              <select
                aria-label="Stop method"
                value={inputs.stopMethod}
                onChange={e => set("stopMethod", e.target.value as StopMethod)}
              >
                {(["ATR × 3", "ATR × 4", "Donchian 20 Low"] as const).map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <small>Alternatives, not one canonical stop formula.</small>
            </label>
            <label className="field">
              Entry slippage / share ($)
              <input
                aria-label="Entry slippage"
                type="number"
                min="0"
                step=".01"
                value={inputs.entrySlippagePerShare}
                onChange={e =>
                  set("entrySlippagePerShare", Number(e.target.value))
                }
              />
            </label>
            <label className="field">
              Exit slippage / share ($)
              <input
                aria-label="Exit slippage"
                type="number"
                min="0"
                step=".25"
                value={inputs.exitSlippagePerShare}
                onChange={e =>
                  set("exitSlippagePerShare", Number(e.target.value))
                }
              />
            </label>
            <label className="field">
              Entry fee ($)
              <input
                aria-label="Entry fee"
                type="number"
                min="0"
                step=".25"
                value={inputs.entryFee}
                onChange={e => set("entryFee", Number(e.target.value))}
              />
            </label>
            <label className="field">
              Exit fee ($)
              <input
                aria-label="Exit fee"
                type="number"
                min="0"
                step=".25"
                value={inputs.exitFee}
                onChange={e => set("exitFee", Number(e.target.value))}
              />
            </label>
          </div>
          <div className="source-inputs">
            <div>
              <span>Completed breakout high</span>
              <strong>
                {candidate ? money(candidate.breakoutHigh) : "Unknown"}
              </strong>
            </div>
            <div>
              <span>ATR (demo)</span>
              <strong>{candidate ? money(candidate.atr) : "Unknown"}</strong>
            </div>
            <div>
              <span>Donchian 20 Low</span>
              <strong>
                {candidate ? money(candidate.donchianLow) : "Unknown"}
              </strong>
            </div>
          </div>
        </Panel>
        <div>
          <Panel
            title="Proposed Buy Stop"
            subtitle="No order transmission. Manually record a later fill."
            action={
              <Badge tone={p && p.shares > 0 ? "green" : "amber"}>
                {p ? "CALCULATED" : "AWAITING INPUT"}
              </Badge>
            }
          >
            {result.isPending ? (
              <Loading label="Recalculating proposal…" />
            ) : result.error ? (
              <EmptyState
                title="Cannot calculate this proposal"
                description={result.error.message}
              />
            ) : (
              p && (
                <>
                  <div className="order-price">
                    <span>
                      {ticker} <Badge>PROPOSED</Badge>
                    </span>
                    <strong>{money(p.entry)}</strong>
                    <span className="small muted">
                      Above the breakout bar · expires {p.expiry}
                    </span>
                  </div>
                  <div className="order-result-grid">
                    <Stat
                      label="Position size"
                      value={`${p.shares} shares`}
                      detail={money(p.positionValue)}
                    />
                    <Stat
                      label="Initial stop"
                      value={money(p.stop)}
                      detail={inputs.stopMethod}
                    />
                    <Stat
                      label="Risk budget"
                      value={money(p.riskBudget)}
                      detail={`${inputs.riskPercent}% of equity`}
                    />
                    <Stat
                      label="Planned initial risk"
                      value={money(p.actualRisk)}
                      detail={`Distance ${money(p.stopDistance)} / share`}
                    />
                  </div>
                  <div className="binding-constraint">
                    <ShieldCheck size={17} />
                    <div>
                      <strong>Binding constraint: {p.bindingConstraint}</strong>
                      <p>
                        Estimated stop-out costs: {money(p.estimatedCosts)}
                      </p>
                    </div>
                  </div>
                  <div className="proposal-checks">
                    {p.checks.map(check => (
                      <div key={check.name}>
                        <div>
                          <strong>{check.name}</strong>
                          <p>{check.detail}</p>
                        </div>
                        <Badge
                          tone={
                            check.status === "PASS"
                              ? "green"
                              : check.status === "BLOCKED"
                                ? "red"
                                : "amber"
                          }
                        >
                          {check.status.toLowerCase()}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  <div className="order-actions">
                    <Button
                      variant="primary"
                      onClick={() => save.mutate()}
                      disabled={
                        save.isPending ||
                        p.shares <= 0 ||
                        p.checks.some(c => c.status === "BLOCKED") ||
                        !market.data?.permissions.can_place_new_entry_order
                      }
                    >
                      <Save size={15} />
                      Save mock proposal
                    </Button>
                    <Button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(summary);
                          setCopied(true);
                          toast.success("Proposed order summary copied");
                        } catch {
                          toast.error(
                            "Clipboard unavailable. Use the selectable summary below."
                          );
                        }
                      }}
                    >
                      {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                      Copy summary
                    </Button>
                  </div>
                  <details className="summary-details">
                    <summary>View / select proposed order summary</summary>
                    <pre>{summary}</pre>
                  </details>
                </>
              )
            )}
          </Panel>
          <div className="info-banner">
            <Info size={17} />
            <div>
              <strong>Unresolved source allocation values</strong>
              <p>
                “Risk per day 4–8%” and “maximum risk allocation 10–20%” have no
                supplied calculation. Informational only; not enforced as
                limits. CFD exposure is not equity portfolio risk.
              </p>
            </div>
          </div>
          <Button
            className="full-width"
            onClick={() => onNavigate("discipline")}
          >
            Review decision discipline
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
    </>
  );
}
