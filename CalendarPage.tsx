import { useMemo, useState } from "react";
import { Link } from "wouter";
import { CalendarDays, Plus } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { MonthCalendar } from "@/components/MonthCalendar";
import { TradeFormDialog, type TradeFormValues } from "@/components/TradeFormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  aggregateByDay,
  formatMoney,
  formatPct,
  prettyDate,
  RESULT_LABELS,
  SESSION_LABELS,
  toISODate,
} from "@shared/journal";

export default function CalendarPage() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState<string | null>(toISODate(today));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; values: Partial<TradeFormValues> } | null>(null);

  const settings = trpc.settings.get.useQuery();
  const site = trpc.site.settings.useQuery();
  const trades = trpc.trades.list.useQuery();
  const currency = settings.data?.currency ?? "USD";
  const rows = trades.data ?? [];

  const byDay = useMemo(() => aggregateByDay(rows), [rows]);

  const monthDays = useMemo(() => {
    const map = new Map<string, ReturnType<typeof aggregateByDay> extends Map<string, infer V> ? V : never>();
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    for (const [date, agg] of byDay) if (date.startsWith(prefix)) map.set(date, agg);
    return map;
  }, [byDay, year, month]);

  const monthStats = useMemo(() => {
    let pnl = 0;
    let closed = 0;
    let wins = 0;
    let losses = 0;
    let greenDays = 0;
    let redDays = 0;
    for (const agg of monthDays.values()) {
      pnl += agg.pnl;
      closed += agg.closed;
      wins += agg.wins;
      losses += agg.losses;
      if (agg.pnl > 0) greenDays += 1;
      if (agg.pnl < 0) redDays += 1;
    }
    return {
      pnl: Math.round(pnl * 100) / 100,
      closed,
      wins,
      losses,
      greenDays,
      redDays,
      winRate: closed ? Math.round((wins / closed) * 10000) / 100 : 0,
    };
  }, [monthDays]);

  const dayTrades = useMemo(
    () => (selected ? rows.filter((t) => t.tradeDate === selected) : []),
    [rows, selected],
  );

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Trading Calendar"
          subtitle="Monday to Sunday. Green days made money, red days lost it, and every date opens its own records."
          actions={
            <Button size="sm" onClick={openNew}>
              <Plus className="h-4 w-4" /> New trade
            </Button>
          }
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <MiniStat label="Month P&L" value={formatMoney(monthStats.pnl, currency)} tone={monthStats.pnl >= 0 ? "profit" : "loss"} />
          <MiniStat label="Closed trades" value={monthStats.closed} />
          <MiniStat label="Win rate" value={formatPct(monthStats.winRate)} tone={monthStats.winRate >= 50 ? "profit" : "loss"} />
          <MiniStat label="Wins" value={monthStats.wins} tone="profit" />
          <MiniStat label="Losses" value={monthStats.losses} tone="loss" />
          <MiniStat label="Green / red days" value={`${monthStats.greenDays} / ${monthStats.redDays}`} />
        </div>

        <section className="card-surface p-4 sm:p-5">
          <MonthCalendar
            year={year}
            month={month}
            days={monthDays}
            currency={currency}
            selectedDate={selected ?? undefined}
            onSelectDate={setSelected}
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

        <section className="card-surface overflow-hidden">
          <div className="border-b border-border p-4">
            <SectionTitle
              title={selected ? prettyDate(selected) : "Select a date"}
              hint={
                selected
                  ? dayTrades.length === 0
                    ? "No trades recorded on this date."
                    : `${dayTrades.length} ${dayTrades.length === 1 ? "record" : "records"} on this date.`
                  : "Click any day in the calendar above."
              }
              right={
                selected && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing({ id: "", values: { tradeDate: selected } });
                      setFormOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Add trade on this date
                  </Button>
                )
              }
            />
          </div>
          {!selected ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="Pick a day"
              body="Choose any date in the calendar to review the trades recorded on it."
              className="border-0 bg-transparent"
            />
          ) : dayTrades.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="No trades on this date"
              body="Nothing was journaled for this day. Add a trade, or pick another date."
              className="border-0 bg-transparent"
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Instrument</TH>
                  <TH>Dir</TH>
                  <TH>Session</TH>
                  <TH className="text-right">R:R</TH>
                  <TH>Result</TH>
                  <TH className="text-right">P&amp;L</TH>
                  <TH>Notes</TH>
                </TR>
              </THead>
              <TBody>
                {dayTrades.map((t) => (
                  <TR key={t.id}>
                    <TD className="text-sm font-medium">{t.pair}</TD>
                    <TD className={t.direction === "buy" ? "text-xs text-profit" : "text-xs text-loss"}>
                      {t.direction === "buy" ? "Buy" : "Sell"}
                    </TD>
                    <TD className="text-xs text-muted-foreground">{SESSION_LABELS[t.session] ?? t.session}</TD>
                    <TD className="num text-right text-xs">{t.rrRatio != null ? `1:${t.rrRatio}` : "—"}</TD>
                    <TD>
                      <Badge variant={t.result === "win" ? "win" : t.result === "loss" ? "loss" : t.result === "open" ? "open" : "outline"}>
                        {RESULT_LABELS[t.result] ?? t.result}
                      </Badge>
                    </TD>
                    <TD
                      className={
                        t.result === "open"
                          ? "num text-right text-xs text-muted-foreground"
                          : t.pnl > 0
                            ? "num text-right text-sm font-semibold text-profit"
                            : t.pnl < 0
                              ? "num text-right text-sm font-semibold text-loss"
                              : "num text-right text-sm text-muted-foreground"
                      }
                    >
                      {t.result === "open" ? "—" : formatMoney(t.pnl, currency)}
                    </TD>
                    <TD className="max-w-[16rem] truncate text-xs text-muted-foreground">{t.notes ?? "—"}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </section>

        <p className="text-center text-[11px] text-muted-foreground">
          The calendar reads the same records as the{" "}
          <Link to="/app/journal" className="underline underline-offset-4">
            daily journal
          </Link>{" "}
          and updates the moment a trade is added, edited or closed.
        </p>
      </div>

      <TradeFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing?.values}
        tradeId={editing?.id || undefined}
      />
    </AppShell>
  );
}
