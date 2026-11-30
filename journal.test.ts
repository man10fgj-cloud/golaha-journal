import { describe, expect, it } from "vitest";
import {
  aggregateByDay,
  aggregateByPair,
  aggregateBySession,
  computeBacktestStats,
  computeDailyStats,
  rrToValue,
  type BacktestLike,
  type TradeLike,
} from "./journal";

/** Minimal trade factory — only the fields the metrics read. */
function trade(over: Partial<TradeLike>): TradeLike {
  return {
    tradeDate: "2026-11-02",
    pair: "XAUUSD",
    session: "london",
    result: "win",
    pnl: 100,
    ...over,
  } as TradeLike;
}

function backtest(over: Partial<BacktestLike>): BacktestLike {
  return { pair: "XAUUSD", result: "win", rrRatio: "1:2", ...over } as BacktestLike;
}

describe("daily win rate", () => {
  it("is wins ÷ closed trades × 100", () => {
    const s = computeDailyStats([
      trade({ result: "win", pnl: 200 }),
      trade({ result: "win", pnl: 100 }),
      trade({ result: "loss", pnl: -50 }),
      trade({ result: "loss", pnl: -50 }),
    ]);
    expect(s.closedTrades).toBe(4);
    expect(s.wins).toBe(2);
    expect(s.losses).toBe(2);
    expect(s.winRate).toBe(50);
    expect(s.netPnl).toBe(200);
  });

  it("excludes open trades from every ratio and from net P&L", () => {
    const s = computeDailyStats([
      trade({ result: "win", pnl: 100 }),
      trade({ result: "open", pnl: 0 }),
      trade({ result: "open", pnl: 0 }),
    ]);
    expect(s.totalTrades).toBe(3);
    expect(s.openTrades).toBe(2);
    expect(s.closedTrades).toBe(1);
    expect(s.winRate).toBe(100);
    expect(s.netPnl).toBe(100);
  });

  it("counts breakeven as closed but neither a win nor a loss", () => {
    const s = computeDailyStats([
      trade({ result: "win", pnl: 100 }),
      trade({ result: "breakeven", pnl: 0 }),
    ]);
    expect(s.closedTrades).toBe(2);
    expect(s.breakeven).toBe(1);
    expect(s.winRate).toBe(50);
  });

  it("returns 0 rather than NaN with no trades", () => {
    const s = computeDailyStats([]);
    expect(s.closedTrades).toBe(0);
    expect(s.winRate).toBe(0);
    expect(s.netPnl).toBe(0);
    expect(s.avgRR).toBeNull();
    expect(s.bestDay).toBeNull();
    expect(Number.isNaN(s.avgDaily)).toBe(false);
  });

  it("does not double-count a record", () => {
    const one = trade({ result: "win", pnl: 100 });
    const s = computeDailyStats([one]);
    expect(s.closedTrades).toBe(1);
    expect(s.netPnl).toBe(100);
  });

  it("averages R:R over closed trades that have one", () => {
    const s = computeDailyStats([
      trade({ rrRatio: 2 }),
      trade({ rrRatio: 4 }),
      trade({ rrRatio: null }),
    ]);
    expect(s.avgRR).toBe(3);
  });

  it("finds the best day and the average daily performance", () => {
    const s = computeDailyStats([
      trade({ tradeDate: "2026-11-02", pnl: 100 }),
      trade({ tradeDate: "2026-11-02", pnl: 50 }),
      trade({ tradeDate: "2026-11-03", pnl: -80 }),
    ]);
    expect(s.tradingDays).toBe(2);
    expect(s.bestDay?.date).toBe("2026-11-02");
    expect(s.bestDay?.pnl).toBe(150);
    expect(s.avgDaily).toBe(35); // (150 - 80) / 2
  });
});

describe("backtesting win rate", () => {
  it("is winning backtests ÷ total backtests × 100", () => {
    const s = computeBacktestStats([
      backtest({ result: "win" }),
      backtest({ result: "win" }),
      backtest({ result: "win" }),
      backtest({ result: "loss" }),
    ]);
    expect(s.total).toBe(4);
    expect(s.wins).toBe(3);
    expect(s.losses).toBe(1);
    expect(s.winRate).toBe(75);
  });

  it("returns 0 rather than NaN with no backtests", () => {
    const s = computeBacktestStats([]);
    expect(s.total).toBe(0);
    expect(s.winRate).toBe(0);
    expect(s.byPair).toEqual([]);
    expect(s.byRR).toEqual([]);
  });

  it("groups by pair and by risk-to-reward ratio", () => {
    const s = computeBacktestStats([
      backtest({ pair: "XAUUSD", result: "win", rrRatio: "1:2" }),
      backtest({ pair: "XAUUSD", result: "loss", rrRatio: "1:2" }),
      backtest({ pair: "EURUSD", result: "win", rrRatio: "1:3" }),
    ]);
    const xau = s.byPair.find((p) => p.pair === "XAUUSD");
    expect(xau?.total).toBe(2);
    expect(xau?.winRate).toBe(50);
    const rr2 = s.byRR.find((r) => r.rr === "1:2");
    expect(rr2?.total).toBe(2);
    expect(rr2?.wins).toBe(1);
  });

  it("never infers a profit or loss amount from the four stored fields", () => {
    const s = computeBacktestStats([backtest({ result: "win", rrRatio: "1:5" })]);
    // The stats object has no money field at all — that is the guarantee.
    expect(Object.keys(s).some((k) => /pnl|profit|lossAmount/i.test(k))).toBe(false);
  });

  it("maps an R:R label to its numeric value", () => {
    expect(rrToValue("1:1")).toBe(1);
    expect(rrToValue("1:5")).toBe(5);
  });
});

describe("aggregation", () => {
  it("groups trades by day with per-day win rate", () => {
    const byDay = aggregateByDay([
      trade({ tradeDate: "2026-11-02", result: "win", pnl: 100 }),
      trade({ tradeDate: "2026-11-02", result: "loss", pnl: -40 }),
      trade({ tradeDate: "2026-11-03", result: "win", pnl: 60 }),
    ]);
    expect(byDay.get("2026-11-02")?.pnl).toBe(60);
    expect(byDay.get("2026-11-02")?.winRate).toBe(50);
    expect(byDay.get("2026-11-03")?.pnl).toBe(60);
  });

  it("groups by pair and by session", () => {
    const rows = [
      trade({ pair: "XAUUSD", session: "london", result: "win", pnl: 100 }),
      trade({ pair: "EURUSD", session: "newyork", result: "loss", pnl: -30 }),
    ];
    expect(aggregateByPair(rows).find((p) => p.pair === "XAUUSD")?.winRate).toBe(100);
    expect(aggregateBySession(rows).find((s) => s.session === "newyork")?.pnl).toBe(-30);
  });
});
