export type Slope = "RISING" | "FALLING" | "FLAT" | "UNKNOWN";
export type PricePosition = "ABOVE" | "BELOW" | "NEAR" | "UNKNOWN";
export type Regime =
  | "BULLISH"
  | "BEARISH"
  | "TRANSITION"
  | "SIDEWAYS"
  | "UNKNOWN";
export interface Observation {
  timeframe: "Daily" | "Weekly";
  close: number;
  sma200: number;
  slope: Slope;
  position: PricePosition;
  slopeChange: number;
}
export interface Permissions {
  can_scan: boolean;
  can_open_long: boolean;
  can_add_position: boolean;
  can_place_new_entry_order: boolean;
  reasons: string[];
}
export interface Market {
  symbol: string;
  name: string;
  session: string;
  close: number;
  change: number;
  changePercent: number;
  observations: Observation[];
  regime: Regime;
  fresh: boolean;
  valid: boolean;
  permissions: Permissions;
  settings: { slopeLookback: number; flatTolerance: number };
  events: { time: string; title: string; detail: string; kind: string }[];
}
export type WindowMonths = 1 | 3 | 6 | 12;
export interface Sector {
  name: string;
  benchmark: string;
  returns: Record<WindowMonths, number>;
  spyReturns: Record<WindowMonths, number>;
  rankHistory: number[];
  color: string;
}
export type CandidateState =
  | "CANDIDATE"
  | "WATCHLIST"
  | "SETUP_READY"
  | "BREAKOUT_CONFIRMED"
  | "ENTRY_ORDER_PENDING"
  | "POSITION_OPEN"
  | "POSITION_CLOSED"
  | "REJECTED"
  | "BLOCKED_EVENT_RISK"
  | "STALE_DATA"
  | "NOT_ALIGNED"
  | "EXPIRED"
  | "MISSED";
export interface Evidence {
  label: string;
  status: "PASS" | "FAIL" | "UNKNOWN";
  reason: string;
  filter: 1 | 2 | 3;
}
export interface Candidate {
  ticker: string;
  name: string;
  sector: string;
  benchmark: string | null;
  industry: string;
  price: number;
  change: number;
  volume: number;
  dollarVolume: number;
  dailyPosition: PricePosition;
  weeklyPosition: PricePosition;
  dailySlope: Slope;
  weeklySlope: Slope;
  alignment: "ALIGNED" | "NOT_ALIGNED" | "UNKNOWN";
  stockReturn: number;
  spyReturn: number;
  sectorReturn: number | null;
  phase: 1 | 2 | 3 | 4;
  state: CandidateState;
  eventRisk: "CLEAR" | "EARNINGS" | "M&A" | "UNKNOWN";
  earningsDays: number | null;
  atr: number;
  breakoutHigh: number;
  donchianLow: number;
  evidence: Evidence[];
  history: { date: string; state: CandidateState; reason: string }[];
}
export interface Bar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
export type ChartContext =
  | "Monthly Analysis"
  | "Weekly Analysis"
  | "Daily Analysis"
  | "Daily Execution";
