import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { services } from "@/services";
import type { DisciplineReview } from "@/services/contracts";
import {
  Badge,
  Button,
  EmptyState,
  PageHeading,
  Panel,
  Stat,
} from "@/components/desk";

export const disciplinePrompts = [
  [
    "Overconfidence",
    "What evidence would change my view? Have I checked the position risk?",
  ],
  [
    "Fear of Regret",
    "Am I acting to avoid missing out, or following a documented setup?",
  ],
  [
    "Herd Follower / Herd Following",
    "Would I make this decision without the crowd’s opinion?",
  ],
  [
    "Disposition Effect",
    "Am I holding a loser or closing a winner for emotional comfort?",
  ],
  [
    "Loss Aversion",
    "Am I honoring the planned stop rather than trying to avoid a realized loss?",
  ],
  [
    "Benchmark Focus",
    "Is comparison with a benchmark pushing me away from my own process?",
  ],
  [
    "Mental Accounting",
    "Have I considered this trade within total account and portfolio risk?",
  ],
  [
    "Status Quo Bias",
    "Does keeping the current position still fit the available evidence?",
  ],
  [
    "Optimism Bias",
    "Have I considered a gap, failed breakout, and unfavorable execution?",
  ],
  [
    "Pattern Bias",
    "Is this pattern supported by evidence, rather than a familiar-looking chart?",
  ],
  [
    "Consolidated View",
    "Have I considered independent timeframes and conflicting evidence?",
  ],
  [
    "Risk Aversion",
    "Am I rejecting a valid setup because of discomfort rather than my risk rules?",
  ],
  [
    "Newness Bias",
    "Am I favoring something new over a repeatable, documented approach?",
  ],
  [
    "Controlling",
    "Am I trying to control the market instead of controlling my exposure?",
  ],
  [
    "Overtrading",
    "Does this action meet my plan, or am I trading to feel productive?",
  ],
  [
    "Instinctive Decisions",
    "Have I paused to record the evidence and check the proposed order?",
  ],
] as const;

type Props = { onNavigate?: (page: string) => void };
const blankReview = (bias: string): DisciplineReview => ({
  bias,
  reviewed: false,
  note: "",
  timestamp: null,
});
const isChanged = (a: DisciplineReview, b: DisciplineReview) =>
  a.reviewed !== b.reviewed || a.note !== b.note;

