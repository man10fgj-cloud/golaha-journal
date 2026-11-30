import { useMemo, useState } from "react";
import { FlaskConical, Pencil, Plus, Trash2 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState, ErrorPanel } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { RrDistributionChart, WinLossDonut, PairBarChart } from "@/components/Charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { computeBacktestStats, formatPct, PAIRS, RR_OPTIONS } from "@shared/journal";

interface BtForm {
  pair: string;
  result: "win" | "loss";
  rrRatio: (typeof RR_OPTIONS)[number];
  slAmount: number | null;
  tpAmount: number | null;
}

const EMPTY: BtForm = { pair: "XAUUSD", result: "win", rrRatio: "1:2", slAmount: null, tpAmount: null };

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Backtesting Journal — deliberately four categories only:
 * PAIR · RESULT · RISK-TO-REWARD RATIO · SL & TP AMOUNT.
 * No screenshots, no entry/exit prices, no sessions, no extra classifications.
 */
export default function Backtesting() {
  const utils = trpc.useUtils();
  const site = trpc.site.settings.useQuery();
  const [filters, setFilters] = useState({ pair: "", result: "" });
  const list = trpc.backtests.list.useQuery({
    pair: filters.pair || undefined,
    result: filters.result || undefined,
  });
  const create = trpc.backtests.create.useMutation();
  const update = trpc.backtests.update.useMutation();
  const remove = trpc.backtests.remove.useMutation({
    onSuccess: async () => {
      await utils.backtests.list.invalidate();
      await utils.backtests.stats.invalidate();
    },
  });

  const rows = list.data ?? [];
  const stats = useMemo(() => computeBacktestStats(rows), [rows]);

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<BtForm>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const openNew = () => {
    setEditId(null);
    setForm(EMPTY);
    setError(null);
    setOpen(true);
  };

  const openEdit = (r: (typeof rows)[number]) => {
    setEditId(r.id);
    setForm({
      pair: r.pair,
      result: r.result as "win" | "loss",
      rrRatio: r.rrRatio as (typeof RR_OPTIONS)[number],
      slAmount: r.slAmount,
      tpAmount: r.tpAmount,
    });
    setError(null);
    setOpen(true);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.pair.trim()) {
      setError("Instrument is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, pair: form.pair.trim().toUpperCase() };
      if (editId) await update.mutateAsync({ id: editId, ...payload });
      else await create.mutateAsync(payload);
      await utils.backtests.list.invalidate();
      await utils.backtests.stats.invalidate();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the backtest.");
    } finally {
      setSaving(false);
    }
  }

  const pairRows = useMemo(
    () =>
      stats.byPair.map((p) => ({
        pair: p.pair,
        winRate: p.winRate,
        total: p.total,
      })),
    [stats.byPair],
  );

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Backtesting Journal"
          subtitle="Four fields, nothing else: instrument, result, risk-to-reward ratio, and SL/TP amounts."
          actions={
            <Button size="sm" onClick={openNew}>
              <Plus className="h-4 w-4" /> Add backtest
            </Button>
          }
        />

        {list.isError && <ErrorPanel message={list.error.message} onRetry={() => void list.refetch()} />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MiniStat label="Total backtested" value={stats.total} />
          <MiniStat label="Winning backtests" value={stats.wins} tone="profit" />
          <MiniStat label="Losing backtests" value={stats.losses} tone="loss" />
          <MiniStat
            label="Backtesting win rate"
            value={formatPct(stats.winRate)}
            tone={stats.winRate >= 50 ? "profit" : "loss"}
          />
        </div>

        <section className="card-surface p-4">
          <SectionTitle
            title="Filters"
            right={
              <Button variant="ghost" size="sm" onClick={() => setFilters({ pair: "", result: "" })}>
                Reset
              </Button>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bpair">Instrument</Label>
              <Input
                id="bpair"
                value={filters.pair}
                onChange={(e) => setFilters({ ...filters, pair: e.target.value.toUpperCase() })}
                placeholder="All instruments"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bresult">Result</Label>
              <Select id="bresult" value={filters.result} onChange={(e) => setFilters({ ...filters, result: e.target.value })}>
                <option value="">All results</option>
                <option value="win">Win</option>
                <option value="loss">Loss</option>
              </Select>
            </div>
          </div>
        </section>

        <section className="card-surface overflow-hidden">
          {list.isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading your backtests…</div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-5 w-5" />}
              title={filters.pair || filters.result ? "No backtests match these filters" : "No backtests recorded yet"}
              body={
                filters.pair || filters.result
                  ? "Clear the filters to see all of your backtests."
                  : "Add a backtest with just four values — instrument, result, risk-to-reward ratio, and the stop-loss and take-profit amounts."
              }
              action={
                <Button size="sm" onClick={openNew}>
                  <Plus className="h-4 w-4" /> Add backtest
                </Button>
              }
              className="border-0 bg-transparent"
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Pair</TH>
                  <TH>Result</TH>
                  <TH className="text-right">Risk-to-reward</TH>
                  <TH className="text-right">SL amount</TH>
                  <TH className="text-right">TP amount</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.id}>
                    <TD className="text-sm font-medium">{r.pair}</TD>
                    <TD>
                      <Badge variant={r.result === "win" ? "win" : "loss"}>
                        {r.result === "win" ? "Win" : "Loss"}
                      </Badge>
                    </TD>
                    <TD className="num text-right text-sm">{r.rrRatio}</TD>
                    <TD className="num text-right text-sm">{r.slAmount ?? "—"}</TD>
                    <TD className="num text-right text-sm">{r.tpAmount ?? "—"}</TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          aria-label="Edit backtest"
                          className="rounded p-1.5 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(r.id)}
                          aria-label="Delete backtest"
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

        {/* ── Backtesting analytics (separate from live trading) ────────── */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Winning vs Losing Backtests" hint="Backtesting data only." />
            <WinLossDonut wins={stats.wins} losses={stats.losses} />
          </div>
          <div className="card-surface p-4 sm:p-5">
            <SectionTitle title="Risk-to-Reward Distribution" hint="How your backtests split across R:R targets." />
            {stats.byRR.length === 0 ? (
              <EmptyState title="Nothing to plot" body="Add a backtest to see the R:R distribution." className="border-0 bg-transparent py-8" />
            ) : (
              <RrDistributionChart data={stats.byRR} />
            )}
          </div>
        </section>

        <section className="card-surface p-4 sm:p-5">
          <SectionTitle title="Performance by Trading Pair" hint="Backtesting win rate per instrument." />
          {pairRows.length === 0 ? (
            <EmptyState title="Nothing to plot" body="Add a backtest to compare instruments." className="border-0 bg-transparent py-8" />
          ) : (
            <PairBarChart data={pairRows} valueKey="winRate" valueLabel="Backtest win rate" />
          )}
        </section>

        <p className="text-center text-[11px] text-muted-foreground">
          Backtesting win rate = winning backtests ÷ total backtests × 100. These figures are never
          combined with your live trading statistics, and no profit or loss is inferred from the
          four stored fields.
        </p>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editId ? "Edit backtest" : "Add backtest"}
        description="Four categories only — pair, result, risk-to-reward ratio, and SL/TP amounts."
        className="max-w-lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="bt-form" disabled={saving}>
              {saving ? "Saving…" : editId ? "Save changes" : "Add backtest"}
            </Button>
          </>
        }
      >
        <form id="bt-form" onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="btpair">1 · Pair / instrument</Label>
            <Input
              id="btpair"
              list="bt-pairs"
              value={form.pair}
              onChange={(e) => setForm({ ...form, pair: e.target.value })}
              placeholder="XAUUSD"
              required
            />
            <datalist id="bt-pairs">
              {PAIRS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="space-y-2">
            <Label htmlFor="btresult">2 · Result</Label>
            <Select
              id="btresult"
              value={form.result}
              onChange={(e) => setForm({ ...form, result: e.target.value as "win" | "loss" })}
            >
              <option value="win">Win</option>
              <option value="loss">Loss</option>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="btrr">3 · Risk-to-reward ratio</Label>
            <Select
              id="btrr"
              value={form.rrRatio}
              onChange={(e) => setForm({ ...form, rrRatio: e.target.value as (typeof RR_OPTIONS)[number] })}
            >
              {RR_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label>4 · SL &amp; TP amount</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Input
                  id="btsl"
                  type="number"
                  step="any"
                  value={form.slAmount ?? ""}
                  onChange={(e) => setForm({ ...form, slAmount: numOrNull(e.target.value) })}
                  placeholder="Stop loss amount"
                  aria-label="Stop loss amount"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">Stop loss amount</p>
              </div>
              <div>
                <Input
                  id="bttp"
                  type="number"
                  step="any"
                  value={form.tpAmount ?? ""}
                  onChange={(e) => setForm({ ...form, tpAmount: numOrNull(e.target.value) })}
                  placeholder="Take profit amount"
                  aria-label="Take profit amount"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">Take profit amount</p>
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-loss-soft px-3 py-2 text-xs text-loss">
              {error}
            </p>
          )}
        </form>
      </Dialog>

      <Dialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete this backtest?"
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
              Delete backtest
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          The record will be removed from your backtesting journal. Your live trading records are
          not affected.
        </p>
      </Dialog>
    </AppShell>
  );
}
