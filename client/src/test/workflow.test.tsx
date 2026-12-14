// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  render,
  screen,
  within,
  waitFor,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "@/App";
import { services } from "@/services";
import { useUI } from "@/stores/ui";
import type { ChartData } from "@/services/contracts";
import { BRAND } from "@/brand";

// jsdom has no canvas layout. Replace only the external canvas renderer; chart
// contexts and OHLCV requests still flow through the real AppServices adapter.
vi.mock("@/components/PriceChart", () => ({
  default: ({ data }: { data: ChartData }) => (
    <div
      data-testid="demo-chart"
      aria-label={`${data.ticker} ${data.context} seeded demo candlestick chart`}
    >
      {data.context} · {data.bars.length} synthetic bars
    </div>
  ),
}));
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);
window.scrollTo = vi.fn();
let client: QueryClient;
beforeEach(async () => {
  await services.resetDemo();
  useUI.setState({
    ticker: "NVDA",
    sector: "All sectors",
    collapsed: false,
    chartContext: "Daily Analysis",
  });
  window.history.replaceState({}, "", "/");
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 30000 },
      mutations: { retry: false },
    },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  );
const nav = (name: string) =>
  within(screen.getByRole("navigation")).getByRole("button", { name });

it("uses the TrendWorkbench brand in the shell and document title", async () => {
  mount();
  expect(
    screen.getByRole("button", { name: `${BRAND.name} home` })
  ).toBeVisible();
  expect(screen.getByText("TREND", { selector: "strong" })).toBeVisible();
  expect(document.title).toBe(`${BRAND.name} — ${BRAND.tagline}`);
});

it("rendered end-to-end smoke: overview → matrix → sector leader → screening → four charts → risk → discipline → mock fill → portfolio → diagnostics", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  await user.click(
    screen.getByRole("button", { name: /Slope-direction matrix/ })
  );
  const matrix = screen.getByRole("dialog", {
    name: "Market direction & entry permission",
  });
  expect(within(matrix).getByText("can_open_long")).toBeVisible();
  expect(within(matrix).getByText("Daily")).toBeVisible();
  await user.click(
    within(matrix).getByRole("button", { name: "Close dialog" })
  );
  await user.click(nav("Sector analysis"));
  await screen.findByRole("heading", {
    name: "Sector analysis & relative strength",
    level: 1,
  });
  await waitFor(() => expect(screen.getAllByRole("table").length).toBe(2));
  const leaderRow = within(screen.getAllByRole("table")[0]).getAllByRole(
    "row"
  )[1];
  expect(within(leaderRow).getByText("Technology")).toBeVisible();
  await user.click(leaderRow);
  expect(screen.getByRole("combobox", { name: "Selected sector" })).toHaveValue(
    "Technology"
  );
  await user.click(screen.getByRole("button", { name: /Open candidate list/ }));
  await screen.findByRole("heading", { name: "Screening funnel", level: 1 });
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Candidate sector" }),
    "All sectors"
  );
  await user.click(screen.getByText("GOOGL").closest("tr")!);
  const candidate = screen.getByRole("dialog", { name: "GOOGL · Alphabet" });
  expect(within(candidate).getAllByText("unknown").length).toBeGreaterThan(0);
  await user.click(
    within(candidate).getByRole("button", { name: /Open four-chart analysis/ })
  );
  await screen.findByRole("heading", { name: "Stock analysis", level: 1 });
  for (const context of [
    "Monthly Analysis",
    "Weekly Analysis",
    "Daily Analysis",
    "Daily Execution",
  ]) {
    await user.click(screen.getByRole("button", { name: new RegExp(context) }));
    await waitFor(() =>
      expect(screen.getByTestId("demo-chart")).toHaveAttribute(
        "aria-label",
        `GOOGL ${context} seeded demo candlestick chart`
      )
    );
  }
  await user.click(screen.getByRole("button", { name: /Calculate order/ }));
  await screen.findByRole("heading", {
    name: "Order & risk calculator",
    level: 1,
  });
  await waitFor(() =>
    expect(
      screen.getByRole("spinbutton", { name: "Account equity" })
    ).toHaveValue(250000)
  );
  const save = await screen.findByRole("button", {
    name: /Save mock proposal/,
  });
  await waitFor(() => expect(save).toBeEnabled());
  await user.click(save);
  await waitFor(async () =>
    expect(await services.getProposals()).toHaveLength(1)
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /Save mock proposal/ })
    ).toBeDisabled()
  );
  await user.click(
    screen.getByRole("button", { name: /Review decision discipline/ })
  );
  await screen.findByRole("heading", { name: "Decision discipline", level: 1 });
  expect(await screen.findAllByRole("checkbox")).toHaveLength(16);
  await user.click(
    screen.getByRole("button", { name: "Mark all 16 reviewed" })
  );
  await waitFor(async () =>
    expect((await services.getReviews()).every(r => r.reviewed)).toBe(true)
  );
  await user.click(nav("Portfolio & journal"));
  await screen.findByRole("heading", {
    name: "Portfolio & trade journal",
    level: 1,
  });
  await user.click(screen.getByRole("button", { name: /Order proposals/ }));
  await user.click(
    await screen.findByRole("button", { name: "Record mock fill" })
  );
  const fill = screen.getByRole("dialog", { name: "Record mock fill" });
  await user.type(
    within(fill).getByRole("textbox", { name: "Manual notes" }),
    "Confirmed sample execution after breakout bar"
  );
  await user.click(
    within(fill).getByRole("button", { name: "Save manual record" })
  );
  await waitFor(async () =>
    expect(
      (await services.getPortfolio()).lots.some(l => l.ticker === "GOOGL")
    ).toBe(true)
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  );
  await user.click(screen.getByRole("button", { name: /^Positions/ }));
  await screen.findByText("GOOGL");
  expect((await services.getProposals())[0].status).toBe("FILLED");
  await user.click(nav("Trade diagnostics"));
  await screen.findByRole("heading", { name: "Trade diagnostics", level: 1 });
  await user.selectOptions(
    await screen.findByRole("combobox", { name: "Market regime" }),
    "TRANSITION"
  );
  expect(screen.getByText("1 in current slice")).toBeVisible();
  expect(screen.getByText(/Post-exit favorable movement/i)).toBeVisible();
}, 20000);

