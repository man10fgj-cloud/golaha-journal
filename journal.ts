// ─────────────────────────────────────────────────────────────────────────────
// Shared domain constants + pure metric functions.
// Imported by BOTH the server (routers/tests) and the client, so every number
// on screen is computed by the same code that the tests exercise.
// ─────────────────────────────────────────────────────────────────────────────

export const TRADE_RESULTS = ["win", "loss", "breakeven", "open"] as const;
export type TradeResult = (typeof TRADE_RESULTS)[number];

export const CLOSED_RESULTS: TradeResult[] = ["win", "loss", "breakeven"];

export const DIRECTIONS = ["buy", "sell"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export const SESSIONS = ["london", "newyork", "tokyo", "sydney", "other"] as const;
export type Session = (typeof SESSIONS)[number];
export type SessionKey = Session;

export const SESSION_LABELS: Record<string, string> = {
  london: "London",
  newyork: "New York",
  tokyo: "Tokyo",
  sydney: "Sydney",
  other: "Other",
};

export const PAIRS = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "USDCHF",
  "GBPJPY",
  "EURJPY",
  "BTCUSD",
  "US30",
  "NAS100",
  "SPX500",
] as const;

export const RR_OPTIONS = ["1:1", "1:2", "1:3", "1:4", "1:5"] as const;

export const RESULT_LABELS: Record<string, string> = {
  win: "Win",
  loss: "Loss",
  breakeven: "Breakeven",
  open: "Open",
};

export function rrToValue(rr: string): number {
  const m = /^1\s*:\s*(\d+(?:\.\d+)?)$/.exec(rr.trim());
  return m ? Number(m[1]) : 1;
}

// ── Types the metric functions accept (structurally compatible with DB rows) ──

export interface TradeLike {
  tradeDate: string; // YYYY-MM-DD
  result: string;
  pnl: number;
  rrRatio: number | null;
  pair?: string;
  session?: string;
}

export interface BacktestLike {
  pair: string;
  result: string;
  rrRatio: string;
  rrValue?: number;
}

export interface DailyStats {
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  netPnl: number;
  avgRR: number | null;
  tradingDays: number;
  avgDaily: number;
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
}

export function isClosed(result: string): boolean {
  return result === "win" || result === "loss" || result === "breakeven";
}

/**
 * Daily trading statistics.
 *
 * Rules (documented in the UI):
 *  - only CLOSED trades count (win / loss / breakeven); open trades are excluded
 *  - win rate = wins ÷ closed trades × 100  (breakeven counts as a closed trade
 *    but never as a win)
 *  - average daily performance = net P&L ÷ number of distinct days that had at
 *    least one closed trade
 *  - zero trades never divides by zero — every ratio falls back to 0 / null
 */
export function computeDailyStats(trades: TradeLike[]): DailyStats {
  const closed = trades.filter((t) => isClosed(t.result));
  const wins = closed.filter((t) => t.result === "win").length;
  const losses = closed.filter((t) => t.result === "loss").length;
  const breakeven = closed.filter((t) => t.result === "breakeven").length;
  const openTrades = trades.filter((t) => t.result === "open").length;

  const netPnl = round2(closed.reduce((s, t) => s + (Number(t.pnl) || 0), 0));
  const grossProfit = round2(
    closed.filter((t) => Number(t.pnl) > 0).reduce((s, t) => s + Number(t.pnl), 0),
  );
  const grossLoss = round2(
    Math.abs(closed.filter((t) => Number(t.pnl) < 0).reduce((s, t) => s + Number(t.pnl), 0)),
  );

  const rrValues = closed.map((t) => t.rrRatio).filter((v): v is number => v != null && !Number.isNaN(v));
  const avgRR = rrValues.length ? round2(rrValues.reduce((s, v) => s + v, 0) / rrValues.length) : null;

  const byDay = new Map<string, number>();
  for (const t of closed) {
    byDay.set(t.tradeDate, round2((byDay.get(t.tradeDate) ?? 0) + (Number(t.pnl) || 0)));
  }
  const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const best = days.reduce<{ date: string; pnl: number } | null>(
    (acc, [date, pnl]) => (acc === null || pnl > acc.pnl ? { date, pnl } : acc),
    null,
  );
  const worst = days.reduce<{ date: string; pnl: number } | null>(
    (acc, [date, pnl]) => (acc === null || pnl < acc.pnl ? { date, pnl } : acc),
    null,
  );

  return {
    totalTrades: trades.length,
    closedTrades: closed.length,
    openTrades,
    wins,
    losses,
    breakeven,
    winRate: closed.length ? round2((wins / closed.length) * 100) : 0,
    netPnl,
    avgRR,
    tradingDays: days.length,
    avgDaily: days.length ? round2(netPnl / days.length) : 0,
    bestDay: best,
    worstDay: worst,
    grossProfit,
    grossLoss,
    profitFactor: grossLoss > 0 ? round2(grossProfit / grossLoss) : null,
  };
}

export interface BacktestStats {
  total: number;
  wins: number;
  losses: number;
  winRate: number;
  avgRR: number | null;
  byPair: { pair: string; total: number; wins: number; losses: number; winRate: number }[];
  byRR: { rr: string; total: number; wins: number; losses: number }[];
}

/**
 * Backtesting statistics — computed ONLY from the four stored categories.
 * No profit/loss amounts are invented: the journal does not store them.
 */
