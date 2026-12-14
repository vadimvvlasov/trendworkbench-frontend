import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Layers,
  ListFilter,
  CandlestickChart,
  Calculator,
  Brain,
  BriefcaseBusiness,
  ScanLine,
  FlaskConical,
  Database,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  ChevronDown,
  ShieldCheck,
  CircleHelp,
  ArrowUpRight,
  RotateCcw,
  Menu,
  Check,
  X,
  Info,
  Settings2,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { services } from "@/services";
import type { DemoCondition } from "@/services/contracts";
import { useUI } from "@/stores/ui";
import { Modal, Button, Badge, Loading } from "@/components/desk";
import { BRAND } from "@/brand";
import ErrorBoundary from "@/components/ErrorBoundary";
import Overview from "@/features/Overview";
import NotFound from "@/pages/NotFound";
const Sectors = lazy(() => import("@/features/Sectors"));
const Screening = lazy(() => import("@/features/Screening"));
const StockAnalysis = lazy(() => import("@/features/StockAnalysis"));
const OrderCalculator = lazy(() => import("@/features/OrderCalculator"));
const Portfolio = lazy(() => import("@/features/Portfolio"));
const Discipline = lazy(() => import("@/features/DecisionDiscipline"));
const Diagnostics = lazy(() => import("@/features/Diagnostics"));
const Research = lazy(() => import("@/features/ResearchLab"));
const DataStatus = lazy(() => import("@/features/DataStatus"));
const Methodology = lazy(() => import("@/features/Methodology"));
const groups = [
  {
    label: "CLARITY",
    number: "01",
    items: [
      { id: "overview", label: "Market overview", icon: LayoutDashboard },
    ],
  },
  {
    label: "CONTROL",
    number: "02",
    items: [
      { id: "sectors", label: "Sector analysis", icon: Layers },
      { id: "screening", label: "Screening funnel", icon: ListFilter },
      { id: "analysis", label: "Stock analysis", icon: CandlestickChart },
    ],
  },
  {
    label: "CONSISTENCY",
    number: "03",
    items: [
      { id: "orders", label: "Order & risk", icon: Calculator },
      { id: "discipline", label: "Decision discipline", icon: Brain },
      {
        id: "portfolio",
        label: "Portfolio & journal",
        icon: BriefcaseBusiness,
      },
      { id: "diagnostics", label: "Trade diagnostics", icon: ScanLine },
    ],
  },
  {
    label: "WORKSPACE",
    number: "",
    items: [
      { id: "research", label: "Research lab", icon: FlaskConical },
      { id: "data", label: "Data & system", icon: Database },
      { id: "methodology", label: "Methodology", icon: BookOpen },
    ],
  },
];
const allPages = groups.flatMap(g => g.items);
function TrendMark() {
  return (
    <svg viewBox="0 0 40 40" className="brand-mark" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#235642" />
      <path fill="white" d="M8 10h24v4H21v19h-4V14H8z" />
      <path fill="white" opacity=".72" d="M8 28l7-7 5 4 8-11 4 3-10 14-6-4-5 5z" />
    </svg>
  );
}
export default function App() {
  useEffect(() => {
    document.title = `${BRAND.name} — ${BRAND.tagline}`;
  }, []);
  const [location, setLocation] = useLocation();
  const page =
    location === "/" ? "overview" : location.replace(/^\//, "").split("/")[0];
  const active = allPages.find(p => p.id === page),
    group = groups.find(g => g.items.some(p => p.id === page));
  const { collapsed, toggleSidebar, setTicker } = useUI();
  const [mobile, setMobile] = useState(false),
    [menu, setMenu] = useState<string | null>(null),
    [help, setHelp] = useState(false),
    [reset, setReset] = useState(false),
    [search, setSearch] = useState(""),
    [condition, setCondition] = useState<DemoCondition>("fresh");
  const qc = useQueryClient();
  const market = useQuery({
    queryKey: ["market"],
    queryFn: () => services.getMarket(),
  });
  const candidates = useQuery({
    queryKey: ["candidates"],
    queryFn: () => services.getCandidates(),
  });
  const navigate = (id: string) => {
    setLocation(id === "overview" ? "/" : `/${id}`);
    setMobile(false);
    setMenu(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const setDemo = async (value: DemoCondition) => {
    await services.setDemoCondition(value);
    setCondition(value);
    setMenu(null);
    await qc.resetQueries();
    toast.info(
      value === "fresh"
        ? "Fresh demo snapshot restored"
        : `${value.charAt(0).toUpperCase() + value.slice(1)} demo state enabled`
    );
  };
  const resetDemo = async () => {
    await services.resetDemo();
    setCondition("fresh");
    await qc.invalidateQueries();
    setReset(false);
    toast.success("Deterministic demo data restored");
  };
  const renderPage = () => {
    switch (page) {
      case "overview":
        return <Overview onNavigate={navigate} />;
      case "sectors":
        return <Sectors onNavigate={navigate} />;
      case "screening":
        return <Screening onNavigate={navigate} />;
      case "analysis":
        return <StockAnalysis onNavigate={navigate} />;
      case "orders":
        return <OrderCalculator onNavigate={navigate} />;
      case "discipline":
        return <Discipline onNavigate={navigate} />;
      case "portfolio":
        return <Portfolio onNavigate={navigate} />;
      case "diagnostics":
        return <Diagnostics onNavigate={navigate} />;
      case "research":
        return <Research onNavigate={navigate} />;
      case "data":
        return <DataStatus onNavigate={navigate} />;
      case "methodology":
        return <Methodology onNavigate={navigate} />;
      default:
        return <NotFound />;
    }
  };
  return (
    <ErrorBoundary>
      <div
        className={`desk-app ${collapsed ? "rail-collapsed" : ""} ${mobile ? "mobile-nav-open" : ""}`}
      >
        {mobile && (
          <div className="mobile-scrim" onClick={() => setMobile(false)} />
        )}
        <aside className="sidebar">
          <button
            className="brand"
            onClick={() => navigate("overview")}
            aria-label={`${BRAND.name} home`}
          >
            <TrendMark />
            <div>
              <strong>TREND</strong>
              <span>WORKBENCH</span>
            </div>
          </button>
          <div className="workspace-label">
            <span className="workspace-dot" />
            <span>Personal workspace</span>
            <ChevronDown size={12} />
          </div>
          <nav>
            {groups.map(g => (
              <div className="nav-group" key={g.label}>
                <div className="nav-label">
                  <span>{g.label}</span>
                  <span>{g.number}</span>
                </div>
                {g.items.map(item => {
                  const Icon = item.icon;
                  return (
                    <button
                      className={`nav-item ${page === item.id ? "active" : ""}`}
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      title={collapsed ? item.label : undefined}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                      {page === item.id && <i />}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="desk-mantra">
              <span className="eyebrow">THE WORKBENCH APPROACH</span>
              <strong>
                Trade the process.
                <br />
                Not the noise.
              </strong>
              <span>Long Only · End of Day</span>
              <div className="mantra-line" />
            </div>
            <button className="sidebar-footer" onClick={() => setHelp(true)}>
              <ShieldCheck size={15} />
              <span>Private decision support</span>
              <CircleHelp size={14} />
            </button>
          </div>
        </aside>
        <div className="main-workspace">
          <header className="topbar">
            <div className="topbar-left">
              <button
                className="icon-button sidebar-toggle"
                aria-label="Collapse navigation"
                onClick={toggleSidebar}
              >
                {collapsed ? (
                  <PanelLeftOpen size={18} />
                ) : (
                  <PanelLeftClose size={18} />
                )}
              </button>
              <button
                className="icon-button mobile-toggle"
                aria-label="Open navigation"
                onClick={() => setMobile(!mobile)}
              >
                <Menu size={20} />
              </button>
              <div className="breadcrumb">
                <span>Workspace</span>
                <span>/</span>
                <strong>{active?.label || "Not found"}</strong>
              </div>
            </div>
            <div className="topbar-actions">
              <div className="top-search">
                <Search size={15} />
                <input
                  aria-label="Search the desk"
                  placeholder="Search ticker…"
                  value={search}
                  onFocus={() => setMenu("search")}
                  onChange={e => {
                    setSearch(e.target.value);
                    setMenu("search");
                  }}
                />
                <kbd>/</kbd>
                {menu === "search" && search && (
                  <div className="dropdown search-results">
                    {(candidates.isError ? [] : candidates.data || [])
                      .filter(c =>
                        (c.ticker + " " + c.name)
                          .toLowerCase()
                          .includes(search.toLowerCase())
                      )
                      .map(c => (
                        <button
                          key={c.ticker}
                          onClick={() => {
                            setTicker(c.ticker);
                            setSearch("");
                            navigate("analysis");
                          }}
                        >
                          <strong>{c.ticker}</strong>
                          <span>{c.name}</span>
                          <ArrowUpRight size={14} />
                        </button>
                      ))}
                    {!(candidates.isError ? [] : candidates.data || []).some(
                      c =>
                        (c.ticker + " " + c.name)
                          .toLowerCase()
                          .includes(search.toLowerCase())
                    ) && <p>No matching demo ticker</p>}
                  </div>
                )}
              </div>
              <div className="topbar-divider" />
              <div className="dropdown-anchor">
                <button
                  className="freshness-button"
                  onClick={() => setMenu(menu === "data" ? null : "data")}
                >
                  <span
                    className={`status-dot ${condition !== "fresh" ? "amber-dot" : ""}`}
                  />
                  <span>
                    {condition === "fresh"
                      ? "EOD snapshot"
                      : `${condition} snapshot`}
                  </span>
                  <ChevronDown size={12} />
                </button>
                {menu === "data" && (
                  <div className="dropdown data-menu">
                    <span className="eyebrow">DEMO SNAPSHOT CONTROLS</span>
                    <p>
                      Session: {market.data?.session || "2026-12-11"}
                      <br />
                      Freshness is relative to the demo session.
                    </p>
                    {(
                      [
                        "fresh",
                        "stale",
                        "empty",
                        "error",
                        "unavailable",
                      ] as const
                    ).map(v => (
                      <button key={v} onClick={() => setDemo(v)}>
                        {v.charAt(0).toUpperCase() + v.slice(1)} state
                        {condition === v && <Check size={14} />}
                      </button>
                    ))}
                    <div className="divider" />
                    <button
                      onClick={() => {
                        setMenu(null);
                        setReset(true);
                      }}
                    >
                      <RotateCcw size={14} />
                      Reset demo data
                    </button>
                  </div>
                )}
              </div>
              <div className="dropdown-anchor">
                <button
                  className="icon-button notification-button"
                  aria-label="Desk notifications"
                  onClick={() =>
                    setMenu(menu === "notifications" ? null : "notifications")
                  }
                >
                  <Bell size={18} />
                  <i />
                </button>
                {menu === "notifications" && (
                  <div className="dropdown notification-menu">
                    <strong>Desk activity</strong>
                    {!market.isError &&
                      market.data?.events.map((e, i) => (
                        <div key={i}>
                          <strong>{e.title}</strong>
                          <p>{e.detail}</p>
                          <small>{e.time}</small>
                        </div>
                      ))}
                    <button onClick={() => navigate("data")}>
                      Open system status
                      <ArrowUpRight size={14} />
                    </button>
                  </div>
                )}
              </div>
              <button
                className="avatar"
                onClick={() => setHelp(true)}
                aria-label="About this private demo workspace"
              >
                JD
              </button>
            </div>
          </header>
          <div className="demo-strip">
            <span>
              <span className="demo-tag">DEMO WORKSPACE</span>Synthetic market
              data. Real discipline.
            </span>
            <button onClick={() => navigate("methodology")}>
              Methodology & assumptions
              <ArrowUpRight size={12} />
            </button>
          </div>
          <main className="desk-content">
            <Suspense fallback={<Loading />}>{renderPage()}</Suspense>
            <footer className="content-footer">
              <span>
                {BRAND.name} <i /> {BRAND.tagline}
              </span>
              <span>Demo data only · No automated trading</span>
            </footer>
          </main>
        </div>
        {help && (
          <Modal
            title={`Your private ${BRAND.name} workspace`}
            description="A frontend decision-support prototype, built for patient long-only review."
            onClose={() => setHelp(false)}
          >
            <div className="about-workspace">
              <TrendMark />
              <h3>Clarity. Control. Consistency.</h3>
              <p>
                Start with the S&P 500 barometer, review sector leadership and
                candidate evidence, then define a proposed order and record
                decisions manually.
              </p>
              <div className="info-banner">
                <Info size={18} />
                <p>
                  Every quote, chart, account value and strategy return is
                  synthetic demo data. No real optimization, ingestion,
                  authentication, psychological diagnosis or broker execution is
                  implemented.
                </p>
              </div>
              <p className="small muted">
                Mock edits are stored only in this browser by the mock service
                adapter. This is not an access-controlled production
                application.
              </p>
              <Button
                onClick={() => {
                  setHelp(false);
                  navigate("methodology");
                }}
                variant="primary"
              >
                Inspect methodology registry
                <ArrowRightIcon />
              </Button>
            </div>
          </Modal>
        )}
        {reset && (
          <Modal
            title="Reset demo data?"
            description="This only affects locally persisted mock edits."
            onClose={() => setReset(false)}
          >
            <p className="muted">
              Restore the seeded market snapshot, watchlist, proposals, position
              lots, journal and discipline reviews. No real account or market
              data is affected.
            </p>
            <div className="modal-actions">
              <Button onClick={() => setReset(false)}>
                Keep my mock edits
              </Button>
              <Button variant="primary" onClick={resetDemo}>
                <RotateCcw size={14} />
                Reset demo data
              </Button>
            </div>
          </Modal>
        )}
        <Toaster position="bottom-right" richColors />
      </div>
    </ErrorBoundary>
  );
}
function ArrowRightIcon() {
  return <ArrowUpRight size={15} />;
}
