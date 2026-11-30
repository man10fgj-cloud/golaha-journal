import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  CheckCircle2,
  Download,
  Filter,
  ImageIcon,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState, ErrorPanel } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { TradeFormDialog, type TradeFormValues } from "@/components/TradeFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Dialog } from "@/components/ui/dialog";
import {
  computeDailyStats,
  formatMoney,
  formatPct,
  prettyDate,
  RESULT_LABELS,
  SESSION_LABELS,
  type SessionKey,
} from "@shared/journal";

export default function Journal() {
  const utils = trpc.useUtils();
  const settings = trpc.settings.get.useQuery();
  const site = trpc.site.settings.useQuery();
  const [filters, setFilters] = useState({ from: "", to: "", result: "", pair: "" });
  const trades = trpc.trades.list.useQuery({
    from: filters.from || undefined,
    to: filters.to || undefined,
    result: filters.result || undefined,
    pair: filters.pair || undefined,
  });
  const remove = trpc.trades.remove.useMutation({
    onSuccess: async () => {
      await utils.trades.list.invalidate();
      await utils.trades.stats.invalidate();
    },
  });

  const currency = settings.data?.currency ?? "USD";
  const rows = trades.data ?? [];
  const stats = useMemo(() => computeDailyStats(rows), [rows]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; values: Partial<TradeFormValues> } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [detail, setDetail] = useState<(typeof rows)[number] | null>(null);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (t: (typeof rows)[number]) => {
    setEditing({
      id: t.id,
      values: {
        tradeDate: t.tradeDate,
        pair: t.pair,
        direction: t.direction as "buy" | "sell",
        entryPrice: t.entryPrice,
        stopLoss: t.stopLoss,
        takeProfit: t.takeProfit,
        lotSize: t.lotSize,
        riskPct: t.riskPct,
        rrRatio: t.rrRatio,
        session: t.session as SessionKey,
        result: t.result as TradeFormValues["result"],
        pnl: t.pnl,
        screenshotUrl: t.screenshotUrl,
        notes: t.notes,
        rulesFollowed: t.rulesFollowed,
      },
    });
    setFormOpen(true);
  };

  function exportCsv() {
    const header = [
      "date",
      "pair",
      "direction",
      "entry",
      "stop_loss",
      "take_profit",
      "lot_size",
      "risk_pct",
      "rr_ratio",
      "session",
      "result",
      "pnl",
      "rules_followed",
      "notes",
    ];
    const lines = rows.map((t) =>
      [
        t.tradeDate,
        t.pair,
        t.direction,
        t.entryPrice ?? "",
        t.stopLoss ?? "",
        t.takeProfit ?? "",
        t.lotSize ?? "",
        t.riskPct ?? "",
        t.rrRatio ?? "",
        t.session,
        t.result,
        t.pnl,
        t.rulesFollowed ? "yes" : "no",
        `"${(t.notes ?? "").replace(/"/g, '""')}"`,
      ].join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `golaha-journal-trades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const openTrades = rows.filter((t) => t.result === "open");

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Daily Trading Journal"
          subtitle="Every trade you take, with the numbers and the reasoning behind it."
          actions={
            <>
              <Button variant="outline" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" /> New trade
              </Button>
            </>
          }
        />

        {trades.isError && <ErrorPanel message={trades.error.message} onRetry={() => void trades.refetch()} />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <MiniStat label="Closed trades" value={stats.closedTrades} />
          <MiniStat label="Win rate" value={formatPct(stats.winRate)} tone={stats.winRate >= 50 ? "profit" : "loss"} />
          <MiniStat label="Net P&L" value={formatMoney(stats.netPnl, currency)} tone={stats.netPnl >= 0 ? "profit" : "loss"} />
          <MiniStat label="Avg R:R" value={stats.avgRR != null ? `1:${stats.avgRR.toFixed(2)}` : "—"} />
          <MiniStat label="Open trades" value={stats.openTrades} tone={stats.openTrades > 0 ? "warn" : "neutral"} />
        </div>

        {openTrades.length > 0 && (
          <section className="card-surface p-4">
            <SectionTitle
              title="Open trades"
              hint="These are excluded from every statistic until you close them."
            />
            <ul className="divide-y divide-border">
              {openTrades.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <Badge variant="open">Open</Badge>
                    <span className="text-sm font-medium">{t.pair}</span>
                    <span className="text-xs text-muted-foreground">
                      {t.direction === "buy" ? "Buy" : "Sell"} · {prettyDate(t.tradeDate)}
                    </span>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openEdit(t)}>
                    Close this trade
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card-surface p-4">
          <SectionTitle
            title="Filters"
            right={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({ from: "", to: "", result: "", pair: "" })}
              >
                <Filter className="h-4 w-4" /> Reset
              </Button>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="from">From</Label>
              <Input id="from" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to">To</Label>
              <Input id="to" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fresult">Result</Label>
              <Select id="fresult" value={filters.result} onChange={(e) => setFilters({ ...filters, result: e.target.value })}>
                <option value="">All results</option>
                <option value="win">Win</option>
                <option value="loss">Loss</option>
                <option value="breakeven">Breakeven</option>
                <option value="open">Open</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fpair">Instrument</Label>
              <Input
                id="fpair"
                value={filters.pair}
                onChange={(e) => setFilters({ ...filters, pair: e.target.value.toUpperCase() })}
                placeholder="All instruments"
              />
            </div>
          </div>
        </section>

        <section className="card-surface overflow-hidden">
          {trades.isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading your trades…</div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<NotebookPen className="h-5 w-5" />}
              title={filters.from || filters.to || filters.result || filters.pair ? "No trades match these filters" : "No trades recorded yet"}
              body={
                filters.from || filters.to || filters.result || filters.pair
                  ? "Try widening the date range or clearing the result filter."
                  : "Add your first trade — date, instrument, direction, prices, risk, session, result and notes. You can save it as open and close it later."
              }
              action={
                <Button size="sm" onClick={openNew}>
                  <Plus className="h-4 w-4" /> New trade
                </Button>
              }
              className="border-0 bg-transparent"
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Date</TH>
                  <TH>Instrument</TH>
                  <TH>Dir</TH>
                  <TH>Session</TH>
                  <TH className="text-right">R:R</TH>
                  <TH className="text-right">Risk %</TH>
                  <TH>Result</TH>
                  <TH className="text-right">P&amp;L</TH>
                  <TH>Rules</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((t) => (
                  <TR key={t.id}>
                    <TD className="num whitespace-nowrap text-xs">{t.tradeDate}</TD>
                    <TD>
                      <button
                        type="button"
                        onClick={() => setDetail(t)}
                        className="text-sm font-medium hover:text-[var(--profit)] hover:underline"
                      >
                        {t.pair}
                      </button>
                    </TD>
                    <TD>
                      <span className={t.direction === "buy" ? "text-xs text-profit" : "text-xs text-loss"}>
                        {t.direction === "buy" ? "Buy" : "Sell"}
                      </span>
                    </TD>
                    <TD className="text-xs text-muted-foreground">{SESSION_LABELS[t.session] ?? t.session}</TD>
                    <TD className="num text-right text-xs">{t.rrRatio != null ? `1:${t.rrRatio}` : "—"}</TD>
                    <TD className="num text-right text-xs">{t.riskPct != null ? `${t.riskPct}%` : "—"}</TD>
                    <TD>
                      <Badge
                        variant={
                          t.result === "win" ? "win" : t.result === "loss" ? "loss" : t.result === "open" ? "open" : "outline"
                        }
                      >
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
                    <TD>
                      {t.rulesFollowed ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--profit)]" aria-label="Rules followed" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[var(--loss)]" aria-label="Rules broken" />
                      )}
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        {t.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => setDetail(t)}
                            aria-label="View screenshot"
                            className="rounded p-1.5 text-muted-foreground hover:text-foreground"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          aria-label="Edit trade"
                          className="rounded p-1.5 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(t.id)}
                          aria-label="Delete trade"
                          className="rounded p-1.5 text-muted-foreground hover:text-loss"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </section>

        <p className="text-center text-[11px] text-muted-foreground">
          Showing {rows.length} {rows.length === 1 ? "record" : "records"}.{" "}
          <Link to="/app/calendar" className="underline underline-offset-4">
            See them on the calendar
          </Link>
          .
        </p>
      </div>

      <TradeFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing?.values}
        tradeId={editing?.id}
      />

      <Dialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete this trade?"
        description="This cannot be undone."
        className="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (confirmDelete) await remove.mutateAsync({ id: confirmDelete });
                setConfirmDelete(null);
              }}
            >
              Delete trade
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          The trade and its notes will be removed from your journal. Your other records are not
          affected.
        </p>
      </Dialog>

      <Dialog
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.pair} · ${detail.direction === "buy" ? "Buy" : "Sell"}` : "Trade"}
        description={detail ? prettyDate(detail.tradeDate) : undefined}
        className="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MiniStat label="Entry" value={detail.entryPrice ?? "—"} />
              <MiniStat label="Stop loss" value={detail.stopLoss ?? "—"} />
              <MiniStat label="Take profit" value={detail.takeProfit ?? "—"} />
              <MiniStat label="Lot size" value={detail.lotSize ?? "—"} />
              <MiniStat label="Risk %" value={detail.riskPct != null ? `${detail.riskPct}%` : "—"} />
              <MiniStat label="R:R" value={detail.rrRatio != null ? `1:${detail.rrRatio}` : "—"} />
              <MiniStat label="Session" value={SESSION_LABELS[detail.session] ?? detail.session} />
              <MiniStat
                label="P&L"
                value={detail.result === "open" ? "Open" : formatMoney(detail.pnl, currency)}
                tone={detail.pnl > 0 ? "profit" : detail.pnl < 0 ? "loss" : "neutral"}
              />
            </div>
            {detail.screenshotUrl && (
              <div className="overflow-hidden rounded-lg border border-border">
                <img src={detail.screenshotUrl} alt={`${detail.pair} chart`} className="w-full object-contain" />
              </div>
            )}
            {detail.notes && (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{detail.notes}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Rules followed: {detail.rulesFollowed ? "Yes" : "No"}
            </p>
          </div>
        )}
      </Dialog>
    </AppShell>
  );
}