export interface ChartData {
  ticker: string;
  context: ChartContext;
  bars: Bar[];
  previousYearHigh: number;
  previousYearLow: number;
  source: string;
}
export interface Indicator {
  label: string;
  timeframe: "Monthly" | "Weekly" | "Daily";
  status: "IMPLEMENTED" | "UNKNOWN_DEFINITION" | "NOT_IMPLEMENTED";
  formula: string;
  source: string;
}
export type StopMethod = "ATR × 3" | "ATR × 4" | "Donchian 20 Low";
export interface OrderInputs {
  ticker: string;
  equity: number;
  buffer: number;
  stopMethod: StopMethod;
  riskPercent: number;
  entrySlippagePerShare: number;
  exitSlippagePerShare: number;
  entryFee: number;
  exitFee: number;
  cash: number;
}
export interface Proposal {
  id: string;
  ticker: string;
  inputs: OrderInputs;
  entry: number;
  stop: number;
  stopDistance: number;
  riskBudget: number;
  shares: number;
  positionValue: number;
  estimatedCosts: number;
  actualRisk: number;
  bindingConstraint: string;
  expiry: string;
  status: "PROPOSED" | "FILLED" | "CANCELLED" | "EXPIRED";
  createdAt: string;
  checks: {
    name: string;
    status: "PASS" | "BLOCKED" | "INFO";
    detail: string;
  }[];
}
export interface PositionLot {
  id: string;
  ticker: string;
  kind: "INITIAL" | "ADDITION";
  shares: number;
  entry: number;
  marketPrice: number;
  stop: number;
  initialRisk: number;
  stopMethod: StopMethod | "Manual price level";
  entryDate: string;
  fees: number;
  note: string;
  sector: string;
  correlatedGroup: string;
}
export interface Trade {
  id: string;
  ticker: string;
  lotKind: "INITIAL" | "ADDITION";
  shares: number;
  entry: number;
  exit: number;
  fees: number;
  initialRisk: number;
  pnl: number;
  r: number;
  date: string;
  sector: string;
  regime: Regime;
  stopMethod: string;
  reason: string;
  mae: number;
  mfe: number;
  postExit: Record<5 | 10 | 20, number>;
  note: string;
}
export interface JournalEvent {
  id: string;
  date: string;
  ticker: string;
  action: string;
  detail: string;
}
export interface Portfolio {
  equity: number;
  cash: number;
  lots: PositionLot[];
  trades: Trade[];
  journal: JournalEvent[];
  reviewDue: string;
  cycleStarted: string;
}
export interface DisciplineReview {
  bias: string;
  reviewed: boolean;
  note: string;
  timestamp: string | null;
}
export interface DiagnosticRow {
  id: string;
  ticker: string;
  sector: string;
  regime: Regime;
  pnl: number;
  r: number;
  mae: number;
  mfe: number;
  maeR: number;
  mfeR: number;
  efficiency: number;
  giveback: number;
  postExit: Record<5 | 10 | 20, number>;
  category: string;
  stopMethod: string;
  date: string;
  lotKind: string;
  rsBucket: string;
  setup: string;
  version: string;
}
export interface Hypothesis {
  id: string;
  observation: string;
  trades: number;
  rule: string;
  tradeoff: string;
  result: string;
  decision: string;
}
export interface Diagnostics {
  rows: DiagnosticRow[];
  hypotheses: Hypothesis[];
  period: string;
  universe: string;
  dataCommit: string;
  version: string;
}
export interface Backtest {
  id: string;
  name: string;
  kind: "BASELINE" | "EXPERIMENT";
  period: string;
  cagr: number;
  drawdown: number;
  sharpe: number;
  sortino: number;
  calmar: number;
  profitFactor: number;
  expectancy: number;
  winRate: number;
  avgR: number;
  medianR: number;
  exposure: number;
  turnover: number;
  trades: number;
  equity: {
    date: string;
    value: number;
    benchmark: number;
    drawdown: number;
  }[];
  annualReturns: { year: string; strategy: number; benchmark: number }[];
  monthlyReturns: number[];
  phases: { name: string; period: string }[];
  trials: {
    id: number;
    atr: number;
    window: number;
    cagr: number;
    drawdown: number;
  }[];
}
export interface MethodologyRule {
  id: string;
  rule: string;
  classification: "SOURCE_CONFIRMED" | "ENGINEERING_PROVISIONAL" | "UNRESOLVED";
  source: string;
  implementation: string;
  detail: string;
}
export interface DataCommit {
  id: string;
  parent: string;
  timestamp: string;
  symbols: string[];
  files: string[];
  addedBars: number;
  corrections: number;
  source: string;
  message: string;
}
export interface DataStatus {
  lastIngestion: string;
  lastSession: string;
  backfill: string;
  updated: number;
  failed: string[];
  stale: string[];
  newRows: number;
  unchangedRows: number;
  correctedRows: number;
  warnings: string[];
  commits: DataCommit[];
}
export type DemoCondition =
  | "fresh"
  | "stale"
  | "error"
  | "empty"
  | "unavailable";
export interface AppServices {
  getMarket(): Promise<Market>;
  getSectors(): Promise<Sector[]>;
  getCandidates(): Promise<Candidate[]>;
  getChart(ticker: string, context: ChartContext): Promise<ChartData>;
  getIndicators(): Promise<Indicator[]>;
  getPortfolio(): Promise<Portfolio>;
  getProposals(): Promise<Proposal[]>;
  calculateProposal(inputs: OrderInputs): Promise<Proposal>;
  saveProposal(inputs: OrderInputs): Promise<Proposal>;
  updateProposal(id: string, status: "CANCELLED" | "EXPIRED"): Promise<void>;
  transitionCandidate(
    ticker: string,
    state: CandidateState,
    reason: string
  ): Promise<void>;
  recordFill(
    proposalId: string,
    price: number,
    fees: number,
    note: string
  ): Promise<void>;
  recordExit(
    lotId: string,
    shares: number,
    price: number,
    fees: number,
    note: string
  ): Promise<void>;
  recordAddition(
    ticker: string,
    shares: number,
    price: number,
    stop: number,
    note: string
  ): Promise<void>;
  moveStop(lotId: string, stop: number): Promise<void>;
  addJournalNote(ticker: string, action: string, note: string): Promise<void>;
  getReviews(): Promise<DisciplineReview[]>;
  saveReview(review: DisciplineReview): Promise<void>;
  getDiagnostics(): Promise<Diagnostics>;
  getBacktests(): Promise<Backtest[]>;
  getMethodology(): Promise<MethodologyRule[]>;
  getDataStatus(): Promise<DataStatus>;
  setDemoCondition(condition: DemoCondition): Promise<void>;
  resetDemo(): Promise<void>;
}
