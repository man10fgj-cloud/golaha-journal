import { useEffect, useState } from "react";
import { Download, KeyRound, Moon, Palette, Save, Sun, User } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle } from "@/components/Page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/components/ThemeProvider";
import { CURRENCIES } from "@shared/journal";

export default function Settings() {
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const site = trpc.site.settings.useQuery();
  const settings = trpc.settings.get.useQuery();
  const trades = trpc.trades.list.useQuery();
  const backtests = trpc.backtests.list.useQuery();
  const updateProfile = trpc.profile.update.useMutation();
  const changePassword = trpc.profile.changePassword.useMutation();
  const saveSettings = trpc.settings.save.useMutation({
    onSuccess: async () => {
      await utils.settings.get.invalidate();
    },
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currency, setCurrency] = useState("USD");
  const [maxDailyRiskPct, setMaxDailyRiskPct] = useState("");
  const [riskPerTradePct, setRiskPerTradePct] = useState("");
  const [maxDailyTrades, setMaxDailyTrades] = useState("");
  const [dailyLossLimit, setDailyLossLimit] = useState("");
  const [weeklyObjective, setWeeklyObjective] = useState("");
  const [settingsMsg, setSettingsMsg] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setEmail(user.email ?? "");
    }
  }, [user]);

  useEffect(() => {
    const s = settings.data;
    if (!s) return;
    setCurrency(s.currency ?? "USD");
    setMaxDailyRiskPct(s.maxDailyRiskPct != null ? String(s.maxDailyRiskPct) : "");
    setRiskPerTradePct(s.riskPerTradePct != null ? String(s.riskPerTradePct) : "");
    setMaxDailyTrades(s.maxDailyTrades != null ? String(s.maxDailyTrades) : "");
    setDailyLossLimit(s.dailyLossLimit != null ? String(s.dailyLossLimit) : "");
    setWeeklyObjective(s.weeklyObjective ?? "");
  }, [settings.data]);

  async function onProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await updateProfile.mutateAsync({ name: name.trim() || null, email: email.trim() });
      await utils.auth.me.invalidate();
      setProfileMsg({ ok: true, text: "Profile updated." });
    } catch (err) {
      setProfileMsg({ ok: false, text: err instanceof Error ? err.message : "Could not update your profile." });
    }
  }

  async function onPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (next.length < 8) {
      setPwMsg({ ok: false, text: "The new password must be at least 8 characters." });
      return;
    }
    if (next !== confirm) {
      setPwMsg({ ok: false, text: "The two new passwords do not match." });
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setPwMsg({ ok: true, text: "Password changed." });
    } catch (err) {
      setPwMsg({ ok: false, text: err instanceof Error ? err.message : "Could not change your password." });
    }
  }

  async function onSettings(e: React.FormEvent) {
    e.preventDefault();
    await saveSettings.mutateAsync({
      currency,
      ...(maxDailyRiskPct.trim() !== "" ? { maxDailyRiskPct: Number(maxDailyRiskPct) } : {}),
      ...(riskPerTradePct.trim() !== "" ? { riskPerTradePct: Number(riskPerTradePct) } : {}),
      ...(maxDailyTrades.trim() !== "" ? { maxDailyTrades: Number(maxDailyTrades) } : {}),
      ...(dailyLossLimit.trim() !== "" ? { dailyLossLimit: Number(dailyLossLimit) } : {}),
      weeklyObjective: weeklyObjective || "",
    });
    setSettingsMsg(true);
    window.setTimeout(() => setSettingsMsg(false), 2200);
  }

  function downloadCsv(kind: "trades" | "backtests") {
    const rows =
      kind === "trades"
        ? (trades.data ?? []).map((t) => ({
            date: t.tradeDate,
            pair: t.pair,
            direction: t.direction,
            entry: t.entryPrice ?? "",
            stop_loss: t.stopLoss ?? "",
            take_profit: t.takeProfit ?? "",
            lot_size: t.lotSize ?? "",
            risk_pct: t.riskPct ?? "",
            rr_ratio: t.rrRatio ?? "",
            session: t.session,
            result: t.result,
            pnl: t.pnl,
            rules_followed: t.rulesFollowed ? "yes" : "no",
            notes: t.notes ?? "",
          }))
        : (backtests.data ?? []).map((b) => ({
            pair: b.pair,
            result: b.result,
            risk_to_reward: b.rrRatio,
            sl_amount: b.slAmount,
            tp_amount: b.tpAmount,
          }));

    if (rows.length === 0) {
      setExportMsg("There is nothing to export yet.");
      window.setTimeout(() => setExportMsg(null), 2600);
      return;
    }

    const header = Object.keys(rows[0]);
    const escape = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [header.join(","), ...rows.map((r) => header.map((h) => escape((r as Record<string, unknown>)[h])).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `golaha-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportMsg(`Exported ${rows.length} ${kind === "trades" ? "trades" : "backtests"}.`);
    window.setTimeout(() => setExportMsg(null), 2600);
  }

  return (
    <AppShell features={site.data?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Profile &amp; Settings"
          subtitle="Your account, your appearance, your trading preferences and your data."
        />

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Profile */}
          <section className="card-surface p-4 sm:p-5">
            <SectionTitle title="Profile" hint="Your name and the email you sign in with." />
            <form onSubmit={onProfile} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pname">Name</Label>
                <Input id="pname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pemail">Email</Label>
                <Input id="pemail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={user?.role === "admin" ? "accent" : "outline"}>
                  {user?.role === "admin" ? "Super Administrator" : "Trader"}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}
                </span>
              </div>
              {profileMsg && (
                <p className={profileMsg.ok ? "text-xs text-profit" : "text-xs text-loss"}>{profileMsg.text}</p>
              )}
              <Button type="submit" size="sm" disabled={updateProfile.isPending}>
                <User className="h-4 w-4" /> {updateProfile.isPending ? "Saving…" : "Save profile"}
              </Button>
            </form>
          </section>

          {/* Password */}
          <section className="card-surface p-4 sm:p-5">
            <SectionTitle title="Change password" hint="You will stay signed in on this device." />
            <form onSubmit={onPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cur">Current password</Label>
                <Input id="cur" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new">New password</Label>
                <Input id="new" type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conf">Confirm new password</Label>
                <Input id="conf" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
              </div>
              {pwMsg && <p className={pwMsg.ok ? "text-xs text-profit" : "text-xs text-loss"}>{pwMsg.text}</p>}
              <Button type="submit" size="sm" disabled={changePassword.isPending}>
                <KeyRound className="h-4 w-4" /> {changePassword.isPending ? "Changing…" : "Change password"}
              </Button>
            </form>
          </section>

          {/* Appearance */}
          <section className="card-surface p-4 sm:p-5">
            <SectionTitle title="Appearance" hint="The theme is remembered on this device." />
            <div className="grid grid-cols-2 gap-3">
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  aria-pressed={theme === t}
                  className={
                    theme === t
                      ? "flex items-center gap-2 rounded-lg border border-[var(--profit)]/60 bg-[color-mix(in_srgb,var(--profit)_8%,transparent)] px-3 py-3 text-sm font-medium"
                      : "flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground hover:text-foreground"
                  }
                >
                  {t === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                  {t === "dark" ? "Dark" : "Light"}
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Palette className="h-3.5 w-3.5" /> Both themes use the same GOLAHA JOURNAL palette.
            </p>
          </section>

          {/* Export */}
          <section className="card-surface p-4 sm:p-5">
            <SectionTitle title="Export your data" hint="CSV files you can open in any spreadsheet." />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => downloadCsv("trades")}>
                <Download className="h-4 w-4" /> Daily trades CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadCsv("backtests")}>
                <Download className="h-4 w-4" /> Backtests CSV
              </Button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              The export contains only your own records. Screenshots are not included in the CSV.
            </p>
            {exportMsg && <p className="mt-2 text-xs text-profit">{exportMsg}</p>}
          </section>
        </div>

        {/* Trading settings */}
        <section className="card-surface p-4 sm:p-5">
          <SectionTitle
            title="Trading settings"
            hint="Your own risk limits and display currency. These are settings, not automatic trading instructions."
          />
          <form onSubmit={onSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="currency">Display currency</Label>
                <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mdr">Maximum daily risk (%)</Label>
                <Input id="mdr" type="number" step="any" value={maxDailyRiskPct} onChange={(e) => setMaxDailyRiskPct(e.target.value)} placeholder="3" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rpt">Risk per trade (%)</Label>
                <Input id="rpt" type="number" step="any" value={riskPerTradePct} onChange={(e) => setRiskPerTradePct(e.target.value)} placeholder="1" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mdt">Maximum daily trades</Label>
                <Input id="mdt" type="number" step="1" value={maxDailyTrades} onChange={(e) => setMaxDailyTrades(e.target.value)} placeholder="3" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dll">Daily loss limit</Label>
                <Input id="dll" type="number" step="any" value={dailyLossLimit} onChange={(e) => setDailyLossLimit(e.target.value)} placeholder="200" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wo">Weekly objective</Label>
                <Input id="wo" value={weeklyObjective} onChange={(e) => setWeeklyObjective(e.target.value)} placeholder="e.g. +5R, no rule breaks" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" size="sm" disabled={saveSettings.isPending}>
                <Save className="h-4 w-4" /> {saveSettings.isPending ? "Saving…" : "Save settings"}
              </Button>
              {settingsMsg && <span className="text-xs text-profit">Settings saved.</span>}
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
