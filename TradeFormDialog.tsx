import { useEffect, useMemo, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useScreenshotUpload } from "@/lib/useUpload";
import { PAIRS, SESSIONS, SESSION_LABELS, toISODate, type SessionKey } from "@shared/journal";

export interface TradeFormValues {
  tradeDate: string;
  pair: string;
  direction: "buy" | "sell";
  entryPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  lotSize: number | null;
  riskPct: number | null;
  rrRatio: number | null;
  session: SessionKey;
  result: "win" | "loss" | "breakeven" | "open";
  pnl: number;
  screenshotUrl: string | null;
  notes: string | null;
  rulesFollowed: boolean;
}

const EMPTY: TradeFormValues = {
  tradeDate: toISODate(new Date()),
  pair: "XAUUSD",
  direction: "buy",
  entryPrice: null,
  stopLoss: null,
  takeProfit: null,
  lotSize: null,
  riskPct: null,
  rrRatio: null,
  session: "london",
  result: "open",
  pnl: 0,
  screenshotUrl: null,
  notes: null,
  rulesFollowed: true,
};

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Create / edit a daily journal entry. Every field of the journal is here, and
 * a trade can be saved as OPEN and closed later without losing anything else.
 */
export function TradeFormDialog({
  open,
  onClose,
  initial,
  tradeId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Partial<TradeFormValues>;
  tradeId?: string;
  onSaved?: () => void;
}) {
  const utils = trpc.useUtils();
  const create = trpc.trades.create.useMutation();
  const update = trpc.trades.update.useMutation();
  const { upload, busy: uploading, error: uploadError } = useScreenshotUpload();

  const [v, setV] = useState<TradeFormValues>({ ...EMPTY, ...initial });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset the form each time the dialog opens for a different record.
  useEffect(() => {
    if (open) {
      setV({ ...EMPTY, ...initial });
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tradeId]);

  const set = <K extends keyof TradeFormValues>(k: K, val: TradeFormValues[K]) =>
    setV((prev) => ({ ...prev, [k]: val }));

  // Auto-suggest R:R from entry / stop / target when all three are present.
  const suggestedRR = useMemo(() => {
    const { entryPrice: e, stopLoss: s, takeProfit: t, direction } = v;
    if (e == null || s == null || t == null) return null;
    const risk = direction === "buy" ? e - s : s - e;
    const reward = direction === "buy" ? t - e : e - t;
    if (risk <= 0 || reward <= 0) return null;
    return Math.round((reward / risk) * 100) / 100;
  }, [v.entryPrice, v.stopLoss, v.takeProfit, v.direction]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await upload(file);
    if (url) set("screenshotUrl", url);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!v.pair.trim()) {
      setError("Instrument is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = { ...v, pair: v.pair.trim().toUpperCase() };
      if (tradeId) await update.mutateAsync({ id: tradeId, ...payload });
      else await create.mutateAsync(payload);
      await utils.trades.list.invalidate();
      await utils.trades.stats.invalidate();
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the trade.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={tradeId ? "Edit trade" : "New trade"}
      description="Save it as open now and close it later — nothing else is lost when you edit."
      className="max-w-3xl"
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="trade-form" disabled={saving || uploading}>
            {saving ? "Saving…" : tradeId ? "Save changes" : "Save trade"}
          </Button>
        </>
      }
    >
      <form id="trade-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="tradeDate">Trading date</Label>
            <Input
              id="tradeDate"
              type="date"
              value={v.tradeDate}
              onChange={(e) => set("tradeDate", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pair">Pair / instrument</Label>
            <Input
              id="pair"
              list="pair-options"
              value={v.pair}
              onChange={(e) => set("pair", e.target.value)}
              placeholder="XAUUSD"
              required
            />
            <datalist id="pair-options">
              {PAIRS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label htmlFor="direction">Direction</Label>
            <Select id="direction" value={v.direction} onChange={(e) => set("direction", e.target.value as "buy" | "sell")}>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="entryPrice">Entry price</Label>
            <Input
              id="entryPrice"
              type="number"
              step="any"
              value={v.entryPrice ?? ""}
              onChange={(e) => set("entryPrice", numOrNull(e.target.value))}
              placeholder="0.00000"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stopLoss">Stop loss</Label>
            <Input
              id="stopLoss"
              type="number"
              step="any"
              value={v.stopLoss ?? ""}
              onChange={(e) => set("stopLoss", numOrNull(e.target.value))}
              placeholder="0.00000"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="takeProfit">Take profit</Label>
            <Input
              id="takeProfit"
              type="number"
              step="any"
              value={v.takeProfit ?? ""}
              onChange={(e) => set("takeProfit", numOrNull(e.target.value))}
              placeholder="0.00000"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="lotSize">Lot size</Label>
            <Input
              id="lotSize"
              type="number"
              step="any"
              value={v.lotSize ?? ""}
              onChange={(e) => set("lotSize", numOrNull(e.target.value))}
              placeholder="0.10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="riskPct">Risk %</Label>
            <Input
              id="riskPct"
              type="number"
              step="any"
              value={v.riskPct ?? ""}
              onChange={(e) => set("riskPct", numOrNull(e.target.value))}
              placeholder="1"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rrRatio">Risk-to-reward ratio</Label>
            <Input
              id="rrRatio"
              type="number"
              step="any"
              value={v.rrRatio ?? ""}
              onChange={(e) => set("rrRatio", numOrNull(e.target.value))}
              placeholder="2"
            />
            {suggestedRR != null && v.rrRatio == null && (
              <button
                type="button"
                onClick={() => set("rrRatio", suggestedRR)}
                className="text-[11px] text-[var(--profit)] underline underline-offset-4"
              >
                Use 1:{suggestedRR.toFixed(2)} from entry / SL / TP
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="session">Trading session</Label>
            <Select id="session" value={v.session} onChange={(e) => set("session", e.target.value as SessionKey)}>
              {SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {SESSION_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="result">Trade result</Label>
            <Select
              id="result"
              value={v.result}
              onChange={(e) => set("result", e.target.value as TradeFormValues["result"])}
            >
              <option value="open">Open (not closed yet)</option>
              <option value="win">Win</option>
              <option value="loss">Loss</option>
              <option value="breakeven">Breakeven</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pnl">Profit / loss</Label>
            <Input
              id="pnl"
              type="number"
              step="any"
              value={v.pnl}
              onChange={(e) => set("pnl", Number(e.target.value) || 0)}
              disabled={v.result === "open"}
            />
            {v.result === "open" && (
              <p className="text-[11px] text-muted-foreground">Open trades are excluded from every statistic.</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Trade notes</Label>
          <Textarea
            id="notes"
            value={v.notes ?? ""}
            onChange={(e) => set("notes", e.target.value || null)}
            placeholder="Setup, confluence, what you did well, what to fix…"
            rows={3}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Trade screenshot</Label>
            {v.screenshotUrl ? (
              <div className="relative overflow-hidden rounded-lg border border-border">
                <img src={v.screenshotUrl} alt="Trade screenshot" className="max-h-40 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => set("screenshotUrl", null)}
                  aria-label="Remove screenshot"
                  className="absolute right-2 top-2 rounded-md bg-black/70 p-1 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-xs text-muted-foreground transition-colors hover:border-[var(--profit)]/50 hover:text-foreground">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {uploading ? "Uploading…" : "Attach a chart screenshot (PNG, JPEG, WebP)"}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="hidden" onChange={onFile} />
              </label>
            )}
            {uploadError && <p className="text-[11px] text-loss">{uploadError}</p>}
          </div>
          <div className="space-y-2">
            <Label>Trading rules followed</Label>
            <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
              <Switch
                checked={v.rulesFollowed}
                onCheckedChange={(c) => set("rulesFollowed", c)}
                label="Trading rules followed"
              />
              <span className="text-sm">{v.rulesFollowed ? "Yes — I followed my plan" : "No — I broke a rule"}</span>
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
  );
}