it("stale and empty demo states recover without liquidating positions", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  await user.click(screen.getByRole("button", { name: /EOD snapshot/ }));
  await user.click(screen.getByRole("button", { name: "Stale state" }));
  expect(
    (await screen.findAllByText("New entries blocked")).length
  ).toBeGreaterThan(0);
  expect((await services.getPortfolio()).lots).toHaveLength(6);
  await user.click(screen.getByRole("button", { name: /stale snapshot/ }));
  await user.click(screen.getByRole("button", { name: "Empty state" }));
  await screen.findByRole("heading", {
    name: "No market observations in this demo state",
  });
  await user.click(screen.getByRole("button", { name: /empty snapshot/ }));
  await user.click(screen.getByRole("button", { name: "Fresh state" }));
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  expect((await services.getPortfolio()).lots).toHaveLength(6);
});

it("unknown registry formulas stay unknown and do not become passed chart evidence", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  await user.click(nav("Stock analysis"));
  await screen.findByRole("heading", { name: "Stock analysis", level: 1 });
  await user.click(screen.getByRole("button", { name: "Indicators" }));
  await screen.findByText("dTF50");
  expect(screen.getAllByText("unknown definition").length).toBeGreaterThan(0);
  await user.click(screen.getByRole("button", { name: /Monthly Analysis/ }));
  await screen.findByText("H.O.T");
  expect(screen.getByText("pyHL")).toBeVisible();
});

it("unavailable state clears cached verified-looking Long permission and recovers safely", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  expect(screen.getByText("New entries allowed")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /EOD snapshot/ }));
  await user.click(screen.getByRole("button", { name: "Unavailable state" }));
  await screen.findByRole("heading", { name: "Demo snapshot unavailable" });
  expect(screen.queryByText("New entries allowed")).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: /unavailable snapshot/ })
  );
  await user.click(screen.getByRole("button", { name: "Fresh state" }));
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  expect(screen.getByText("New entries allowed")).toBeVisible();
});

it("manual exits retain realized results while unobserved path/forward metrics display Unknown", async () => {
  await services.recordExit(
    "lot-seed-1",
    10,
    190,
    1,
    "Manual test exit; no observed forward path"
  );
  const row = (await services.getDiagnostics()).rows[0];
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "Market overview", level: 1 });
  await user.click(nav("Trade diagnostics"));
  await screen.findByRole("heading", { name: "Trade diagnostics", level: 1 });
  const inspect = await screen.findByRole("button", {
    name: `Inspect ${row.ticker} trade ${row.id}`,
  });
  const tradeRow = inspect.closest("tr")!;
  expect(within(tradeRow).getAllByText("Unknown")).toHaveLength(7);
  expect(within(tradeRow).getByText(`${row.r.toFixed(2)}R`)).toBeVisible();
});
