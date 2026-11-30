import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  FlaskConical,
  NotebookPen,
  Percent,
  Scale,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState, CardSkeleton, ErrorPanel } from "@/components/Page";
import { StatCard, MiniStat, Meter } from "@/components/StatCard";
import { MonthCalendar } from "@/components/MonthCalendar";
import {
  DailyPnlBarChart,
  PerformanceLineChart,
  WinLossDonut,
  WinRateLineChart,
} from "@/components/Charts";
import { Button } from "@/components/ui/button";
import {
  aggregateByDay,
  computeBacktestStats,
  computeDailyStats,
  formatMoney,
  formatPct,
  prettyDate,
} from "@shared/journal";

export default function Dashboard() {
  const { user } = useAuth();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const settings = trpc.settings.get.useQuery();
  const trades = trpc.trades.list.useQuery();
  const backtests = trpc.backtests.list.useQuery();
  const site = trpc.site.settings.useQuery();

  const currency = settings.data?.currency ?? "USD";
  const rows = trades.data ?? [];

  const stats = useMemo(() => computeDailyStats(rows), [rows]);
  const btStats = useMemo(() => computeBacktestStats(backtests.data ?? []), [backtests.data]);
  const byDay = useMemo(() => aggregateByDay(rows), [rows]);

  const monthDays = useMemo(() => {
    const map = new Map<string, ReturnType<typeof aggregateByDay> extends Map<string, infer V> ? V : never>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    for (const [date, agg] of byDay) {
      if (date.startsWith(prefix)) map.set(date, agg);
    }
    return map;
  }, [byDay, year, month]);

  const dailySeries = useMemo(() => {
    const sorted = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    return sorted.map((d) => {
      running += d.pnl;
      return { date: d.date, pnl: d.pnl, cumulative: Math.round(running * 100) / 100, winRate: d.winRate, trades: d.trades, wins: d.wins, losses: d.losses };
    });
  }, [byDay]);

  const recent = useMemo(() => rows.slice(0, 6), [rows]);
  const loading = trades.isLoading || settings.isLoading;

  const monthPnl = useMemo(() => {
    let sum = 0;
    for (const agg of monthDays.values()) sum += agg.pnl;
    return Math.round(sum * 100) / 100;
  }, [monthDays]);

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-8">
        <PageHeader
          title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
          subtitle="Every figure below is computed from the trades you have recorded."
          actions={
            <>
              <Button asChild size="sm" variant="outline">
                <Link to="/app/backtesting">
                  <FlaskConical className="h-4 w-4" /> Backtesting
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/app/journal">
                  <NotebookPen className="h-4 w-4" /> Log a trade
                </Link>
              </Button>
            </>
          }
        />

        {trades.isError && <ErrorPanel message={trades.error.message} onRetry={() => void trades.refetch()} />}

        {/* ── 1. Trading overview: the eight headline metrics ───────────── */}
        <section>
          <SectionTitle
            title="Trading Overview"
            hint="Closed trades only — open trades are excluded from every ratio."
          />
          {loading ? (
            <CardSkeleton count={8} />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                label="Total Closed Trades"
                value={stats.closedTrades}
                sub={`${stats.openTrades} open · ${stats.totalTrades} total`}
                icon={<NotebookPen className="h-4 w-4" />}
              />
              <StatCard
                label="Winning Trades"
                value={stats.wins}
                tone="profit"
                sub={stats.breakeven > 0 ? `${stats.breakeven} breakeven` : "Result = win"}
                icon={<ArrowUpRight className="h-4 w-4" />}
              />
              <StatCard
                label="Losing Trades"
                value={stats.losses}
                tone="loss"
                sub="Result = loss"
                icon={<ArrowDownRight className="h-4 w-4" />}
              />
              <StatCard
                label="Win Rate"
                value={formatPct(stats.winRate)}
                tone={stats.winRate >= 50 ? "profit" : stats.closedTrades ? "loss" : "neutral"}
                sub={`${stats.wins} ÷ ${stats.closedTrades} closed`}
                icon={<Percent className="h-4 w-4" />}
              />
              <StatCard
                label="Net Profit / Loss"
                value={formatMoney(stats.netPnl, currency)}
                tone={stats.netPnl > 0 ? "profit" : stats.netPnl < 0 ? "loss" : "neutral"}
                sub={
                  stats.profitFactor != null
                    ? `Profit factor ${stats.profitFactor.toFixed(2)}`
                    : "No losing trades yet"
                }
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <StatCard
                label="Avg Risk-to-Reward"
                value={stats.avgRR != null ? `1:${stats.avgRR.toFixed(2)}` : "—"}
                sub={stats.avgRR != null ? "Mean R:R of closed trades" : "Add R:R to your trades"}
                icon={<Scale className="h-4 w-4" />}
              />
              <StatCard
                label="Avg Daily Performance"
                value={formatMoney(stats.avgDaily, currency)}
                tone={stats.avgDaily > 0 ? "profit" : stats.avgDaily < 0 ? "loss" : "neutral"}
                sub={`Across ${stats.tradingDays} trading ${stats.tradingDays === 1 ? "day" : "days"}`}
                icon={<BarChart3 className="h-4 w-4" />}
              />
              <StatCard
                label="Best Trading Day"
                value={stats.bestDay ? formatMoney(stats.bestDay.pnl, currency) : "—"}
                tone={stats.bestDay && stats.bestDay.pnl > 0 ? "profit" : "neutral"}
                sub={stats.bestDay ? prettyDate(stats.bestDay.date) : "No closed trades yet"}
                icon={<Trophy className="h-4 w-4" />}
              />
            </div>
          )}
        </section>

        {stats.totalTrades === 0 && !loading && (
          <EmptyState
            icon={<NotebookPen className="h-5 w-5" />}
            title="Your journal is empty"
            body="Record your first trade and this dashboard fills in immediately — win rate, net P&L, average R:R, your best day, the calendar and every chart below."
            action={
              <Button asChild size="sm">
                <Link to="/app/journal">Log your first trade</Link>
              </Button>
            }
          />
        )}

        {/* ── 2. Daily trading calendar ─────────────────────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle
            title="Daily Trading Calendar"
            hint="Monday to Sunday. Click a date to review that day's records."
            right={
              <div className="flex items-center gap-2">
                <span className="num text-xs text-muted-foreground">
                  {formatMoney(monthPnl, currency)} this month
                </span>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/app/calendar">
                    <CalendarDays className="h-4 w-4" /> Full calendar
                  </Link>
                </Button>
              </div>
            }
          />
          <MonthCalendar
            year={year}
            month={month}
            days={monthDays}
            currency={currency}
            compact
            onPrev={() => {
              const d = new Date(year, month - 1, 1);
              setYear(d.getFullYear());
              setMonth(d.getMonth());
            }}
            onNext={() => {
              const d = new Date(year, month + 1, 1);
              setYear(d.getFullYear());
              setMonth(d.getMonth());
            }}
          />
        </section>

        {/* ── 3. Daily journal performance ──────────────────────────────── */}
        <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Daily Journal Performance" hint="Cumulative net P&L from your daily journal." />
            {dailySeries.length === 0 ? (
              <EmptyState
                title="No performance to chart yet"
                body="Once you close a trade, your cumulative P&L curve appears here."
                className="border-0 bg-transparent py-8"
              />
            ) : (
              <PerformanceLineChart data={dailySeries} currency={currency} />
            )}
          </div>
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Win Rate Statistics" hint="Wins against losses, closed trades only." />
            <WinLossDonut wins={stats.wins} losses={stats.losses} breakeven={stats.breakeven} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <MiniStat label="Win rate" value={formatPct(stats.winRate)} tone={stats.winRate >= 50 ? "profit" : "loss"} />
              <MiniStat label="Profit factor" value={stats.profitFactor != null ? stats.profitFactor.toFixed(2) : "—"} />
              <MiniStat label="Gross profit" value={formatMoney(stats.grossProfit, currency)} tone="profit" />
              <MiniStat label="Gross loss" value={formatMoney(stats.grossLoss, currency)} tone="loss" />
            </div>
            <div className="mt-4">
              <Meter value={stats.winRate} label="Win rate" tone={stats.winRate >= 50 ? "profit" : "loss"} />
            </div>
          </div>
        </section>

        {/* ── 4. Backtesting performance (kept separate) ────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle
            title="Backtesting Performance"
            hint="Separate from your live trading — these numbers never mix."
            right={
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/backtesting">
                  <FlaskConical className="h-4 w-4" /> Open backtesting
                </Link>
              </Button>
            }
          />
          {btStats.total === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-5 w-5" />}
              title="No backtests recorded"
              body="The backtesting journal takes four fields only: instrument, result, risk-to-reward ratio, and SL/TP amounts."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/app/backtesting">Add a backtest</Link>
                </Button>
              }
              className="border-0 bg-transparent py-8"
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MiniStat label="Total backtested" value={btStats.total} />
              <MiniStat label="Winning backtests" value={btStats.wins} tone="profit" />
              <MiniStat label="Losing backtests" value={btStats.losses} tone="loss" />
              <MiniStat
                label="Backtesting win rate"
                value={formatPct(btStats.winRate)}
                tone={btStats.winRate >= 50 ? "profit" : "loss"}
              />
            </div>
          )}
        </section>

        {/* ── 5. Trading charts ─────────────────────────────────────────── */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Daily Profit &amp; Loss" hint="Green above zero, red below." />
            {dailySeries.length === 0 ? (
              <EmptyState title="Nothing to plot" body="Close a trade to see your daily P&L bars." className="border-0 bg-transparent py-8" />
            ) : (
              <DailyPnlBarChart data={dailySeries} currency={currency} />
            )}
          </div>
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Daily Win Rate" hint="Winning closed trades ÷ closed trades, per day." />
            {dailySeries.length === 0 ? (
              <EmptyState title="Nothing to plot" body="Your daily win rate appears once trades are closed." className="border-0 bg-transparent py-8" />
            ) : (
              <WinRateLineChart data={dailySeries} />
            )}
          </div>
        </section>

        {/* ── Recent activity ───────────────────────────────────────────── */}
        {recent.length > 0 && (
          <section className="card-surface p-4 sm:p-5">
            <SectionTitle
              title="Recent Trades"
              right={
                <Button asChild variant="ghost" size="sm">
                  <Link to="/app/journal">View all</Link>
                </Button>
              }
            />
            <ul className="divide-y divide-border">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={
                        t.result === "win"
                          ? "h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--profit)]"
                          : t.result === "loss"
                            ? "h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--loss)]"
                            : "h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--warn)]"
                      }
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {t.pair}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {t.direction === "buy" ? "Buy" : "Sell"} · {t.session}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">{prettyDate(t.tradeDate)}</p>
                    </div>
                  </div>
                  <span
                    className={
                      t.result === "open"
                        ? "num text-xs text-muted-foreground"
                        : t.pnl > 0
                          ? "num text-sm font-semibold text-profit"
                          : t.pnl < 0
                            ? "num text-sm font-semibold text-loss"
                            : "num text-sm text-muted-foreground"
                    }
                  >
                    {t.result === "open" ? "Open" : formatMoney(t.pnl, currency)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="pb-4 text-center text-[11px] text-muted-foreground">
          <Target className="mr-1 inline h-3 w-3" />
          Win rate = winning closed trades ÷ total closed trades × 100. Open trades and records
          without a result are excluded.
        </p>
      </div>
    </AppShell>
  );
}
