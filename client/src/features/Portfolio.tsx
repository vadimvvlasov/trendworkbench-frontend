import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Plus,
  ChevronDown,
  ChevronRight,
  Pencil,
  FileText,
  Info,
  ShieldCheck,
  Wallet,
  CalendarDays,
} from "lucide-react";
import { toast } from "sonner";
import { services } from "@/services";
import { refreshDesk } from "@/hooks/refreshDesk";
import type { PositionLot, Proposal } from "@/services/contracts";
import { aggregateRisk, canAddPosition } from "@/domain";
import {
  Panel,
  Button,
  PageHeading,
  Badge,
  Stat,
  Loading,
  EmptyState,
  Modal,
  money,
  pct,
} from "@/components/desk";
type Action =
  | { kind: "fill"; proposal: Proposal }
  | { kind: "exit" | "stop"; lot: PositionLot }
  | { kind: "addition" | "note"; ticker: string };
export default function Portfolio({
  onNavigate,
}: {
  onNavigate: (page: string) => void;
}) {
  const [tab, setTab] = useState("Positions"),
    [expanded, setExpanded] = useState<string[]>(["NVDA"]),
    [action, setAction] = useState<Action | null>(null),
    [price, setPrice] = useState(0),
    [shares, setShares] = useState(1),
    [fees, setFees] = useState(1),
    [stop, setStop] = useState(0),
    [note, setNote] = useState(""),
    [noteAction, setNoteAction] = useState("NOTE");
  const qc = useQueryClient(),
    data = useQuery({
      queryKey: ["portfolio"],
      queryFn: () => services.getPortfolio(),
    }),
    proposals = useQuery({
      queryKey: ["proposals"],
      queryFn: () => services.getProposals(),
    });
  const invalidate = () => refreshDesk(qc);
  const mutation = useMutation({
    mutationFn: async () => {
      if (!action) return;
      if (action.kind === "fill")
        await services.recordFill(action.proposal.id, price, fees, note);
      else if (action.kind === "exit")
        await services.recordExit(action.lot.id, shares, price, fees, note);
      else if (action.kind === "stop")
        await services.moveStop(action.lot.id, stop);
      else if (action.kind === "addition")
        await services.recordAddition(action.ticker, shares, price, stop, note);
      else if (action.kind === "note")
        await services.addJournalNote(action.ticker, noteAction, note);
    },
    onSuccess: async () => {
      await invalidate();
      setAction(null);
      toast.success("Manual demo record saved. No broker action taken.");
    },
    onError: e => toast.error(e.message),
  });
  const cancel = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "CANCELLED" | "EXPIRED";
    }) => services.updateProposal(id, status),
    onSuccess: async () => {
      await invalidate();
      toast.success("Proposal updated");
    },
    onError: e => toast.error(e.message),
  });
  if (data.isPending) return <Loading />;
  if (data.isError || proposals.isError || !data.data)
    return (
      <EmptyState
        title="Portfolio snapshot unavailable"
        onRetry={() => data.refetch()}
      />
    );
  const p = data.data,
    risk = aggregateRisk(p.lots, p.equity),
    symbols = Array.from(new Set(p.lots.map(l => l.ticker))),
    pending = (proposals.data || []).filter(p => p.status === "PROPOSED");
  const openAction = (a: Action) => {
    setAction(a);
    setNote("");
    setFees(1);
    if (a.kind === "fill") {
      setPrice(a.proposal.entry);
      setShares(a.proposal.shares);
    } else if (a.kind === "exit" || a.kind === "stop") {
      setPrice(a.lot.marketPrice);
      setShares(a.lot.shares);
      setStop(
        a.kind === "stop" ? Math.max(a.lot.entry, a.lot.stop) : a.lot.stop
      );
    } else if (a.kind === "addition") {
      const l = p.lots.find(l => l.ticker === a.ticker)!;
      setPrice(l.marketPrice);
      setShares(10);
      setStop(l.marketPrice * 0.94);
    } else setNoteAction("NOTE");
  };
  return (
    <>
      <PageHeading
        eyebrow="CONSISTENCY / MANUALLY CONFIRMED POSITIONS"
        title="Portfolio & trade journal"
        description="Proposals are separate from fills. Every lot has its own risk and history."
        action={
          <Button variant="primary" onClick={() => onNavigate("orders")}>
            <Plus size={15} />
            New proposal
          </Button>
        }
      />
      <div className="stats-row portfolio-stats">
        <Stat
          label="Account equity"
          value={money(p.equity, 0)}
          detail="Synthetic account snapshot"
        />
        <Stat
          label="Available cash"
          value={money(p.cash, 0)}
          detail={`${(100 - (p.cash / p.equity) * 100).toFixed(1)}% cash utilization`}
        />
        <Stat
          label="Open risk"
          value={`${risk.openRiskPercent.toFixed(2)}%`}
          detail={money(risk.openRisk)}
        />
        <Stat
          label="Gross exposure"
          value={`${risk.grossExposurePercent.toFixed(1)}%`}
          detail={money(risk.grossExposure)}
        />
      </div>
      <div className="tabs page-tabs">
        {["Positions", "Order proposals", "Trade journal"].map(t => (
          <button
            key={t}
            className={`tab ${t === tab ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Positions"
              ? ` · ${symbols.length}`
              : t === "Order proposals"
                ? ` · ${pending.length}`
                : ""}
          </button>
        ))}
      </div>
      {tab === "Positions" && (
        <>
          <Panel
            title="Open positions"
            subtitle="Independent initial and addition lots · cash equities only"
            action={<Badge>DEMO DATA</Badge>}
          >
            <div className="table-wrap">
              <table className="data-table positions-table">
                <thead>
                  <tr>
                    <th>Symbol / lot</th>
                    <th>Shares</th>
                    <th>Entry / cost</th>
                    <th>Market value</th>
                    <th>Unrealized P&L</th>
                    <th>R multiple</th>
                    <th>Initial risk</th>
                    <th>Current stop</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {symbols.map(ticker => {
                    const lots = p.lots.filter(l => l.ticker === ticker),
                      qty = lots.reduce((s, l) => s + l.shares, 0),
                      cost = lots.reduce((s, l) => s + l.shares * l.entry, 0),
                      value = lots.reduce(
                        (s, l) => s + l.shares * l.marketPrice,
                        0
                      ),
                      initial = lots.reduce((s, l) => s + l.initialRisk, 0),
                      upnl =
                        value - cost - lots.reduce((s, l) => s + l.fees, 0),
                      isOpen = expanded.includes(ticker);
                    return (
                      <FragmentRows key={ticker}>
                        <tr className="position-group">
                          <td>
                            <button
                              className="ticker-expand"
                              onClick={() =>
                                setExpanded(
                                  isOpen
                                    ? expanded.filter(t => t !== ticker)
                                    : [...expanded, ticker]
                                )
                              }
                            >
                              {isOpen ? (
                                <ChevronDown size={14} />
                              ) : (
                                <ChevronRight size={14} />
                              )}
                              <strong>{ticker}</strong>
                              <Badge>{lots.length} lots</Badge>
                            </button>
                            <small className="cell-subtitle">
                              {lots[0].sector}
                            </small>
                          </td>
                          <td className="mono">{qty}</td>
                          <td className="mono">
                            {money(cost / qty)}
                            <small className="cell-subtitle">
                              {money(cost, 0)}
                            </small>
                          </td>
                          <td className="mono">{money(value, 0)}</td>
                          <td
                            className={
                              upnl >= 0 ? "mono positive" : "mono negative"
                            }
                          >
                            {money(upnl)}
                            <small className="cell-subtitle">
                              {pct((upnl / cost) * 100)}
                            </small>
                          </td>
                          <td className="mono">
                            {(initial > 0 ? upnl / initial : 0).toFixed(2)}R
                          </td>
                          <td className="mono">{money(initial)}</td>
                          <td className="small">Per-lot below</td>
                          <td>
                            <div className="row">
                              <Button
                                variant="ghost"
                                onClick={() =>
                                  openAction({ kind: "addition", ticker })
                                }
                              >
                                <Plus size={13} />
                                Add lot
                              </Button>
                              <button
                                className="icon-button"
                                aria-label={`Add ${ticker} note`}
                                onClick={() =>
                                  openAction({ kind: "note", ticker })
                                }
                              >
                                <FileText size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isOpen &&
                          lots.map(l => {
                            const pnl =
                              l.shares * (l.marketPrice - l.entry) - l.fees;
                            return (
                              <tr className="lot-row" key={l.id}>
                                <td>
                                  <span className="lot-indent" />
                                  <Badge
                                    tone={
                                      l.kind === "INITIAL" ? "gray" : "green"
                                    }
                                  >
                                    {l.kind.toLowerCase()}
                                  </Badge>
                                  <small className="cell-subtitle">
                                    {l.entryDate}
                                  </small>
                                </td>
                                <td className="mono">{l.shares}</td>
                                <td className="mono">{money(l.entry)}</td>
                                <td className="mono">
                                  {money(l.marketPrice * l.shares)}
                                </td>
                                <td
                                  className={
                                    pnl >= 0 ? "mono positive" : "mono negative"
                                  }
                                >
                                  {money(pnl)}
                                </td>
                                <td className="mono">
                                  {(l.initialRisk > 0
                                    ? pnl / l.initialRisk
                                    : 0
                                  ).toFixed(2)}
                                  R
                                </td>
                                <td className="mono">{money(l.initialRisk)}</td>
                                <td>
                                  <span className="mono">{money(l.stop)}</span>
                                  <small className="cell-subtitle">
                                    {l.stopMethod}
                                  </small>
                                </td>
                                <td>
                                  <div className="row">
                                    <Button
                                      variant="ghost"
                                      onClick={() =>
                                        openAction({ kind: "stop", lot: l })
                                      }
                                    >
                                      <Pencil size={12} />
                                      Stop
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      onClick={() =>
                                        openAction({ kind: "exit", lot: l })
                                      }
                                    >
                                      Record exit
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </FragmentRows>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {symbols.length === 0 && (
              <EmptyState
                title="No open positions"
                description="Saved proposals remain separate until you manually confirm a mock fill."
              />
            )}
          </Panel>
          <div className="portfolio-bottom">
            <Panel
              title="Sector exposure"
              subtitle="Market value / demo account equity"
            >
              <div className="exposure-list">
                {Array.from(new Set(p.lots.map(l => l.sector))).map(s => {
                  const value = p.lots
                    .filter(l => l.sector === s)
                    .reduce((a, l) => a + l.marketPrice * l.shares, 0);
                  return (
                    <div key={s}>
                      <div className="row">
                        <span>{s}</span>
                        <strong className="mono">
                          {((value / p.equity) * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div className="exposure-track">
                        <i
                          style={{
                            width: `${Math.min(100, (value / p.equity) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
            <Panel
              title="Portfolio-cycle review"
              action={<CalendarDays size={18} className="muted" />}
            >
              <div className="cycle-reminder">
                <Badge tone="amber">REMINDER ONLY</Badge>
                <h3>Review leadership, not your patience.</h3>
                <p className="muted">
                  Cycle started {p.cycleStarted}. Next review: {p.reviewDue}. A
                  12–24 month review never automatically sells or forces a
                  rebalance.
                </p>
                <p className="small muted">
                  Correlated-group exposure is tracked independently of sector
                  exposure; current groups:{" "}
                  {Object.entries(risk.groupExposure)
                    .map(
                      ([group, value]) =>
                        `${group}: ${((value / p.equity) * 100).toFixed(1)}% (${money(value, 0)})`
                    )
                    .join("; ") || "None"}
                  .
                </p>
                <Button onClick={() => onNavigate("sectors")}>
                  Review sector leadership
                  <ArrowRight size={14} />
                </Button>
              </div>
            </Panel>
          </div>
        </>
      )}
      {tab === "Order proposals" && (
        <Panel
          title="Proposed orders"
          subtitle="These are not broker-confirmed orders. Record only a manually confirmed later fill."
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Shares</th>
                  <th>Buy Stop</th>
                  <th>Stop / method</th>
                  <th>Initial risk</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th>Manual actions</th>
                </tr>
              </thead>
              <tbody>
                {(proposals.data || []).map(o => (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.ticker}</strong>
                      <small className="cell-subtitle">{o.id}</small>
                    </td>
                    <td className="mono">{o.shares}</td>
                    <td className="mono">{money(o.entry)}</td>
                    <td className="mono">
                      {money(o.stop)}
                      <small className="cell-subtitle">
                        {o.inputs.stopMethod}
                      </small>
                    </td>
                    <td className="mono">{money(o.actualRisk)}</td>
                    <td>{o.expiry}</td>
                    <td>
                      <Badge
                        tone={
                          o.status === "FILLED"
                            ? "green"
                            : o.status === "PROPOSED"
                              ? "amber"
                              : "gray"
                        }
                      >
                        {o.status.toLowerCase()}
                      </Badge>
                    </td>
                    <td>
                      {o.status === "PROPOSED" && (
                        <div className="row">
                          <Button
                            variant="primary"
                            onClick={() =>
                              openAction({ kind: "fill", proposal: o })
                            }
                          >
                            Record mock fill
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              cancel.mutate({ id: o.id, status: "CANCELLED" })
                            }
                            disabled={cancel.isPending}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              cancel.mutate({ id: o.id, status: "EXPIRED" })
                            }
                            disabled={cancel.isPending}
                          >
                            Expire
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!proposals.data?.length && (
            <EmptyState
              title="No proposed orders"
              description="Use the calculator to save a mock Buy Stop plan."
              onRetry={() => onNavigate("orders")}
            />
          )}
        </Panel>
      )}
      {tab === "Trade journal" && (
        <>
          <Panel
            title="Closed trades"
            subtitle="Realized results are seeded or manually recorded samples."
          >
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Symbol / lot</th>
                    <th>Shares</th>
                    <th>Entry → exit</th>
                    <th>Realized P&L</th>
                    <th>Realized R</th>
                    <th>Fees</th>
                    <th>Stop / exit reason</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {p.trades.map(t => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.ticker}</strong>
                        <small className="cell-subtitle">
                          {t.lotKind.toLowerCase()}
                        </small>
                      </td>
                      <td className="mono">{t.shares}</td>
                      <td className="mono">
                        {money(t.entry)} → {money(t.exit)}
                      </td>
                      <td
                        className={
                          t.pnl >= 0 ? "positive mono" : "negative mono"
                        }
                      >
                        {money(t.pnl)}
                      </td>
                      <td className="mono">{t.r.toFixed(2)}R</td>
                      <td className="mono">{money(t.fees)}</td>
                      <td>
                        {t.stopMethod}
                        <small className="cell-subtitle">{t.reason}</small>
                      </td>
                      <td>{t.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel
            title="Decision timeline"
            subtitle="Signals, proposals, fills, stop changes, additions and exits."
          >
            <div className="timeline journal-timeline">
              {p.journal.map(j => (
                <div key={j.id}>
                  <span className="timeline-dot" />
                  <div className="row">
                    <strong>
                      {j.ticker} · {j.action.replaceAll("_", " ")}
                    </strong>
                    <span className="small muted">{j.date}</span>
                  </div>
                  <p>{j.detail}</p>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
      {action && (
        <Modal
          title={
            action.kind === "fill"
              ? "Record mock fill"
              : action.kind === "exit"
                ? "Record partial / full exit"
                : action.kind === "stop"
                  ? "Record stop change"
                  : action.kind === "addition"
                    ? "Record independent addition"
                    : "Record decision note"
          }
          description="Manual demo bookkeeping only. No live execution or broker connection."
          onClose={() => setAction(null)}
        >
          <div className="form-grid">
            {action.kind !== "note" && action.kind !== "stop" && (
              <label className="field">
                Fill / exit price ($)
                <input
                  aria-label="Manual price"
                  type="number"
                  min=".01"
                  step=".01"
                  value={price}
                  onChange={e => setPrice(Number(e.target.value))}
                />
              </label>
            )}
            {(action.kind === "exit" || action.kind === "addition") && (
              <label className="field">
                Shares
                <input
                  aria-label="Manual shares"
                  type="number"
                  min="1"
                  max={action.kind === "exit" ? action.lot.shares : undefined}
                  value={shares}
                  onChange={e => setShares(Number(e.target.value))}
                />
              </label>
            )}
            {action.kind === "fill" && (
              <div className="field">
                <span>Confirmed proposal shares</span>
                <strong>{action.proposal.shares}</strong>
                <small>Fill is recorded after the breakout bar.</small>
              </div>
            )}
            {(action.kind === "fill" || action.kind === "exit") && (
              <label className="field">
                Fees ($)
                <input
                  aria-label="Manual fees"
                  type="number"
                  min="0"
                  step=".01"
                  value={fees}
                  onChange={e => setFees(Number(e.target.value))}
                />
              </label>
            )}
            {(action.kind === "stop" || action.kind === "addition") && (
              <label className="field">
                Stop ($)
                <input
                  aria-label="Manual stop"
                  type="number"
                  min=".01"
                  step=".01"
                  value={stop}
                  onChange={e => setStop(Number(e.target.value))}
                />
              </label>
            )}
            {action.kind === "note" && (
              <label className="field wide-field">
                Decision type
                <select
                  value={noteAction}
                  onChange={e => setNoteAction(e.target.value)}
                >
                  <option>NOTE</option>
                  <option>ADDITION_CONSIDERED</option>
                  <option>ADDITION_SKIPPED</option>
                </select>
              </label>
            )}
            <label className="field wide-field">
              Notes / execution context
              <textarea
                aria-label="Manual notes"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Fees, slippage, evidence or reason for this decision…"
                rows={3}
              />
            </label>
          </div>
          {action.kind === "addition" && (
            <div className="info-banner">
              <ShieldCheck size={17} />
              <p>
                Only winning positions may be added to, after the initial stop
                reaches nominal breakeven. Never average down. Add-on trigger /
                spacing remain provisional; the mock adapter validates cash and
                risk. Stop method: Manual price level (no formula inferred).
                Addition fees have no contract field and are explicitly $0;
                enter the actual execution price and record execution-cost
                context in notes.
              </p>
            </div>
          )}
          <div className="modal-actions">
            <Button onClick={() => setAction(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => mutation.mutate()}
              disabled={mutation.isPending}
            >
              Save manual record
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
import { Fragment } from "react";
function FragmentRows({ children }: { children: React.ReactNode }) {
  return <Fragment>{children}</Fragment>;
}
