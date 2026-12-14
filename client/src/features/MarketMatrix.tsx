import { ArrowUpRight, ArrowDownRight, Info, ShieldCheck } from "lucide-react";
import type { Market } from "@/services/contracts";
import { Badge } from "@/components/desk";
export default function MarketMatrix({
  market,
  compact = false,
}: {
  market: Market;
  compact?: boolean;
}) {
  const d = market.observations.find(o => o.timeframe === "Daily")!,
    w = market.observations.find(o => o.timeframe === "Weekly")!;
  return (
    <div className={`market-matrix ${compact ? "compact" : ""}`}>
      <div className="matrix-labels">
        <span>200 SMA DIRECTION</span>
        <span>Weekly →</span>
      </div>
      <div className="matrix-grid">
        {[
          {
            ds: "RISING",
            ws: "RISING",
            title: "Bullish",
            note: "Both averages rising",
            icon: ArrowUpRight,
          },
          {
            ds: "RISING",
            ws: "FALLING",
            title: "Transition",
            note: "Directions disagree",
            icon: Info,
          },
          {
            ds: "FALLING",
            ws: "RISING",
            title: "Transition",
            note: "Directions disagree",
            icon: Info,
          },
          {
            ds: "FALLING",
            ws: "FALLING",
            title: "Bearish",
            note: "Both averages falling",
            icon: ArrowDownRight,
          },
        ].map(cell => {
          const active = d.slope === cell.ds && w.slope === cell.ws;
          const Icon = cell.icon;
          return (
            <div
              className={`matrix-cell ${active ? "selected" : ""}`}
              key={cell.ds + cell.ws}
            >
              <div className="row">
                <Icon size={16} />
                <strong>{cell.title}</strong>
                {active && <span className="matrix-dot" />}
              </div>
              <span>{cell.note}</span>
              <small>
                D {cell.ds.toLowerCase()} · W {cell.ws.toLowerCase()}
              </small>
            </div>
          );
        })}
      </div>
      <p className="small muted matrix-note">
        Direction is not price position. Flat or unknown slopes are evaluated
        separately; transition is not sideways.
      </p>
      {!compact && (
        <>
          <div className="observation-table">
            {market.observations.map(o => (
              <div key={o.timeframe}>
                <strong>{o.timeframe}</strong>
                <span>Close {o.close.toLocaleString()}</span>
                <span>200 SMA {o.sma200.toLocaleString()}</span>
                <Badge tone={o.position === "ABOVE" ? "green" : "amber"}>
                  {o.position}
                </Badge>
                <Badge tone={o.slope === "RISING" ? "green" : "amber"}>
                  {o.slope}
                </Badge>
              </div>
            ))}
          </div>
          <div className="info-banner">
            <ShieldCheck size={20} />
            <div>
              <strong>Provisional Long Only permission</strong>
              <p>
                Requires price above both 200 SMAs, both slopes rising, and
                valid, fresh demo data. Lookback:{" "}
                {market.settings.slopeLookback} bars; flat tolerance:{" "}
                {market.settings.flatTolerance}%. Configurable engineering
                settings, not confirmed Sublime parameters.
              </p>
            </div>
          </div>
          <div className="permissions-list">
            {Object.entries(market.permissions)
              .filter(([key]) => key !== "reasons")
              .map(([key, value]) => (
                <div key={key}>
                  <span className="mono">{key}</span>
                  <Badge tone={value ? "green" : "red"}>
                    {value ? "Allowed" : "Blocked"}
                  </Badge>
                </div>
              ))}
          </div>
          {market.permissions.reasons.map(r => (
            <p className="small muted" key={r}>
              {r}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