export function computeBacktestStats(records: BacktestLike[]): BacktestStats {
  const total = records.length;
  const wins = records.filter((r) => r.result === "win").length;
  const losses = records.filter((r) => r.result === "loss").length;

  const pairMap = new Map<string, { total: number; wins: number; losses: number }>();
  for (const r of records) {
    const cur = pairMap.get(r.pair) ?? { total: 0, wins: 0, losses: 0 };
    cur.total += 1;
    if (r.result === "win") cur.wins += 1;
    if (r.result === "loss") cur.losses += 1;
    pairMap.set(r.pair, cur);
  }
  const byPair = [...pairMap.entries()]
    .map(([pair, v]) => ({
      pair,
      ...v,
      winRate: v.total ? round2((v.wins / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const rrMap = new Map<string, { total: number; wins: number; losses: number }>();
  for (const r of records) {
    const cur = rrMap.get(r.rrRatio) ?? { total: 0, wins: 0, losses: 0 };
    cur.total += 1;
    if (r.result === "win") cur.wins += 1;
    if (r.result === "loss") cur.losses += 1;
    rrMap.set(r.rrRatio, cur);
  }
  const byRR = [...rrMap.entries()]
    .map(([rr, v]) => ({ rr, ...v }))
    .sort((a, b) => rrToValue(a.rr) - rrToValue(b.rr));

  const rrVals = records.map((r) => (r.rrValue != null ? r.rrValue : rrToValue(r.rrRatio)));
  const avgRR = rrVals.length ? round2(rrVals.reduce((s, v) => s + v, 0) / rrVals.length) : null;

  return {
    total,
    wins,
    losses,
    winRate: total ? round2((wins / total) * 100) : 0,
    avgRR,
    byPair,
    byRR,
  };
}

/** Per-day aggregation used by the calendar and the daily charts. */
export interface DayAggregate {
  date: string;
  pnl: number;
  trades: number;
  closed: number;
  wins: number;
  losses: number;
  winRate: number;
}

export function aggregateByDay(trades: TradeLike[]): Map<string, DayAggregate> {
  const map = new Map<string, DayAggregate>();
  for (const t of trades) {
    const cur =
      map.get(t.tradeDate) ??
      { date: t.tradeDate, pnl: 0, trades: 0, closed: 0, wins: 0, losses: 0, winRate: 0 };
    cur.trades += 1;
    if (isClosed(t.result)) {
      cur.closed += 1;
      cur.pnl = round2(cur.pnl + (Number(t.pnl) || 0));
      if (t.result === "win") cur.wins += 1;
      if (t.result === "loss") cur.losses += 1;
    }
    map.set(t.tradeDate, cur);
  }
  for (const v of map.values()) {
    v.winRate = v.closed ? round2((v.wins / v.closed) * 100) : 0;
  }
  return map;
}

export const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "KES", "NGN", "ZAR", "AED"] as const;

export interface PairAggregate {
  pair: string;
  total: number;
  closed: number;
  wins: number;
  losses: number;
  pnl: number;
  winRate: number;
}

/** Closed-trade performance per instrument. */
export function aggregateByPair(trades: TradeLike[]): PairAggregate[] {
  const map = new Map<string, PairAggregate>();
  for (const t of trades) {
    const pair = t.pair ?? "—";
    const cur =
      map.get(pair) ?? { pair, total: 0, closed: 0, wins: 0, losses: 0, pnl: 0, winRate: 0 };
    cur.total += 1;
    if (isClosed(t.result)) {
      cur.closed += 1;
      cur.pnl = round2(cur.pnl + (Number(t.pnl) || 0));
      if (t.result === "win") cur.wins += 1;
      if (t.result === "loss") cur.losses += 1;
    }
    map.set(pair, cur);
  }
  const out = [...map.values()];
  for (const v of out) v.winRate = v.closed ? round2((v.wins / v.closed) * 100) : 0;
  return out.sort((a, b) => b.closed - a.closed || a.pair.localeCompare(b.pair));
}

export interface SessionAggregate {
  session: string;
  label: string;
  total: number;
  trades: number;
  closed: number;
  wins: number;
  losses: number;
  pnl: number;
  winRate: number;
}

/** Closed-trade performance per trading session. */
export function aggregateBySession(trades: TradeLike[]): SessionAggregate[] {
  const map = new Map<string, SessionAggregate>();
  for (const t of trades) {
    const session = t.session ?? "other";
    const cur =
      map.get(session) ??
      { session, label: SESSION_LABELS[session] ?? session, total: 0, trades: 0, closed: 0, wins: 0, losses: 0, pnl: 0, winRate: 0 };
    cur.total += 1;
    cur.trades += 1;
    if (isClosed(t.result)) {
      cur.closed += 1;
      cur.pnl = round2(cur.pnl + (Number(t.pnl) || 0));
      if (t.result === "win") cur.wins += 1;
      if (t.result === "loss") cur.losses += 1;
    }
    map.set(session, cur);
  }
  const out = [...map.values()];
  for (const v of out) v.winRate = v.closed ? round2((v.wins / v.closed) * 100) : 0;
  return out.sort((a, b) => b.closed - a.closed);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(n: number, currency = "USD"): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const body = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}${currencySymbol(currency)}${body}`;
}

export function currencySymbol(currency: string): string {
  switch (currency) {
    case "EUR":
      return "€";
    case "GBP":
      return "£";
    case "JPY":
      return "¥";
    case "KES":
      return "KSh ";
    case "NGN":
      return "₦";
    case "ZAR":
      return "R";
    case "AED":
      return "AED ";
    default:
      return "$";
  }
}

export function formatPct(n: number): string {
  return `${n.toFixed(1)}%`;
}

/** YYYY-MM-DD in local time (never UTC-shifted). */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Monday of the week containing `s`. */
export function mondayOf(s: string): string {
  const d = parseISODate(s);
  const dow = d.getDay(); // 0 = Sunday
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return toISODate(d);
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function prettyDate(s: string): string {
  return parseISODate(s).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function shortDate(s: string): string {
  return parseISODate(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
