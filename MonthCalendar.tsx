import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMoney, monthLabel, toISODate, type DayAggregate } from "@shared/journal";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Monday-to-Sunday month grid wired to the daily journal.
 *  - green day  = net profit
 *  - red day    = net loss
 *  - neutral    = no closed trades that day
 * Weekends are visually separated so Monday-to-Friday consistency is obvious.
 */
export function MonthCalendar({
  year,
  month,
  days,
  currency,
  onSelectDate,
  onPrev,
  onNext,
  selectedDate,
  compact = false,
}: {
  year: number;
  month: number;
  days: Map<string, DayAggregate>;
  currency: string;
  onSelectDate?: (date: string) => void;
  onPrev: () => void;
  onNext: () => void;
  selectedDate?: string;
  compact?: boolean;
}) {
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const dow = first.getDay(); // 0 = Sunday
    const lead = dow === 0 ? 6 : dow - 1; // days from Monday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: { date: string | null; dayNum: number | null; weekend: boolean }[] = [];
    for (let i = 0; i < lead; i++) out.push({ date: null, dayNum: null, weekend: false });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = toISODate(new Date(year, month, d));
      const wd = new Date(year, month, d).getDay();
      out.push({ date, dayNum: d, weekend: wd === 0 || wd === 6 });
    }
    while (out.length % 7 !== 0) out.push({ date: null, dayNum: null, weekend: false });
    return out;
  }, [year, month]);

  const monthTotals = useMemo(() => {
    let pnl = 0;
    let trades = 0;
    let wins = 0;
    let losses = 0;
    for (const agg of days.values()) {
      pnl += agg.pnl;
      trades += agg.closed;
      wins += agg.wins;
      losses += agg.losses;
    }
    return { pnl, trades, wins, losses };
  }, [days]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous month"
            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[9.5rem] text-center text-sm font-semibold tracking-tight">
            {monthLabel(year, month)}
          </span>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next month"
            className="rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="num">
            Month P&amp;L:{" "}
            <span className={monthTotals.pnl > 0 ? "text-profit" : monthTotals.pnl < 0 ? "text-loss" : ""}>
              {formatMoney(monthTotals.pnl, currency)}
            </span>
          </span>
          <span className="num">{monthTotals.trades} closed</span>
          <span className="num">
            {monthTotals.wins}W / {monthTotals.losses}L
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            className={cn(
              "pb-1 text-center text-[10px] font-medium uppercase tracking-wider",
              i >= 5 ? "text-muted-foreground/60" : "text-muted-foreground",
            )}
          >
            {w}
          </div>
        ))}
        {cells.map((cell, i) => {
          if (!cell.date) return <div key={`empty-${i}`} className="min-h-[64px] rounded-lg" />;
          const agg = days.get(cell.date);
          const hasTrades = !!agg && agg.closed > 0;
          const tone = !hasTrades ? "none" : agg.pnl > 0 ? "profit" : agg.pnl < 0 ? "loss" : "flat";
          const isSelected = selectedDate === cell.date;
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDate?.(cell.date!)}
              aria-label={`${cell.date}${hasTrades ? `, ${formatMoney(agg!.pnl, currency)}, ${agg!.closed} closed trades` : ", no trades"}`}
              className={cn(
                "group relative flex flex-col items-start gap-1 rounded-lg border p-2 text-left transition-colors",
                compact ? "min-h-[56px]" : "min-h-[76px]",
                cell.weekend && "bg-secondary/25",
                tone === "profit" && "border-[var(--profit)]/35 bg-[color-mix(in_srgb,var(--profit)_10%,transparent)]",
                tone === "loss" && "border-[var(--loss)]/35 bg-[color-mix(in_srgb,var(--loss)_10%,transparent)]",
                tone === "none" && "border-border bg-card/40",
                tone === "flat" && "border-border bg-card/60",
                isSelected && "ring-1 ring-[var(--profit)]",
                onSelectDate && "hover:border-[var(--profit)]/60",
              )}
            >
              <span className={cn("num text-[11px] font-medium", cell.weekend ? "text-muted-foreground/70" : "text-foreground")}>
                {cell.dayNum}
              </span>
              {hasTrades ? (
                <>
                  <span
                    className={cn(
                      "num text-[11px] font-semibold leading-none",
                      agg!.pnl > 0 ? "text-profit" : agg!.pnl < 0 ? "text-loss" : "text-muted-foreground",
                    )}
                  >
                    {agg!.pnl > 0 ? "+" : ""}
                    {formatMoney(agg!.pnl, currency)}
                  </span>
                  <span className="num text-[9px] text-muted-foreground">
                    {agg!.closed} {agg!.closed === 1 ? "trade" : "trades"}
                  </span>
                </>
              ) : (
                <span className="text-[9px] text-muted-foreground/60">—</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[color-mix(in_srgb,var(--profit)_45%,transparent)]" /> Winning day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[color-mix(in_srgb,var(--loss)_45%,transparent)]" /> Losing day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-border bg-card/40" /> No trades
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-secondary/60" /> Weekend
        </span>
      </div>
    </div>
  );
}