export default function DecisionDiscipline(_props: Props = {}) {
  const queryClient = useQueryClient();
  const query = useQuery<DisciplineReview[]>({
    queryKey: ["reviews"],
    queryFn: () => services.getReviews(),
  });
  const [drafts, setDrafts] = useState<Record<string, DisciplineReview>>({});
  const [message, setMessage] = useState("");
  const saved = (bias: string) =>
    query.data?.find(review => review.bias === bias) ?? blankReview(bias);
  const current = (bias: string) => drafts[bias] ?? saved(bias);
  const save = useMutation({
    mutationFn: async (reviews: DisciplineReview[]) => {
      const timestamp = new Date().toISOString();
      const results = await Promise.allSettled(
        reviews.map(review => services.saveReview({ ...review, timestamp }))
      );
      const failures = results.filter(result => result.status === "rejected");
      if (failures.length)
        throw new Error(
          `${failures.length} review save(s) failed. Successful records may already be saved; retry retained drafts.`
        );
      return reviews.map(review => review.bias);
    },
    onSuccess: biases => {
      setDrafts(previous =>
        Object.fromEntries(
          Object.entries(previous).filter(([bias]) => !biases.includes(bias))
        )
      );
      setMessage(
        biases.length === 1
          ? "Review saved in the demo adapter."
          : "All 16 reviews saved in the demo adapter."
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["reviews"] }),
  });
  const update = (bias: string, patch: Partial<DisciplineReview>) => {
    setMessage("");
    setDrafts(previous => ({
      ...previous,
      [bias]: { ...current(bias), ...patch },
    }));
  };
  const reviewed = disciplinePrompts.filter(
    ([bias]) => saved(bias).reviewed
  ).length;
  const unsaved = disciplinePrompts.filter(([bias]) =>
    isChanged(current(bias), saved(bias))
  ).length;

  return (
    <div className="page-grid">
      <PageHeading
        eyebrow="Consistency / Reflective review"
        title="Decision discipline"
        description="Review the evidence. Record the decision. These 16 source labels are prompts, not stock-selection criteria."
        action={<Badge tone="amber">DEMO DATA</Badge>}
      />
      <div className="info-banner">
        This checklist does not diagnose psychology, assign a quality score, or
        block chart browsing. A checked item means you reviewed the prompt—not
        that a bias is present or absent.
      </div>
      {query.isPending ? (
        <Panel>
          <div role="status" className="muted">
            Loading discipline reviews…
          </div>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <EmptyState
            title="Reviews unavailable"
            description={
              query.error instanceof Error
                ? query.error.message
                : "Could not load saved reviews."
            }
            onRetry={() => {
              void query.refetch();
            }}
          />
        </Panel>
      ) : !query.data?.length ? (
        <Panel>
          <EmptyState
            title="No review records available"
            description="The adapter returned no reviews. Retry or use the global demo reset to restore the seeded checklist."
            onRetry={() => {
              void query.refetch();
            }}
          />
        </Panel>
      ) : (
        <>
          <div className="stats-row">
            <Stat
              label="Reviewed & saved"
              value={`${reviewed} / 16`}
              detail="Reflective completion, not a trading score"
              tone={reviewed === 16 ? "green" : "gray"}
            />
            <Stat
              label="Still to review"
              value={16 - reviewed}
              detail="Ordinary browsing remains available"
            />
            <Stat
              label="Unsaved edits"
              value={unsaved}
              detail="Save each review or explicitly mark all reviewed"
              tone={unsaved ? "amber" : "gray"}
            />
          </div>
          <Panel
            title="Pre-trade / post-trade review"
            subtitle="Check a prompt, add an optional note, and save the review."
            action={
              <Button
                variant="secondary"
                disabled={save.isPending}
                onClick={() =>
                  save.mutate(
                    disciplinePrompts.map(([bias]) => ({
                      ...current(bias),
                      reviewed: true,
                    }))
                  )
                }
              >
                {save.isPending ? "Saving…" : "Mark all 16 reviewed"}
              </Button>
            }
          >
            <div className="row" style={{ marginBottom: 16 }}>
              <progress
                aria-label="Saved review completion"
                value={reviewed}
                max={16}
                style={{ width: "100%", accentColor: "#1f5745", height: 8 }}
              />
              <span className="mono small" style={{ whiteSpace: "nowrap" }}>
                {Math.round((reviewed / 16) * 100)}% reviewed
              </span>
            </div>
            <p className="muted small">
              “Mark all” is an explicit acknowledgment that you have read every
              prompt. It preserves your current notes and saves one timestamp
              for this review pass.
            </p>
            {save.isError && (
              <div role="alert" className="info-banner">
                Some edits could not be saved. Your drafts are retained; retry
                the relevant review.{" "}
                {save.error instanceof Error ? save.error.message : ""}
              </div>
            )}
            {message && (
              <div
                role="status"
                className="positive small"
                style={{ marginBottom: 12 }}
              >
                {message}
              </div>
            )}
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 48 }}>Review</th>
                    <th>Source label & reflection</th>
                    <th>Optional note</th>
                    <th>Last saved</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {disciplinePrompts.map(([bias, prompt], index) => {
                    const review = current(bias);
                    const persisted = saved(bias);
                    const dirty = isChanged(review, persisted);
                    return (
                      <tr key={bias}>
                        <td>
                          <input
                            aria-label={`Reviewed ${bias}`}
                            type="checkbox"
                            checked={review.reviewed}
                            disabled={save.isPending}
                            onChange={event =>
                              update(bias, { reviewed: event.target.checked })
                            }
                            style={{
                              accentColor: "#1f5745",
                              width: 17,
                              height: 17,
                            }}
                          />
                        </td>
                        <td style={{ minWidth: 270, maxWidth: 380 }}>
                          <strong>
                            {String(index + 1).padStart(2, "0")} · {bias}
                          </strong>
                          <p
                            className="muted small"
                            style={{ whiteSpace: "normal", margin: "6px 0" }}
                          >
                            {prompt}
                          </p>
                        </td>
                        <td>
                          <textarea
                            className="field"
                            aria-label={`Note for ${bias}`}
                            placeholder="Evidence, concern, or next action…"
                            rows={2}
                            value={review.note}
                            disabled={save.isPending}
                            onChange={event =>
                              update(bias, { note: event.target.value })
                            }
                            style={{
                              minWidth: 200,
                              width: "100%",
                              resize: "vertical",
                            }}
                          />
                        </td>
                        <td className="small" style={{ minWidth: 150 }}>
                          <Badge tone={persisted.reviewed ? "green" : "gray"}>
                            {persisted.reviewed ? "Reviewed" : "Not reviewed"}
                          </Badge>
                          <div className="muted mono" style={{ marginTop: 6 }}>
                            {persisted.timestamp
                              ? new Date(persisted.timestamp).toLocaleString()
                              : "Not saved yet"}
                          </div>
                          {dirty && (
                            <div
                              className="small"
                              style={{ color: "#9b6a13", marginTop: 4 }}
                            >
                              Unsaved change
                            </div>
                          )}
                        </td>
                        <td>
                          <Button
                            variant="secondary"
                            disabled={
                              save.isPending ||
                              (!dirty && !!persisted.timestamp)
                            }
                            onClick={() => save.mutate([review])}
                          >
                            Save review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
