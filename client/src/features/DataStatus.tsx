import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { services } from "@/services";
import type { DataStatus as DataStatusData } from "@/services/contracts";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  Stat,
} from "@/components/desk";

type Props = { onNavigate?: (page: string) => void };
const count = (value: number) => value.toLocaleString("en-US");
const timestamp = (value: string) =>
  Number.isNaN(Date.parse(value)) ? value : new Date(value).toLocaleString();

export default function DataStatus(_props: Props = {}) {
  const query = useQuery<DataStatusData>({
    queryKey: ["data-status"],
    queryFn: () => services.getDataStatus(),
  });
  const [commitSearch, setCommitSearch] = useState("");
  const [selectedCommitId, setSelectedCommitId] = useState("");
  const [symbolSearch, setSymbolSearch] = useState("");
  const [symbolStatus, setSymbolStatus] = useState<
    "all" | "stale" | "unavailable"
  >("all");
  const [detailSearch, setDetailSearch] = useState("");
  const data = query.data;
  const commits = (data?.commits ?? []).filter(commit =>
    `${commit.id} ${commit.parent} ${commit.message} ${commit.source} ${commit.symbols.join(" ")} ${commit.files.join(" ")}`
      .toLowerCase()
      .includes(commitSearch.toLowerCase())
  );
  const selected =
    commits.find(commit => commit.id === selectedCommitId) ?? commits[0];
  const exceptions = [
    ...(data?.failed ?? []).map(symbol => ({
      symbol,
      status: "unavailable" as const,
    })),
    ...(data?.stale ?? []).map(symbol => ({
      symbol,
      status: "stale" as const,
    })),
  ].filter(
    item =>
      (symbolStatus === "all" || item.status === symbolStatus) &&
      item.symbol.toLowerCase().includes(symbolSearch.toLowerCase())
  );
  const files = (selected?.files ?? []).filter(file =>
    file.toLowerCase().includes(detailSearch.toLowerCase())
  );
  const symbols = (selected?.symbols ?? []).filter(symbol =>
    symbol.toLowerCase().includes(detailSearch.toLowerCase())
  );
  const retry = () => {
    void query.refetch();
  };
  const selectCommit = (id: string) => {
    setSelectedCommitId(id);
    setDetailSearch("");
  };

  return (
    <div className="page-grid">
      <PageHeading
        eyebrow="System / Data lineage"
        title="Data & system status"
        description="Inspect freshness, quality exceptions and the history behind a data snapshot."
        action={<Badge tone="amber">MOCK COMMIT SUMMARIES</Badge>}
      />
      <div className="info-banner">
        This frontend only reads synthetic status records. Refresh reloads the
        mock summary; it does not run backfill, ingestion, correction jobs, or
        database queries.
      </div>
      {query.isPending ? (
        <Panel>
          <div role="status" className="muted">
            Loading data quality and commit summaries…
          </div>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <EmptyState
            title="Data status unavailable"
            description={
              query.error instanceof Error
                ? query.error.message
                : "Could not read the status adapter."
            }
            onRetry={retry}
          />
        </Panel>
      ) : !data ? (
        <Panel>
          <EmptyState
            title="No status snapshot"
            description="Retry or restore the global demo seed."
            onRetry={retry}
          />
        </Panel>
      ) : (
        <>
          <Panel
            title="End-of-day snapshot"
            subtitle="Recorded sample timestamps—not a live data-feed health check."
            action={
              <Button
                variant="secondary"
                disabled={query.isFetching}
                onClick={retry}
              >
                {query.isFetching ? "Reloading…" : "Refresh summary"}
              </Button>
            }
          >
            <div className="form-grid">
              <div>
                <div className="muted small">Initial historical backfill</div>
                <p>{data.backfill || "Unavailable"}</p>
              </div>
              <div>
                <div className="muted small">Last recorded EOD ingestion</div>
                <p className="mono small">
                  {data.lastIngestion
                    ? timestamp(data.lastIngestion)
                    : "Unavailable"}
                </p>
              </div>
              <div>
                <div className="muted small">Last available session</div>
                <p className="mono">{data.lastSession || "Unavailable"}</p>
              </div>
            </div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <Badge tone={data.failed.length ? "red" : "green"}>
                {data.failed.length
                  ? "Unavailable symbols need review"
                  : "No failed symbols reported"}
              </Badge>
              <Badge tone={data.stale.length ? "amber" : "gray"}>
                {data.stale.length
                  ? "Stale records present"
                  : "No stale symbols reported"}
              </Badge>
              <span className="muted small">
                Status is supplied by the adapter; absence of warnings is not a
                live-market guarantee.
              </span>
            </div>
          </Panel>
          <div className="stats-row">
            <Stat
              label="Updated symbols"
              value={count(data.updated)}
              detail="Recorded EOD summary"
              tone="green"
            />
            <Stat
              label="Failed / unavailable"
              value={data.failed.length}
              detail="No successful update available"
              tone={data.failed.length ? "red" : "gray"}
            />
            <Stat
              label="Stale symbols"
              value={data.stale.length}
              detail="Do not treat these as fresh observations"
              tone={data.stale.length ? "amber" : "gray"}
            />
          </div>
          <div className="stats-row">
            <Stat
              label="New rows"
              value={count(data.newRows)}
              detail="Synthetic ingestion summary"
            />
            <Stat
              label="Unchanged rows"
              value={count(data.unchangedRows)}
              detail="Existing records left unchanged"
            />
            <Stat
              label="Corrected rows"
              value={count(data.correctedRows)}
              detail="Correction count, not a new data copy"
              tone={data.correctedRows ? "amber" : "gray"}
            />
          </div>
          <Panel
            title="Quality warnings"
            subtitle={`${data.warnings.length} reported warning${data.warnings.length === 1 ? "" : "s"}`}
          >
            {data.warnings.length ? (
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {data.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`} style={{ padding: "7px 0" }}>
                    <span className="small">{warning}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="muted small">
                No quality warnings in this sample snapshot. This does not
                validate a real dataset.
              </div>
            )}
          </Panel>
          <Panel
            title="Symbol exceptions"
            subtitle="Updated-symbol names are not supplied by the summary DTO; only exception names are shown."
          >
            <div className="toolbar" style={{ marginBottom: 16 }}>
              <input
                className="field grow"
                aria-label="Search symbol exceptions"
                placeholder="Search a symbol…"
                value={symbolSearch}
                onChange={event => setSymbolSearch(event.target.value)}
              />
              <select
                className="field"
                aria-label="Symbol exception status"
                value={symbolStatus}
                onChange={event =>
                  setSymbolStatus(event.target.value as typeof symbolStatus)
                }
              >
                <option value="all">All exceptions</option>
                <option value="stale">Stale only</option>
                <option value="unavailable">Unavailable / failed only</option>
              </select>
              <Button
                variant="ghost"
                onClick={() => {
                  setSymbolSearch("");
                  setSymbolStatus("all");
                }}
              >
                Clear
              </Button>
            </div>
            {!exceptions.length ? (
              <EmptyState
                title={
                  data.failed.length || data.stale.length
                    ? "No exceptions match this view"
                    : "No symbol exceptions reported"
                }
                description="Exception status comes from the recorded sample; no feed request is made."
                onRetry={
                  data.failed.length || data.stale.length
                    ? () => {
                        setSymbolSearch("");
                        setSymbolStatus("all");
                      }
                    : undefined
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Status</th>
                      <th>Interpretation</th>
                      <th>Lineage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exceptions.map((item, index) => (
                      <tr key={`${item.status}-${item.symbol}-${index}`}>
                        <td className="mono">
                          <strong>{item.symbol}</strong>
                        </td>
                        <td>
                          <Badge
                            tone={item.status === "stale" ? "amber" : "red"}
                          >
                            {item.status === "stale"
                              ? "STALE"
                              : "UNAVAILABLE / FAILED"}
                          </Badge>
                        </td>
                        <td className="small muted">
                          {item.status === "stale"
                            ? "The sample reports an older observation; new-entry freshness must be checked."
                            : "The sample reports an update failure; do not infer a valid quote."}
                        </td>
                        <td>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setCommitSearch(item.symbol);
                              setSelectedCommitId("");
                              setDetailSearch("");
                            }}
                          >
                            Find related commits
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel
            title="Data commit history"
            subtitle="Git-like lineage of manifest summaries; a commit does not copy the entire dataset."
          >
            <div className="toolbar" style={{ marginBottom: 16 }}>
              <input
                className="field grow"
                aria-label="Search data commits"
                placeholder="Search commit, parent, symbol, file, source…"
                value={commitSearch}
                onChange={event => {
                  setCommitSearch(event.target.value);
                  setSelectedCommitId("");
                  setDetailSearch("");
                }}
              />
              <Button
                variant="ghost"
                onClick={() => {
                  setCommitSearch("");
                  setSelectedCommitId("");
                  setDetailSearch("");
                }}
              >
                Clear search
              </Button>
            </div>
            {!commits.length ? (
              <EmptyState
                title={
                  data.commits.length
                    ? "No commits match this search"
                    : "No commit summaries available"
                }
                description={
                  data.commits.length
                    ? "Try a different symbol or clear the search."
                    : "No lineage history was returned by the mock adapter."
                }
                onRetry={
                  data.commits.length ? () => setCommitSearch("") : retry
                }
              />
            ) : (
              <>
                <label className="small">
                  Inspect commit
                  <select
                    className="field"
                    aria-label="Inspect data commit"
                    value={selected?.id ?? ""}
                    onChange={event => selectCommit(event.target.value)}
                    style={{ marginBottom: 16 }}
                  >
                    {commits.map(commit => (
                      <option key={commit.id} value={commit.id}>
                        {commit.id} · {commit.message}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Commit</th>
                        <th>Recorded at</th>
                        <th>Message</th>
                        <th>Changed symbols / files</th>
                        <th>Added bars</th>
                        <th>Corrections</th>
                      </tr>
                    </thead>
                    <tbody>
                      {commits.map(commit => (
                        <tr
                          key={commit.id}
                          style={
                            selected?.id === commit.id
                              ? { background: "#f0f6f2" }
                              : undefined
                          }
                        >
                          <td>
                            <Button
                              variant="ghost"
                              onClick={() => selectCommit(commit.id)}
                            >
                              <span className="mono">{commit.id}</span>
                            </Button>
                            <div className="mono muted small">
                              ← {commit.parent || "Root"}
                            </div>
                          </td>
                          <td className="mono small">
                            {timestamp(commit.timestamp)}
                          </td>
                          <td style={{ whiteSpace: "normal", minWidth: 190 }}>
                            {commit.message}
                          </td>
                          <td className="mono">
                            {commit.symbols.length} / {commit.files.length}
                          </td>
                          <td className="mono">{count(commit.addedBars)}</td>
                          <td className="mono">{count(commit.corrections)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>
          {selected && (
            <Panel
              title={`Commit ${selected.id}`}
              subtitle={selected.message}
              action={<Badge tone="gray">SUMMARY ONLY</Badge>}
            >
              <div className="form-grid">
                <div>
                  <div className="muted small">Parent commit</div>
                  {selected.parent ? (
                    <Button
                      variant="ghost"
                      disabled={
                        !data.commits.some(
                          commit => commit.id === selected.parent
                        )
                      }
                      onClick={() => {
                        setCommitSearch("");
                        selectCommit(selected.parent);
                      }}
                    >
                      <span className="mono">{selected.parent}</span>
                    </Button>
                  ) : (
                    <p className="mono">Root commit</p>
                  )}
                  {selected.parent &&
                    !data.commits.some(
                      commit => commit.id === selected.parent
                    ) && (
                      <p className="muted small">
                        Parent summary is not in this sample.
                      </p>
                    )}
                </div>
                <div>
                  <div className="muted small">Source</div>
                  <p className="small">{selected.source}</p>
                </div>
                <div>
                  <div className="muted small">Correction patches</div>
                  <p className="mono">
                    {count(selected.corrections)} recorded corrections
                  </p>
                  <p className="muted small">
                    Patch payloads are not supplied by this DTO.
                  </p>
                </div>
                <div>
                  <div className="muted small">Added bars / timestamp</div>
                  <p className="mono small">
                    {count(selected.addedBars)} ·{" "}
                    {timestamp(selected.timestamp)}
                  </p>
                </div>
              </div>
              <input
                className="field"
                aria-label="Filter commit files and symbols"
                placeholder="Filter this commit’s files and symbols…"
                value={detailSearch}
                onChange={event => setDetailSearch(event.target.value)}
                style={{ width: "100%", marginBottom: 16 }}
              />
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: 20,
                }}
              >
                <div>
                  <h3 className="section-title">
                    Changed files · {selected.files.length}
                  </h3>
                  {files.length ? (
                    <ul style={{ paddingLeft: 20 }}>
                      {files.map(file => (
                        <li
                          key={file}
                          className="mono small"
                          style={{ padding: "5px 0", overflowWrap: "anywhere" }}
                        >
                          {file}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted small">No files in this view.</p>
                  )}
                </div>
                <div>
                  <h3 className="section-title">
                    Changed symbols · {selected.symbols.length}
                  </h3>
                  <div className="row" style={{ flexWrap: "wrap" }}>
                    {symbols.map(symbol => (
                      <Badge key={symbol} tone="gray">
                        {symbol}
                      </Badge>
                    ))}
                  </div>
                  {!symbols.length && (
                    <p className="muted small">No symbols in this view.</p>
                  )}
                </div>
              </div>
            </Panel>
          )}
          <Panel
            title="Canonical data architecture"
            subtitle="Future backend boundary · not deployed by this frontend"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 24,
              }}
            >
              <div>
                <Badge tone="green">01 · Canonical storage</Badge>
                <h3 className="section-title" style={{ marginTop: 12 }}>
                  Compressed Parquet
                </h3>
                <p className="muted small">
                  Canonical historical bars live in compressed Parquet files.
                  Changed partitions and correction patches carry data changes;
                  each commit does not make a full dataset copy.
                </p>
              </div>
              <div>
                <Badge tone="gray">02 · Analytics</Badge>
                <h3 className="section-title" style={{ marginTop: 12 }}>
                  DuckDB
                </h3>
                <p className="muted small">
                  Analytical queries operate over canonical Parquet. DuckDB is
                  the planned analytics layer, not a second canonical copy for
                  every revision.
                </p>
              </div>
              <div>
                <Badge tone="gray">03 · Metadata</Badge>
                <h3 className="section-title" style={{ marginTop: 12 }}>
                  PostgreSQL
                </h3>
                <p className="muted small">
                  Manifests, commit lineage and operational metadata belong in
                  PostgreSQL. Metadata identifies the data snapshot; it does not
                  duplicate full historical bars per commit.
                </p>
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
