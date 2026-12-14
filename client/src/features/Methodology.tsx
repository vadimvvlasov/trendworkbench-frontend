import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { services } from "@/services";
import type { MethodologyRule } from "@/services/contracts";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  Stat,
} from "@/components/desk";

type Props = { onNavigate?: (page: string) => void };
type Classification = MethodologyRule["classification"];
const classifications: {
  value: Classification | "";
  label: string;
  tone: "green" | "amber" | "gray";
}[] = [
  { value: "", label: "All rules", tone: "gray" },
  { value: "SOURCE_CONFIRMED", label: "Source confirmed", tone: "green" },
  {
    value: "ENGINEERING_PROVISIONAL",
    label: "Engineering provisional",
    tone: "amber",
  },
  { value: "UNRESOLVED", label: "Unresolved", tone: "amber" },
];
const proprietaryLabels = [
  "Trend Filter",
  "LTI",
  "H.O.T",
  "pyHL",
  "mPiv9 Levels",
  "wPiv11 Levels",
  "wPiv4 Levels",
  "dwPiv Levels",
  "BoS",
];

export default function Methodology(_props: Props = {}) {
  const query = useQuery<MethodologyRule[]>({
    queryKey: ["methodology"],
    queryFn: () => services.getMethodology(),
  });
  const [search, setSearch] = useState("");
  const [classification, setClassification] = useState<Classification | "">("");
  const [implementation, setImplementation] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const rules = query.data ?? [];
  const filtered = rules.filter(
    rule =>
      (!classification || rule.classification === classification) &&
      (!implementation || rule.implementation === implementation) &&
      `${rule.id} ${rule.rule} ${rule.source} ${rule.implementation} ${rule.detail}`
        .toLowerCase()
        .includes(search.toLowerCase())
  );
  const clear = () => {
    setSearch("");
    setClassification("");
    setImplementation("");
    setExpandedId(null);
  };
  const retry = () => {
    void query.refetch();
  };
  const unresolvedCount = rules.filter(
    rule => rule.classification === "UNRESOLVED"
  ).length;

  return (
    <div className="page-grid">
      <PageHeading
        eyebrow="Governance / Source registry"
        title="Methodology decisions"
        description="Keep source evidence, demo engineering choices, and unknown definitions visibly separate."
        action={<Badge tone="amber">DEMO IMPLEMENTATION REGISTRY</Badge>}
      />
      <div className="info-banner">
        Source-confirmed does not mean every implementation parameter is known.
        Provisional rules are transparent demo choices; unresolved formulas
        never silently pass a stock-quality screen.
      </div>
      {query.isPending ? (
        <Panel>
          <div role="status" className="muted">
            Loading methodology and source references…
          </div>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <EmptyState
            title="Source registry unavailable"
            description={
              query.error instanceof Error
                ? query.error.message
                : "Could not load methodology decisions."
            }
            onRetry={retry}
          />
        </Panel>
      ) : !rules.length ? (
        <Panel>
          <EmptyState
            title="No methodology records"
            description="Retry or restore the global demo seed. No source references or formulas are invented when the adapter is empty."
            onRetry={retry}
          />
        </Panel>
      ) : (
        <>
          <div className="stats-row">
            <Stat
              label="Source confirmed"
              value={
                rules.filter(rule => rule.classification === "SOURCE_CONFIRMED")
                  .length
              }
              detail="Source-backed principle or criterion"
              tone="green"
            />
            <Stat
              label="Engineering provisional"
              value={
                rules.filter(
                  rule => rule.classification === "ENGINEERING_PROVISIONAL"
                ).length
              }
              detail="Transparent, configurable demo choice"
              tone="amber"
            />
            <Stat
              label="Unresolved"
              value={unresolvedCount}
              detail="Needs a definition or source clarification"
              tone="amber"
            />
          </div>
          <Panel
            title="Rules & source references"
            subtitle={`${filtered.length} of ${rules.length} records in view. Expand a row for the recorded explanation.`}
            action={
              <Button
                variant="ghost"
                disabled={query.isFetching}
                onClick={retry}
              >
                {query.isFetching ? "Refreshing…" : "Refresh registry"}
              </Button>
            }
          >
            <div
              className="tabs"
              aria-label="Rule classification"
              style={{ flexWrap: "wrap", marginBottom: 16 }}
            >
              {classifications.map(item => (
                <button
                  key={item.value}
                  className={`tab ${classification === item.value ? "active" : ""}`}
                  aria-pressed={classification === item.value}
                  onClick={() => {
                    setClassification(item.value);
                    setExpandedId(null);
                  }}
                >
                  {item.label}
                  {item.value
                    ? ` (${rules.filter(rule => rule.classification === item.value).length})`
                    : ""}
                </button>
              ))}
            </div>
            <div className="toolbar" style={{ marginBottom: 16 }}>
              <input
                className="field grow"
                aria-label="Search methodology rules"
                placeholder="Search rule, source, status, or explanation…"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
              <select
                className="field"
                aria-label="Implementation status"
                value={implementation}
                onChange={event => setImplementation(event.target.value)}
              >
                <option value="">All implementation statuses</option>
                {Array.from(new Set(rules.map(rule => rule.implementation)))
                  .sort()
                  .map(value => (
                    <option key={value} value={value}>
                      {value.replaceAll("_", " ")}
                    </option>
                  ))}
              </select>
              <Button variant="ghost" onClick={clear}>
                Clear filters
              </Button>
            </div>
            {!filtered.length ? (
              <EmptyState
                title="No rules match this view"
                description="Broaden the search or remove the classification / implementation filter."
                onRetry={clear}
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rule / decision</th>
                      <th>Classification</th>
                      <th>Source reference</th>
                      <th>Implementation status</th>
                      <th>Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(rule => {
                      const category = classifications.find(
                        item => item.value === rule.classification
                      )!;
                      const expanded = expandedId === rule.id;
                      return (
                        <tr
                          key={rule.id}
                          style={
                            expanded ? { background: "#f5f8f5" } : undefined
                          }
                        >
                          <td
                            style={{
                              minWidth: 260,
                              maxWidth: 410,
                              whiteSpace: "normal",
                            }}
                          >
                            <div className="mono muted small">{rule.id}</div>
                            <strong>{rule.rule}</strong>
                            {expanded && (
                              <div className="small" style={{ marginTop: 12 }}>
                                <p>{rule.detail}</p>
                                {rule.classification === "UNRESOLVED" && (
                                  <p className="muted">
                                    No proprietary formula is inferred. This
                                    record is not treated as a pass or used to
                                    create a stock quality score.
                                  </p>
                                )}
                                {rule.classification ===
                                  "ENGINEERING_PROVISIONAL" && (
                                  <p className="muted">
                                    This is a demo engineering assumption, not a
                                    confirmed Sublime parameter.
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td>
                            <Badge tone={category.tone}>{category.label}</Badge>
                          </td>
                          <td
                            className="small"
                            style={{
                              minWidth: 180,
                              maxWidth: 280,
                              whiteSpace: "normal",
                            }}
                          >
                            {rule.source || "Source reference not supplied"}
                          </td>
                          <td>
                            <Badge
                              tone={
                                rule.classification === "UNRESOLVED"
                                  ? "amber"
                                  : rule.classification === "SOURCE_CONFIRMED"
                                    ? "green"
                                    : "gray"
                              }
                            >
                              {rule.implementation}
                            </Badge>
                          </td>
                          <td>
                            <Button
                              variant="ghost"
                              aria-expanded={expanded}
                              onClick={() =>
                                setExpandedId(expanded ? null : rule.id)
                              }
                            >
                              {expanded ? "Close explanation" : "Inspect rule"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel
            title="Proprietary formula boundary"
            subtitle="Names from the supplied methodology are preserved without guessing their definitions."
            action={<Badge tone="amber">UNKNOWN_DEFINITION</Badge>}
          >
            <div className="row" style={{ flexWrap: "wrap", marginBottom: 14 }}>
              {proprietaryLabels.map(label => (
                <Button
                  key={label}
                  variant="secondary"
                  onClick={() => {
                    setSearch(label);
                    setClassification("");
                    setImplementation("");
                    setExpandedId(null);
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            <p className="muted small">
              These labels are not implemented as proprietary signals. Selecting
              a label searches the service-backed registry; if no matching
              record exists, the empty view is shown rather than a fabricated
              formula. The full Blueprint high-probability stock checklist is
              also not supplied. No 0–100 stock quality score is invented.
            </p>
          </Panel>
          <Panel
            title="Values requiring clarification"
            subtitle="Informational source ambiguities—not enforced risk limits"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: 20,
              }}
            >
              <div>
                <Badge tone="amber">Entry & trend settings</Badge>
                <p className="small">
                  The “10–20% above/below entry bar” phrase is ambiguous and is
                  not applied literally. Slope lookback and flat tolerance
                  remain configurable provisional demo settings.
                </p>
              </div>
              <div>
                <Badge tone="amber">Stops & additions</Badge>
                <p className="small">
                  Initial and trailing-stop alternatives must remain separate.
                  Exact compound trigger and spacing are unconfirmed; nominal
                  breakeven does not remove gap or execution risk.
                </p>
              </div>
              <div>
                <Badge tone="amber">Undefined source allocations</Badge>
                <p className="small">
                  “Risk per day 4–8%” and “maximum risk allocation 10–20%” have
                  no supplied calculation. The 20% CFD/spread-betting exposure
                  figure is not mapped to cash-equity portfolio open risk.
                </p>
              </div>
            </div>
          </Panel>
          <p className="muted small">
            References are displayed exactly as supplied by the service adapter.
            Missing slide/page detail is not invented, and a reference label is
            not independent source verification by this prototype.
          </p>
        </>
      )}
    </div>
  );
}
