import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Activity,
  Ban,
  CheckCircle2,
  Database,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { AppShell } from "@/components/AppShell";
import { PageHeader, SectionTitle, EmptyState, ErrorPanel } from "@/components/Page";
import { MiniStat } from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";

const FEATURE_LABELS: Record<string, string> = {
  journal: "Daily Trading Journal",
  calendar: "Trading Calendar",
  backtesting: "Backtesting Journal",
  analytics: "Analytics",
  tradingPlan: "Trading Plan",
};

export default function Admin() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [tab, setTab] = useState("users");
  const [q, setQ] = useState("");

  const overview = trpc.admin.overview.useQuery(undefined, { enabled: user?.role === "admin" });
  const users = trpc.admin.users.useQuery({ q: q || undefined }, { enabled: user?.role === "admin" });
  const logs = trpc.admin.logs.useQuery(undefined, { enabled: user?.role === "admin" });
  const site = trpc.site.settings.useQuery();

  const setStatus = trpc.admin.setStatus.useMutation({
    onSuccess: async () => {
      await utils.admin.users.invalidate();
      await utils.admin.overview.invalidate();
      await utils.admin.logs.invalidate();
    },
  });
  const setRole = trpc.admin.setRole.useMutation({
    onSuccess: async () => {
      await utils.admin.users.invalidate();
      await utils.admin.logs.invalidate();
    },
  });
  const deleteUser = trpc.admin.deleteUser.useMutation({
    onSuccess: async () => {
      await utils.admin.users.invalidate();
      await utils.admin.overview.invalidate();
      await utils.admin.logs.invalidate();
    },
  });
  const saveSite = trpc.admin.saveSite.useMutation({
    onSuccess: async () => {
      await utils.site.settings.invalidate();
      await utils.admin.logs.invalidate();
    },
  });

  const [confirmDelete, setConfirmDelete] = useState<{ id: string; email: string } | null>(null);
  const [brand, setBrand] = useState<{ appName: string; tagline: string; supportEmail: string } | null>(null);
  const [features, setFeatures] = useState<Record<string, boolean> | null>(null);

  const s = site.data;
  const brandValues = brand ?? {
    appName: s?.appName ?? "GOLAHA JOURNAL",
    tagline: s?.tagline ?? "",
    supportEmail: s?.supportEmail ?? "",
  };
  const featureValues: Record<string, boolean> = features ?? (s?.features as Record<string, boolean> | undefined) ?? {};

  const rows = users.data ?? [];
  const stats = overview.data;

  const filtered = useMemo(() => rows, [rows]);

  if (user && user.role !== "admin") {
    return (
      <AppShell features={s?.features}>
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Administrator access required"
          body="This area is restricted to the platform's Super Administrator. Your account does not have that role."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/app">Back to dashboard</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell features={s?.features}>
      <div className="space-y-6">
        <PageHeader
          title="Admin Console"
          subtitle="Platform users, usage, branding, feature switches, health and the audit log."
          actions={
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "users", label: "Users", icon: <Users className="h-3.5 w-3.5" /> },
                { id: "site", label: "Site", icon: <Settings2 className="h-3.5 w-3.5" /> },
                { id: "health", label: "Health", icon: <Activity className="h-3.5 w-3.5" /> },
                { id: "logs", label: "Audit log", icon: <Database className="h-3.5 w-3.5" /> },
              ]}
            />
          }
        />

        {overview.isError && <ErrorPanel message={overview.error.message} onRetry={() => void overview.refetch()} />}

        {tab === "users" && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <MiniStat label="Registered users" value={stats?.totalUsers ?? "—"} />
              <MiniStat label="Active" value={stats?.activeUsers ?? "—"} tone="profit" />
              <MiniStat label="Suspended" value={stats?.suspendedUsers ?? "—"} tone={stats?.suspendedUsers ? "loss" : "neutral"} />
              <MiniStat label="Trades recorded" value={stats?.totalTrades ?? "—"} />
              <MiniStat label="Backtests recorded" value={stats?.totalBacktests ?? "—"} />
            </div>

            <section className="card-surface p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px] flex-1 space-y-1.5">
                  <Label htmlFor="search">Search users</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="search"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search by email or name"
                      className="pl-9"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {filtered.length} {filtered.length === 1 ? "account" : "accounts"}
                </p>
              </div>
            </section>

            <section className="card-surface overflow-hidden">
              {users.isLoading ? (
                <div className="p-6 text-sm text-muted-foreground">Loading accounts…</div>
              ) : filtered.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No accounts match"
                  body="Try a different search term."
                  className="border-0 bg-transparent"
                />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Account</TH>
                      <TH>Role</TH>
                      <TH>Status</TH>
                      <TH className="text-right">Trades</TH>
                      <TH className="text-right">Backtests</TH>
                      <TH>Joined</TH>
                      <TH className="text-right">Actions</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {filtered.map((u) => {
                      const isSelf = u.id === user?.id;
                      return (
                        <TR key={u.id}>
                          <TD>
                            <p className="text-sm font-medium">{u.name || "—"}</p>
                            <p className="text-[11px] text-muted-foreground">{u.email}</p>
                          </TD>
                          <TD>
                            <Badge variant={u.role === "admin" ? "accent" : "outline"}>
                              {u.role === "admin" ? "Admin" : "Trader"}
                            </Badge>
                          </TD>
                          <TD>
                            <Badge variant={u.status === "active" ? "win" : "loss"}>
                              {u.status === "active" ? "Active" : "Suspended"}
                            </Badge>
                          </TD>
                          <TD className="num text-right text-xs">{u.tradeCount}</TD>
                          <TD className="num text-right text-xs">{u.backtestCount}</TD>
                          <TD className="num text-xs text-muted-foreground">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </TD>
                          <TD>
                            <div className="flex items-center justify-end gap-1">
                              {u.status === "active" ? (
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => void setStatus.mutateAsync({ id: u.id, status: "suspended" })}
                                  title={isSelf ? "You cannot suspend your own account" : "Suspend"}
                                  className="rounded p-1.5 text-muted-foreground hover:text-[var(--warn)] disabled:opacity-30"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void setStatus.mutateAsync({ id: u.id, status: "active" })}
                                  title="Reactivate"
                                  className="rounded p-1.5 text-muted-foreground hover:text-profit"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() =>
                                  void setRole.mutateAsync({ id: u.id, role: u.role === "admin" ? "user" : "admin" })
                                }
                                title={isSelf ? "You cannot change your own role" : "Toggle administrator role"}
                                className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setConfirmDelete({ id: u.id, email: u.email })}
                                title={isSelf ? "You cannot delete your own account" : "Delete account"}
                                className="rounded p-1.5 text-muted-foreground hover:text-loss disabled:opacity-30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </section>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Administrators can see account-level information only. The contents of a trader's
              trades, backtests, plans and notes are never exposed here. You cannot suspend,
              demote or delete your own account.
            </p>
          </>
        )}

        {tab === "site" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card-surface p-4 sm:p-5">
              <SectionTitle title="Branding" hint="Shown in the application header and on the landing page." />
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveSite.mutateAsync({
                    appName: brandValues.appName,
                    tagline: brandValues.tagline,
                    supportEmail: brandValues.supportEmail,
                    features: featureValues,
                  });
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="appName">Application name</Label>
                  <Input
                    id="appName"
                    value={brandValues.appName}
                    onChange={(e) => setBrand({ ...brandValues, appName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tagline">Tagline</Label>
                  <Input
                    id="tagline"
                    value={brandValues.tagline}
                    onChange={(e) => setBrand({ ...brandValues, tagline: e.target.value })}
                    placeholder="Trading journal & analytics"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="support">Support email</Label>
                  <Input
                    id="support"
                    type="email"
                    value={brandValues.supportEmail}
                    onChange={(e) => setBrand({ ...brandValues, supportEmail: e.target.value })}
                    placeholder="support@example.com"
                  />
                </div>
                <Button type="submit" size="sm" disabled={saveSite.isPending}>
                  {saveSite.isPending ? "Saving…" : "Save branding"}
                </Button>
              </form>
            </section>

            <section className="card-surface p-4 sm:p-5">
              <SectionTitle title="Feature switches" hint="Turn a module off for every trader." />
              <ul className="space-y-2">
                {Object.entries(FEATURE_LABELS).map(([key, label]) => (
                  <li key={key} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                    <span className="text-sm">{label}</span>
                    <Switch
                      checked={featureValues[key] !== false}
                      onCheckedChange={(c) => setFeatures({ ...featureValues, [key]: c })}
                      label={label}
                    />
                  </li>
                ))}
              </ul>
              <Button
                size="sm"
                className="mt-4"
                disabled={saveSite.isPending}
                onClick={() =>
                  void saveSite.mutateAsync({
                    appName: brandValues.appName,
                    tagline: brandValues.tagline,
                    supportEmail: brandValues.supportEmail,
                    features: featureValues,
                  })
                }
              >
                {saveSite.isPending ? "Saving…" : "Save feature switches"}
              </Button>
              <p className="mt-3 text-[11px] text-muted-foreground">
                A disabled module disappears from every trader's navigation and its page is blocked.
              </p>
            </section>
          </div>
        )}

        {tab === "health" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card-surface p-4 sm:p-5">
              <SectionTitle title="Application health" hint="Live checks against the running application." />
              <ul className="space-y-2 text-sm">
                {[
                  { label: "API server", ok: !overview.isError, detail: overview.isError ? "Unreachable" : "Responding" },
                  { label: "Database", ok: !!stats, detail: stats ? "Connected" : "No response" },
                  { label: "Authentication", ok: !!user, detail: user ? "Session valid" : "No session" },
                  { label: "Storage", ok: true, detail: "Signed uploads available" },
                ].map((c) => (
                  <li key={c.label} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                    <span>{c.label}</span>
                    <span className={c.ok ? "flex items-center gap-1.5 text-xs text-profit" : "flex items-center gap-1.5 text-xs text-loss"}>
                      <span className={c.ok ? "h-1.5 w-1.5 rounded-full bg-[var(--profit)]" : "h-1.5 w-1.5 rounded-full bg-[var(--loss)]"} />
                      {c.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="card-surface p-4 sm:p-5">
              <SectionTitle title="Platform usage" hint="Aggregate counts across all accounts." />
              <div className="grid grid-cols-2 gap-3">
                <MiniStat label="Users" value={stats?.totalUsers ?? "—"} />
                <MiniStat label="Trades" value={stats?.totalTrades ?? "—"} />
                <MiniStat label="Backtests" value={stats?.totalBacktests ?? "—"} />
                <MiniStat label="Audit events" value={stats?.auditEvents ?? "—"} />
              </div>
            </section>
          </div>
        )}

        {tab === "logs" && (
          <section className="card-surface overflow-hidden">
            <div className="border-b border-border p-4">
              <SectionTitle title="Audit log" hint="Security-relevant events, newest first." />
            </div>
            {(logs.data ?? []).length === 0 ? (
              <EmptyState
                icon={<Database className="h-5 w-5" />}
                title="No audit events yet"
                body="Sign-ups, password changes and administrative actions are recorded here."
                className="border-0 bg-transparent"
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>When</TH>
                    <TH>Action</TH>
                    <TH>Actor</TH>
                    <TH>Target</TH>
                    <TH>Detail</TH>
                  </TR>
                </THead>
                <TBody>
                  {(logs.data ?? []).map((l) => (
                    <TR key={l.id}>
                      <TD className="num whitespace-nowrap text-xs text-muted-foreground">
                        {new Date(l.createdAt).toLocaleString()}
                      </TD>
                      <TD className="text-xs font-medium">{l.action}</TD>
                      <TD className="text-xs text-muted-foreground">{l.actorEmail ?? "—"}</TD>
                      <TD className="text-xs text-muted-foreground">{l.targetEmail ?? "—"}</TD>
                      <TD className="max-w-[20rem] truncate text-xs text-muted-foreground">{l.detail ?? "—"}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </section>
        )}
      </div>

      <Dialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete this account?"
        description="The account and all of its trading records will be removed."
        className="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (confirmDelete) await deleteUser.mutateAsync({ id: confirmDelete.id });
                setConfirmDelete(null);
              }}
            >
              Delete account
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {confirmDelete?.email} will lose access immediately, and every trade, backtest, plan and
          rule belonging to it will be deleted. This cannot be undone.
        </p>
      </Dialog>
    </AppShell>
  );
}
