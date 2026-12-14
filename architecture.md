# Phoenix Trading Desk architecture

## Product and boundary
A desktop-first private end-of-day decision-support prototype for 1–3 users. React 19, TypeScript, Vite, Tailwind, TanStack Query, Zustand and Lightweight Charts. No authentication, real ingestion, live quotes, broker connectivity, server, database or paid integration. All sample results are deterministic synthetic data.

Every backend-like operation flows through `client/src/services/contracts.ts` → `services/index.ts` → `MockAppServices`. Browser storage, if used, belongs exclusively to the mock adapter. TanStack Query owns async data; Zustand owns UI state. Calculations are pure typed domain functions. `services/http` documents the future boundary and makes no network calls.

## Design alternatives
- Swiss editorial financial workstation, pale sage and forest green, probability 0.07. Selected.
- Warm paper research ledger with rust accents, probability 0.04.
- Graphite institutional terminal with ice-blue signals, probability 0.06.

## Selected design
Design movement: Swiss information design meets an institutional portfolio workstation. Principles: calm density, disciplined alignment, explicit evidence, progressive disclosure. Off-white canvas and white panels separate working areas; deep forest green anchors navigation and permission signals without turning the application into a casino. Amber indicates unresolved decisions, never a recommendation.

Layout: fixed collapsible 232px left rail, compact breadcrumb toolbar, horizontal workflow ribbon and an asymmetric content layout with a broad chart and narrow evidence column. Tables remain dense but readable. Signature elements: geometric rising phoenix mark, small uppercase section eyebrows, thin monochrome chart grid and precise numerical alignment.

Interactions: clear selected states, inline filters, slide-over evidence and modal manual records. 150–200ms transitions; chart loads use quiet skeletons, no bouncing or decorative animation. Typography: locally hosted Manrope for interface and headings; IBM Plex Mono for quotes and compact numeric details. Brand essence: a focused desk for patient, evidence-led long-only decisions. Personality: measured, exact, quietly confident. Voice: “Clarity before capital.” and “Review the evidence. Record the decision.”

Logo: ascending three-wing phoenix motif paired with a letter-spaced PHOENIX wordmark. Signature color: forest green #1f5745.

## Serving and delivery
Static frontend from `dist/public`, platform-managed dev command `pnpm dev:static`, port 3000. Full supplied requirements preserved in `requirements.md`. Tests cover pure calculations, deterministic mock mutations, review states and a rendered workflow smoke test. Build uses `pnpm build:static`. Saved checkpoint and publication are distinct; do not publish without user request.
