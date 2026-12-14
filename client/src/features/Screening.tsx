import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Search,
  SlidersHorizontal,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  XCircle,
  HelpCircle,
  History,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { services } from "@/services";
import { refreshDesk } from "@/hooks/refreshDesk";
import type { Candidate, CandidateState } from "@/services/contracts";
import { relativeStrength, reviewEvidence } from "@/domain";
import { useUI } from "@/stores/ui";
import {
  Badge,
  Button,
  Panel,
  PageHeading,
  StateBadge,
  Modal,
  Loading,
  EmptyState,
  money,
  pct,
} from "@/components/desk";
const states: CandidateState[] = [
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
];
export default function Screening({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const [search, setSearch] = useState(""),
    [state, setState] = useState("All states"),
    [event, setEvent] = useState("All events"),
    [align, setAlign] = useState("All alignment"),
    [rs, setRs] = useState("All RS"),
    [liquidity, setLiquidity] = useState("All liquidity"),
    [detail, setDetail] = useState<Candidate | null>(null),
    [next, setNext] = useState<CandidateState>("WATCHLIST"),
    [reason, setReason] = useState("Manual evidence review");
  const { sector, setSector, setTicker } = useUI(),
    qc = useQueryClient();
  const data = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  const transition = useMutation({
    mutationFn: () =>
      services.transitionCandidate(detail!.ticker, next, reason),
    onSuccess: async () => {
      await refreshDesk(qc);
      setDetail(null);
      toast.success("Candidate state recorded");
    },
    onError: e => toast.error(e.message),
  });
  if (data.isPending) return <Loading />;
  if (data.isError || !data.data)
    return (
      <EmptyState
        title="Screening snapshot unavailable"
        onRetry={() => data.refetch()}
      />
    );
  const all = data.data,
    filter1 = (c: Candidate) => reviewEvidence(c.evidence, 1) === "PASS",
    filter3 = (c: Candidate) => reviewEvidence(c.evidence, 3);
  const tier1 = all.filter(filter1),
    tier2 = tier1.filter(c => c.alignment === "ALIGNED"),
    filter3Results = all.map(c => ({ ticker: c.ticker, status: filter3(c) })),
    qualityPass = filter3Results.filter(r => r.status === "PASS").length;
  const visible = all.filter(
    c =>
      (c.ticker + " " + c.name).toLowerCase().includes(search.toLowerCase()) &&
      (state === "All states" || c.state === state) &&
      (sector === "All sectors" || c.sector === sector) &&
      (event === "All events" || c.eventRisk === event) &&
      (align === "All alignment" || c.alignment === align) &&
      (rs === "All RS" ||
        (rs === "Positive vs. SPY"
          ? relativeStrength(c.stockReturn, c.spyReturn) > 0
          : relativeStrength(c.stockReturn, c.spyReturn) <= 0)) &&
      (liquidity === "All liquidity" || c.volume >= 1_000_000)
  );
  return (
    <>
      <PageHeading
        eyebrow="CONTROL / EVIDENCE-LED SELECTION"
        title="Screening funnel"
        description="A broad scan, a deliberate chart review. No fixed quotas or hidden candidates."
        action={<Badge>DEMO DATA</Badge>}
      />
      <div className="screening-stages">
        {[
          {
            name: "Candidate universe",
            sub: "All seeded records",
            count: all.length,
          },
          {
            name: "Filter 1",
            sub: "Tier 1 · liquidity & setup",
            count: tier1.length,
          },
          {
            name: "Filter 2",
            sub: "Tier 2 · M/W/D alignment",
            count: tier2.length,
          },
          {
            name: "Filter 3 review",
            sub: "Manual quality evidence · PASS only",
            count: qualityPass,
          },
        ].map((f, i) => (
          <div className="screen-stage" key={f.name}>
            <span className="eyebrow">
              0{i + 1} / {f.sub}
            </span>
            <div>
              <strong>{f.count}</strong>
              <span>{f.name}</span>
            </div>
            {i < 3 && <ArrowRight size={17} />}
          </div>
        ))}
      </div>
      <Panel
        title="Candidate workspace"
        subtitle="Select a ticker for evidence, lifecycle history and the four chart contexts."
        action={
          <span className="small muted">
            {visible.length} of {all.length} candidates
          </span>
        }
      >
        <div className="screening-filters">
          <label className="search-field">
            <Search size={15} />
            <input
              aria-label="Search candidates"
              placeholder="Search ticker or company…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Candidate state"
            value={state}
            onChange={e => setState(e.target.value)}
          >
            <option>All states</option>
            {states.map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Candidate sector"
            value={sector}
            onChange={e => setSector(e.target.value)}
          >
            <option>All sectors</option>
            {Array.from(new Set(all.map(c => c.sector))).map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Event risk"
            value={event}
            onChange={e => setEvent(e.target.value)}
          >
            {["All events", "CLEAR", "EARNINGS", "M&A", "UNKNOWN"].map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Timeframe alignment"
            value={align}
            onChange={e => setAlign(e.target.value)}
          >
            {["All alignment", "ALIGNED", "NOT_ALIGNED", "UNKNOWN"].map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Relative strength filter"
            value={rs}
            onChange={e => setRs(e.target.value)}
          >
            {["All RS", "Positive vs. SPY", "Nonpositive vs. SPY"].map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Liquidity filter"
            value={liquidity}
            onChange={e => setLiquidity(e.target.value)}
          >
            <option>All liquidity</option>
            <option>≥ 1M shares / day</option>
          </select>
        </div>
        <div className="table-wrap">
          <table className="data-table candidate-table">
            <thead>
              <tr>
                <th>Ticker / sector</th>
                <th>Price</th>
                <th>Avg. vol / $ vol</th>
                <th>D / W 200 SMA</th>
                <th>M/W/D</th>
                <th>RS vs. SPY / sector</th>
                <th>4PS phase</th>
                <th>Event risk</th>
                <th>Lifecycle</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map(c => (
                <tr
                  key={c.ticker}
                  onClick={() => {
                    setDetail(c);
                    setNext(
                      c.state === "CANDIDATE"
                        ? "WATCHLIST"
                        : c.state === "WATCHLIST"
                          ? "SETUP_READY"
                          : "BREAKOUT_CONFIRMED"
                    );
                  }}
                >
                  <td>
                    <strong className="ticker">{c.ticker}</strong>
                    <small className="cell-subtitle">{c.sector}</small>
                  </td>
                  <td className="mono">
                    {money(c.price)}
                    <small
                      className={`cell-subtitle ${c.change >= 0 ? "positive" : "negative"}`}
                    >
                      {pct(c.change)}
                    </small>
                  </td>
                  <td className="mono">
                    {(c.volume / 1e6).toFixed(1)}M
                    <small className="cell-subtitle">
                      ${(c.dollarVolume / 1e6).toFixed(1)}M
                    </small>
                  </td>
                  <td>
                    <span className="small">
                      D {c.dailyPosition.toLowerCase()} ·{" "}
                      {c.dailySlope.toLowerCase()}
                    </span>
                    <small className="cell-subtitle">
                      W {c.weeklyPosition.toLowerCase()} ·{" "}
                      {c.weeklySlope.toLowerCase()}
                    </small>
                  </td>
                  <td>
                    <StateBadge state={c.alignment} />
                  </td>
                  <td className="mono">
                    <span
                      className={
                        c.stockReturn - c.spyReturn >= 0
                          ? "positive"
                          : "negative"
                      }
                    >
                      {pct(relativeStrength(c.stockReturn, c.spyReturn))}
                    </span>
                    <small className="cell-subtitle">
                      {c.sectorReturn === null
                        ? "Unknown mapping"
                        : pct(relativeStrength(c.stockReturn, c.sectorReturn))}
                    </small>
                  </td>
                  <td>
                    <span className={`phase-chip phase-${c.phase}`}>
                      P{c.phase}
                    </span>
                    <small className="cell-subtitle">
                      {
                        [
                          "Proven history",
                          "Consolidation",
                          "Breakout",
                          "Uptrend",
                        ][c.phase - 1]
                      }
                    </small>
                  </td>
                  <td>
                    <StateBadge state={c.eventRisk} />
                    <small className="cell-subtitle">
                      {c.earningsDays === null
                        ? "Earnings unknown"
                        : `${c.earningsDays}d to earnings`}
                    </small>
                  </td>
                  <td>
                    <StateBadge state={c.state} />
                  </td>
                  <td>
                    <ArrowUpRight size={15} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visible.length === 0 && (
          <EmptyState
            title="No matching candidates"
            description="Rejected and unknown candidates remain in the all-states view."
          />
        )}
      </Panel>
      <div className="info-banner">
        <Info size={18} />
        <div>
          <strong>Three filters ≠ four phases.</strong>
          <p>
            4PS: Proven History → Prolonged Consolidation → Breakout
            Confirmation → Uptrend Execution. RS and sector leadership provide
            context, not automatic exclusions. Filter 3 is a manual evidence
            review; the complete proprietary checklist is unavailable.
          </p>
        </div>
      </div>
      {detail && (
        <Modal
          title={`${detail.ticker} · ${detail.name}`}
          description={`${detail.industry} / ${detail.sector} · ${detail.benchmark || "Unknown benchmark mapping"}`}
          wide
          onClose={() => setDetail(null)}
        >
          <div className="candidate-detail-header">
            <div>
              <span className="quote-value">{money(detail.price)}</span>
              <StateBadge state={detail.state} />
            </div>
            <Button
              variant="primary"
              onClick={() => {
                setTicker(detail.ticker);
                onNavigate("analysis");
                setDetail(null);
              }}
            >
              Open four-chart analysis
              <ArrowRight size={15} />
            </Button>
          </div>
          <div className="evidence-list">
            {detail.evidence.map((e, i) => (
              <div
                className={`evidence-item evidence-${e.status.toLowerCase()}`}
                key={i}
              >
                {e.status === "PASS" ? (
                  <CheckCircle2 size={17} />
                ) : e.status === "FAIL" ? (
                  <XCircle size={17} />
                ) : (
                  <HelpCircle size={17} />
                )}
                <div>
                  <span className="eyebrow">FILTER {e.filter}</span>
                  <strong>{e.label}</strong>
                  <p>{e.reason}</p>
                </div>
                <StateBadge state={e.status} />
              </div>
            ))}
          </div>
          <h3 className="section-title">
            <History size={16} />
            Transition history
          </h3>
          <div className="timeline">
            {detail.history.map((h, i) => (
              <div key={i}>
                <span className="timeline-dot" />
                <strong>{h.state.replaceAll("_", " ")}</strong>
                <span className="small muted">{h.date}</span>
                <p>{h.reason}</p>
              </div>
            ))}
          </div>
          <div className="transition-form">
            <h3>Record a lifecycle decision</h3>
            <div className="row">
              <select
                aria-label="Next candidate state"
                value={next}
                onChange={e => setNext(e.target.value as CandidateState)}
              >
                {states.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input
                aria-label="Transition reason"
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Reason code / evidence"
              />
              <Button
                onClick={() => transition.mutate()}
                disabled={transition.isPending || !reason.trim()}
                variant="primary"
              >
                Record state
              </Button>
            </div>
            <p className="small muted">
              Transitions are validated by the mock service. A state change
              never places a broker order.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
