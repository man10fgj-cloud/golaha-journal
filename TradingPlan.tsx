import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Save, Target, Trash2 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog } from "@/components/ui/dialog";
import { SESSIONS, SESSION_LABELS, toISODate } from "@shared/journal";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const DEFAULT_CHECKLIST = [
  "Reviewed the economic calendar",
  "Marked key support and resistance levels",
  "Checked the higher-timeframe bias",
  "Confirmed my risk per trade",
  "Slept well and I am calm",
];

export default function TradingPlan() {
  const utils = trpc.useUtils();
  const site = trpc.site.settings.useQuery();
  const plan = trpc.plan.get.useQuery();
  const rules = trpc.rules.list.useQuery();
  const settings = trpc.settings.get.useQuery();

  const savePlan = trpc.plan.save.useMutation({
    onSuccess: async () => {
      await utils.plan.get.invalidate();
    },
  });
  const createRule = trpc.rules.create.useMutation({
    onSuccess: async () => {
      await utils.rules.list.invalidate();
    },
  });
  const updateRule = trpc.rules.update.useMutation({
    onSuccess: async () => {
      await utils.rules.list.invalidate();
    },
  });
  const removeRule = trpc.rules.remove.useMutation({
    onSuccess: async () => {
      await utils.rules.list.invalidate();
    },
  });

  const [objectives, setObjectives] = useState("");
  const [pairs, setPairs] = useState("");
  const [session, setSession] = useState("london");
  const [riskLimit, setRiskLimit] = useState("");
  const [checklist, setChecklist] = useState<{ text: string; done: boolean }[]>([]);
  const [week, setWeek] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  // Hydrate the form from the stored plan once it arrives.
  useEffect(() => {
    const p = plan.data;
    if (!p) return;
    setObjectives(p.objectives ?? "");
    setPairs(p.expectedPairs ?? "");
    setSession(p.session ?? "london");
    setRiskLimit(p.riskLimit ?? "");
    setChecklist(
      p.checklist && p.checklist.length > 0
        ? p.checklist.map((c) => ({ text: c.label, done: c.done }))
        : DEFAULT_CHECKLIST.map((text) => ({ text, done: false })),
    );
    setWeek(p.weekPlan ?? {});
  }, [plan.data]);

  const [newRule, setNewRule] = useState("");
  const [ruleDialog, setRuleDialog] = useState<{ id: string; text: string } | null>(null);

  const risk = settings.data;
  const doneCount = checklist.filter((c) => c.done).length;

  const today = toISODate(new Date());
  const todayName = useMemo(
    () => new Date().toLocaleDateString("en-US", { weekday: "long" }),
    [],
  );

  async function onSave() {
    await savePlan.mutateAsync({
      objectives: objectives || null,
      expectedPairs: pairs || null,
      session,
      riskLimit: riskLimit || null,
      checklist,
      weekPlan: week,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Trading Plan"
          subtitle="Your objectives, your week, your rules and your risk limits — written down before the market opens."
          actions={
            <Button size="sm" onClick={onSave} disabled={savePlan.isPending}>
              {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {savePlan.isPending ? "Saving…" : saved ? "Saved" : "Save plan"}
            </Button>
          }
        />

        {/* ── Daily plan ────────────────────────────────────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle
            title="Daily Trading Plan"
            hint={`Today is ${todayName}, ${today}.`}
            right={
              <span className="num text-xs text-muted-foreground">
                {doneCount}/{checklist.length} prepared
              </span>
            }
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="objectives">Daily objectives</Label>
                <Textarea
                  id="objectives"
                  value={objectives}
                  onChange={(e) => setObjectives(e.target.value)}
                  placeholder="What does a good day look like? e.g. Take only A+ setups, maximum two trades, no revenge trading."
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pairs">Expected trading pairs</Label>
                <Input
                  id="pairs"
                  value={pairs}
                  onChange={(e) => setPairs(e.target.value)}
                  placeholder="XAUUSD, EURUSD, GBPUSD"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="psession">Trading session</Label>
                  <Select id="psession" value={session} onChange={(e) => setSession(e.target.value)}>
                    {SESSIONS.map((s) => (
                      <option key={s} value={s}>
                        {SESSION_LABELS[s]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="risklimit">Risk limit for the day</Label>
                  <Input
                    id="risklimit"
                    value={riskLimit}
                    onChange={(e) => setRiskLimit(e.target.value)}
                    placeholder="e.g. 2% total, stop after 2 losses"
                  />
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Daily preparation checklist
              </p>
              <ul className="space-y-1.5">
                {checklist.map((item, i) => (
                  <li
                    key={`${item.text}-${i}`}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-card/60 px-3 py-2"
                  >
                    <Switch
                      checked={item.done}
                      onCheckedChange={(c) =>
                        setChecklist((prev) => prev.map((x, j) => (j === i ? { ...x, done: c } : x)))
                      }
                      label={item.text}
                    />
                    <span className={item.done ? "text-xs text-muted-foreground line-through" : "text-xs"}>
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <Input
                  placeholder="Add a checklist item"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const val = (e.target as HTMLInputElement).value.trim();
                      if (val) {
                        setChecklist((prev) => [...prev, { text: val, done: false }]);
                        (e.target as HTMLInputElement).value = "";
                      }
                    }
                  }}
                  aria-label="Add a checklist item"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setChecklist((prev) => [...prev, { text: "New preparation step", done: false }])}
                >
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* ── Weekly plan ───────────────────────────────────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle title="Weekly Trading Plan" hint="Monday to Friday — what you intend to do each day." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {WEEKDAYS.map((d) => (
              <div key={d} className="space-y-1.5">
                <Label htmlFor={`day-${d}`} className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {d}
                </Label>
                <Textarea
                  id={`day-${d}`}
                  value={week[d] ?? ""}
                  onChange={(e) => setWeek({ ...week, [d]: e.target.value })}
                  placeholder={`${d} focus…`}
                  rows={4}
                  className="text-xs"
                />
              </div>
            ))}
          </div>
        </section>

        {/* ── Trading rules ─────────────────────────────────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle title="Trading Rules" hint="The rules you hold yourself to. Add, edit and remove your own." />
          <div className="mb-3 flex gap-2">
            <Input
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              placeholder="e.g. Never risk more than 1% on a single trade"
              aria-label="New trading rule"
            />
            <Button
              size="sm"
              disabled={!newRule.trim() || createRule.isPending}
              onClick={async () => {
                await createRule.mutateAsync({ text: newRule.trim() });
                setNewRule("");
              }}
            >
              <Plus className="h-4 w-4" /> Add rule
            </Button>
          </div>
          {(rules.data ?? []).length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No trading rules yet"
              body="Write down the three or four rules that keep you out of trouble. They appear here every time you open your plan."
              className="border-0 bg-transparent py-8"
            />
          ) : (
            <ul className="divide-y divide-border">
              {(rules.data ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className={r.active ? "text-sm" : "text-sm text-muted-foreground line-through"}>{r.title}</span>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={r.active}
                      onCheckedChange={(c) => void updateRule.mutateAsync({ id: r.id, active: c })}
                      label={`Rule active: ${r.title}`}
                    />
                    <button
                      type="button"
                      onClick={() => setRuleDialog({ id: r.id, text: r.title })}
                      className="rounded p-1.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeRule.mutateAsync({ id: r.id })}
                      aria-label="Delete rule"
                      className="rounded p-1.5 text-muted-foreground hover:text-loss"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── Risk management ───────────────────────────────────────────── */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle
            title="Risk Management"
            hint="Your own limits. These are settings, not automatic trading instructions."
          />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <MiniStat label="Max daily risk" value={risk?.maxDailyRiskPct != null ? `${risk.maxDailyRiskPct}%` : "—"} />
            <MiniStat label="Risk per trade" value={risk?.riskPerTradePct != null ? `${risk.riskPerTradePct}%` : "—"} />
            <MiniStat label="Max daily trades" value={risk?.maxDailyTrades ?? "—"} />
            <MiniStat label="Daily loss limit" value={risk?.dailyLossLimit != null ? `${risk.dailyLossLimit}` : "—"} />
            <MiniStat label="Weekly objective" value={risk?.weeklyObjective ?? "—"} />
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Change these in{" "}
            <a href="/app/settings" className="underline underline-offset-4">
              Profile &amp; Settings → Trading settings
            </a>
            .
          </p>
        </section>
      </div>

      <Dialog
        open={ruleDialog !== null}
        onClose={() => setRuleDialog(null)}
        title="Edit rule"
        className="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRuleDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (ruleDialog) await updateRule.mutateAsync({ id: ruleDialog.id, text: ruleDialog.text });
                setRuleDialog(null);
              }}
            >
              Save rule
            </Button>
          </>
        }
      >
        <Input
          value={ruleDialog?.text ?? ""}
          onChange={(e) => setRuleDialog((prev) => (prev ? { ...prev, text: e.target.value } : prev))}
          aria-label="Rule text"
        />
      </Dialog>
    </AppShell>
  );
}
