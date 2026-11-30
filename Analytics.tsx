import { useMemo, useState } from "react";
import { BarChart3, FlaskConical, NotebookPen } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { Tabs } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DailyPnlBarChart,
  PairBarChart,
  PerformanceLineChart,
  RrDistributionChart,
  SessionBarChart,
  TradeCountBarChart,
  WinLossBarChart,
  WinLossDonut,
  WinRateLineChart,
} from "@/components/Charts";
import {
  aggregateByDay,
  aggregateByPair,
  aggregateBySession,
  computeBacktestStats,
  computeDailyStats,
  formatMoney,
  formatPct,
} from "@shared/journal";

export default function Analytics() {
  const site = trpc.site.settings.useQuery();
  const settings = trpc.settings.get.useQuery();
  const [tab, setTab] = useState("daily");
  const [range, setRange] = useState({ from: "", to: "" });

  const trades = trpc.trades.list.useQuery({
    from: range.from || undefined,
    to: range.to || undefined,
  });
  const backtests = trpc.backtests.list.useQuery();

  const currency = settings.data?.currency ?? "USD";
  const rows = trades.data ?? [];
  const stats = useMemo(() => computeDailyStats(rows), [rows]);
  const btStats = useMemo(() => computeBacktestStats(backtests.data ?? []), [backtests.data]);

  const byDay = useMemo(() => aggregateByDay(rows), [rows]);
  const series = useMemo(() => {
    const sorted = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return sorted.map((d) => {
      running += d.pnl;
      return {
        date: d.date,
        pnl: d.pnl,
        cumulative: Math.round(running * 100) / 100,
        winRate: d.winRate,
        trades: d.trades,
        wins: d.wins,
        losses: d.losses,
      };
    });
  }, [byDay]);

  const byPair = useMemo(() => aggregateByPair(rows), [rows]);
  const bySession = useMemo(() => aggregateBySession(rows), [rows]);

  const pairPnl = useMemo(
    () => byPair.map((p) => ({ pair: p.pair, pnl: p.pnl, winRate: p.winRate, total: p.total })),
    [byPair],
  );

  const btPair = useMemo(
    () => btStats.byPair.map((p) => ({ pair: p.pair, winRate: p.winRate, total: p.total })),
    [btStats.byPair],
  );

  const hasDaily = rows.length > 0;
  const hasBt = (backtests.data ?? []).length > 0;

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Analytics"
          subtitle="Daily trading analytics and backtesting analytics, kept strictly apart."
          actions={
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "daily", label: "Daily Trading", icon: <NotebookPen className="h-3.5 w-3.5" /> },
                { id: "backtest", label: "Backtesting", icon: <FlaskConical className="h-3.5 w-3.5" /> },
              ]}
            />
          }
        />

        {tab === "daily" ? (
          <>
            <section className="card-surface p-4">
              <SectionTitle title="Date range" hint="Applies to every chart on this tab." />
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="afrom">From</Label>
                  <Input id="afrom" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ato">To</Label>
                  <Input id="ato" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setRange({ from: "", to: "" })}
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    Clear range
                  </button>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MiniStat label="Closed trades" value={stats.closedTrades} />
              <MiniStat label="Win rate" value={formatPct(stats.winRate)} tone={stats.winRate >= 50 ? "profit" : "loss"} />
              <MiniStat label="Net P&L" value={formatMoney(stats.netPnl, currency)} tone={stats.netPnl >= 0 ? "profit" : "loss"} />
              <MiniStat label="Trading days" value={stats.tradingDays} />
            </div>

            {!hasDaily ? (
              <EmptyState
                icon={<BarChart3 className="h-5 w-5" />}
                title="No daily trading data in this range"
                body="Record a trade in the daily journal and every chart on this tab fills in automatically."
              />
            ) : (
              <>
                <section className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Trading Performance Over Time" hint="Cumulative net P&L." />
                    <PerformanceLineChart data={series} currency={currency} />
                  </div>
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Daily Profit &amp; Loss" hint="Per trading day." />
                    <DailyPnlBarChart data={series} currency={currency} />
                  </div>
                </section>

                <section className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Daily Win Rate" hint="Winning closed trades ÷ closed trades." />
                    <WinRateLineChart data={series} />
                  </div>
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Daily Number of Trades" hint="How many trades you took each day." />
                    <TradeCountBarChart data={series} />
                  </div>
                </section>

                <section className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Winning Trades vs Losing Trades" hint="Per day." />
                    <WinLossBarChart data={series} />
                  </div>
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Overall Win / Loss Split" hint="Closed trades only." />
                    <WinLossDonut wins={stats.wins} losses={stats.losses} breakeven={stats.breakeven} />
                  </div>
                </section>

                <section className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Performance by Trading Pair" hint="Win rate per instrument." />
                    <PairBarChart data={pairPnl} valueKey="winRate" valueLabel="Win rate" />
                  </div>
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Performance by Trading Session" hint="Net P&L per session." />
                    <SessionBarChart data={bySession} currency={currency} />
                  </div>
                </section>

                <section className="card-surface p-4 sm:p-5">
                  <SectionTitle title="Instrument breakdown" hint="Every instrument you have traded in this range." />
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {byPair.map((p) => (
                      <div key={p.pair} className="rounded-lg border border-border bg-card/60 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{p.pair}</span>
                          <span className={p.pnl >= 0 ? "num text-sm font-semibold text-profit" : "num text-sm font-semibold text-loss"}>
                            {formatMoney(p.pnl, currency)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {p.closed} closed · {p.wins}W / {p.losses}L · {formatPct(p.winRate)} win rate
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MiniStat label="Total backtested" value={btStats.total} />
              <MiniStat label="Winning backtests" value={btStats.wins} tone="profit" />
              <MiniStat label="Losing backtests" value={btStats.losses} tone="loss" />
              <MiniStat label="Backtesting win rate" value={formatPct(btStats.winRate)} tone={btStats.winRate >= 50 ? "profit" : "loss"} />
            </div>

            {!hasBt ? (
              <EmptyState
                icon={<FlaskConical className="h-5 w-5" />}
                title="No backtesting data yet"
                body="Add a backtest in the backtesting journal — instrument, result, risk-to-reward ratio and SL/TP amounts — and these charts fill in."
              />
            ) : (
              <>
                <section className="grid gap-4 lg:grid-cols-2">
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Winning vs Losing Backtests" hint="Backtesting data only." />
                    <WinLossDonut wins={btStats.wins} losses={btStats.losses} />
                  </div>
                  <div className="card-surface p-4 sm:p-5">
                    <SectionTitle title="Risk-to-Reward Distribution" hint="Backtests per R:R target." />
                    <RrDistributionChart data={btStats.byRR} />
                  </div>
                </section>
                <section className="card-surface p-4 sm:p-5">
                  <SectionTitle title="Performance by Trading Pair" hint="Backtesting win rate per instrument." />
                  <PairBarChart data={btPair} valueKey="winRate" valueLabel="Backtest win rate" />
                </section>
                <section className="card-surface p-4 sm:p-5">
                  <SectionTitle title="Risk-to-reward breakdown" hint="Win rate at each R:R target." />
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {btStats.byRR.map((r) => (
                      <div key={r.rr} className="rounded-lg border border-border bg-card/60 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{r.rr}</span>
                          <span className="num text-sm font-semibold">{formatPct(r.total ? (r.wins / r.total) * 100 : 0)}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {r.total} backtests · {r.wins}W / {r.losses}L
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            <p className="text-center text-[11px] text-muted-foreground">
              Backtesting analytics use the backtesting journal only. They are never mixed with your
              live trading results, and no profit or loss is inferred from the four stored fields.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
