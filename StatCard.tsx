import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A single performance metric. `tone` colours the value: profit green, loss red,
 * neutral for counts and ratios.
 */
export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
  icon,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "neutral" | "profit" | "loss" | "warn";
  icon?: ReactNode;
  className?: string;
}) {
  const toneClass =
    tone === "profit"
      ? "text-profit"
      : tone === "loss"
        ? "text-loss"
        : tone === "warn"
          ? "text-[var(--warn)]"
          : "text-foreground";

  return (
    <div className={cn("card-surface group relative overflow-hidden p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        {icon && <span className="text-muted-foreground/70">{icon}</span>}
      </div>
      <p className={cn("num mt-2 text-xl font-semibold sm:text-2xl", toneClass)}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Compact metric row used inside panels. */
export function MiniStat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  tone?: "neutral" | "profit" | "loss" | "warn";
}) {
  const toneClass =
    tone === "profit"
      ? "text-profit"
      : tone === "loss"
        ? "text-loss"
        : tone === "warn"
          ? "text-[var(--warn)]"
          : "text-foreground";
  return (
    <div className="rounded-lg border border-border bg-card/60 px-3 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("num mt-1 text-sm font-semibold", toneClass)}>{value}</p>
    </div>
  );
}

/** A labelled progress bar (win rate, risk usage). */
export function Meter({
  value,
  max = 100,
  tone = "profit",
  label,
}: {
  value: number;
  max?: number;
  tone?: "profit" | "loss" | "warn";
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const color = tone === "loss" ? "var(--loss)" : tone === "warn" ? "var(--warn)" : "var(--profit)";
  return (
    <div>
      {label && (
        <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{label}</span>
          <span className="num">{pct.toFixed(0)}%</span>
        </div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
