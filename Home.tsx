import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  LayoutDashboard,
  Lock,
  NotebookPen,
  ShieldCheck,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GolahaLogo, GolahaMark } from "@/components/Brand";
import { useAuth } from "@/_core/useAuth";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: <NotebookPen className="h-5 w-5" />,
    title: "Trading Journal",
    body: "Log every trade with entry, stop, target, lot size, risk %, R:R, session, screenshot and notes. Save a trade as open and close it later — nothing is lost when you edit.",
  },
  {
    icon: <CalendarDays className="h-5 w-5" />,
    title: "Trading Calendar",
    body: "A Monday-to-Sunday month view of your P&L. Winning days green, losing days red, no-trade days neutral. Click any date to read that day's trades.",
  },
  {
    icon: <BarChart3 className="h-5 w-5" />,
    title: "Performance Analytics",
    body: "Daily win rate, daily P&L, trade count, wins vs losses, performance over time, and breakdowns by instrument and by session — all from your own journal.",
  },
  {
    icon: <FlaskConical className="h-5 w-5" />,
    title: "Backtesting Journal",
    body: "Deliberately minimal: instrument, result, risk-to-reward ratio, and SL/TP amounts. Four fields, a clean list, and an automatic backtest win rate.",
  },
  {
    icon: <Target className="h-5 w-5" />,
    title: "Trading Plan",
    body: "A daily plan with objectives and a preparation checklist, a Monday-to-Friday weekly schedule, your own trading rules, and configurable risk limits.",
  },
  {
    icon: <LayoutDashboard className="h-5 w-5" />,
    title: "Personal Dashboard",
    body: "Eight headline metrics — closed trades, wins, losses, win rate, net P&L, average R:R, average daily performance and your best day — computed live.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Create your account",
    body: "Sign up with an email and password. Your journal is private to you from the first second — no shared workspace, no public profile.",
  },
  {
    n: "02",
    title: "Log your trades",
    body: "Record each trade as you take it, or enter the week in one sitting. Open trades stay open until you close them with a result.",
  },
  {
    n: "03",
    title: "Read the numbers",
    body: "The dashboard, calendar and analytics recompute on every change. No manual tallying, no spreadsheet formulas to break.",
  },
  {
    n: "04",
    title: "Fix what the data shows",
    body: "See which instrument and which session actually pay you, whether you follow your own rules, and where your risk limits get breached.",
  },
];

const FAQ = [
  {
    q: "Is my trading data private?",
    a: "Yes. Every record is tied to your account and every database query is filtered by your user id. No other user — and no other trader's session — can read, edit or delete your trades, backtests, plans or settings.",
  },
  {
    q: "How is the win rate calculated?",
    a: "Daily win rate = winning closed trades ÷ total closed trades × 100. Backtesting win rate = winning backtests ÷ total backtests × 100. Open trades and records without a result are excluded, and a zero-trade account shows 0% rather than an error.",
  },
  {
    q: "Are backtesting results mixed with my live trading?",
    a: "Never. The Backtesting Journal is a separate table with its own statistics and its own charts. The two are never combined into one number.",
  },
  {
    q: "Do you show profit figures for backtests?",
    a: "No. The backtesting journal stores only four things — instrument, result, risk-to-reward ratio and SL/TP amounts — so only metrics that can be derived honestly from those fields are shown. No profit or loss is invented.",
  },
  {
    q: "Can I export my records?",
    a: "Yes. Profile & Settings exports your daily trades and your backtests as CSV files you can open in any spreadsheet.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. The interface is responsive from a small phone up to a wide desktop, and it can be installed to your home screen as an app.",
  },
];

export default function Home() {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background">
      {/* ── Nav ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="GOLAHA JOURNAL home">
            <GolahaLogo size={28} />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex" aria-label="Sections">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
            <a href="#security" className="transition-colors hover:text-foreground">Security</a>
            <a href="#faq" className="transition-colors hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild size="sm">
                <Link to="/app">
                  Open journal <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-[0.35]" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--profit) 0%, transparent 65%)" }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
            <div className="animate-in-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--profit)]" />
                Trading journal &amp; analytics
              </span>
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                Your trading,{" "}
                <span className="text-profit">measured honestly.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
                GOLAHA JOURNAL is a private trading journal and analytics workspace. Record every
                trade, keep a separate backtesting log, plan your week, and read the numbers that
                actually come out of your own records — not a template's.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="glow-green">
                  <Link to={user ? "/app" : "/register"}>
                    {user ? "Open your journal" : "Get Started — it's free"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to={user ? "/app" : "/login"}>Sign In</Link>
                </Button>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
                {["Private by default", "No broker connection needed", "Works on phone & desktop"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--profit)]" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Dashboard preview — a real rendering of the product's layout */}
            <div className="animate-in-up" style={{ animationDelay: "120ms" }}>
              <DashboardPreview />
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────────── */}
      <section id="features" className="border-b border-border py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--profit)]">Features</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Everything a serious trader journals — and nothing that gets in the way
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Six focused modules. Each one is built, wired to the database and tested — there is no
              "coming soon" on this page.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="card-surface group p-5 transition-colors hover:border-[var(--profit)]/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  {f.icon}
                </div>
                <h3 className="mt-4 text-sm font-semibold">{f.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────────── */}
      <section id="how" className="border-b border-border py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--profit)]">How it works</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Four steps, then it runs itself</h2>
          </div>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="card-surface relative p-5">
                <span className="num text-2xl font-bold text-[var(--profit)]/35">{s.n}</span>
                <h3 className="mt-3 text-sm font-semibold">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Privacy & security ──────────────────────────────────────────── */}
      <section id="security" className="border-b border-border py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--profit)]">
                Privacy &amp; security
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Your records are yours alone
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                A trading journal is a record of your decisions and your money. It is treated that
                way: private by default, scoped to your account at the database level, and never
                shared with another trader.
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/privacy">Read the privacy policy</Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: <Lock className="h-4 w-4" />,
                  title: "Owner-scoped queries",
                  body: "Every read and write is filtered by your authenticated user id. There is no endpoint that returns another account's rows.",
                },
                {
                  icon: <ShieldCheck className="h-4 w-4" />,
                  title: "Hashed passwords",
                  body: "Passwords are stored as bcrypt hashes. Nobody — including the administrator — can read them back.",
                },
                {
                  icon: <TrendingUp className="h-4 w-4" />,
                  title: "Role-based admin",
                  body: "Administrator rights live in the database, are re-checked on every request, and cannot be granted from the interface.",
                },
                {
                  icon: <CheckCircle2 className="h-4 w-4" />,
                  title: "Audit trail",
                  body: "Sign-ups, password changes and every administrative action are written to an audit log with the actor and timestamp.",
                },
              ].map((c) => (
                <div key={c.title} className="card-surface p-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    {c.icon}
                  </div>
                  <h3 className="mt-3 text-sm font-semibold">{c.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{c.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────────────────── */}
      <section id="faq" className="border-b border-border py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--profit)]">FAQ</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Questions traders ask first</h2>
          <div className="mt-10 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {FAQ.map((item, i) => {
              const open = openFaq === i;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-secondary/40"
                  >
                    <span className="text-sm font-medium">{item.q}</span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                  </button>
                  {open && (
                    <p className="animate-fade px-5 pb-5 text-xs leading-relaxed text-muted-foreground">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────────────────── */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="card-surface relative overflow-hidden p-8 text-center sm:p-12">
            <div
              className="pointer-events-none absolute -bottom-32 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full opacity-20 blur-3xl"
              style={{ background: "radial-gradient(circle, var(--profit) 0%, transparent 70%)" }}
              aria-hidden="true"
            />
            <div className="relative">
              <GolahaMark size={44} className="mx-auto" />
              <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
                Start journaling today
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Create an account and log your first trade in under a minute. Your data stays yours.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" className="glow-green">
                  <Link to={user ? "/app" : "/register"}>
                    {user ? "Open your journal" : "Get Started"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to={user ? "/app" : "/login"}>Sign In</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className="border-t border-border py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xs">
              <GolahaLogo size={26} />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                A private trading journal and analytics workspace for traders who want the truth
                about their own numbers.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-3">
              <div>
                <p className="font-semibold text-foreground">Product</p>
                <ul className="mt-3 space-y-2 text-muted-foreground">
                  <li><a href="#features" className="hover:text-foreground">Features</a></li>
                  <li><a href="#how" className="hover:text-foreground">How it works</a></li>
                  <li><a href="#faq" className="hover:text-foreground">FAQ</a></li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-foreground">Account</p>
                <ul className="mt-3 space-y-2 text-muted-foreground">
                  <li><Link to="/register" className="hover:text-foreground">Get Started</Link></li>
                  <li><Link to="/login" className="hover:text-foreground">Sign In</Link></li>
                  <li><Link to="/app" className="hover:text-foreground">Dashboard</Link></li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-foreground">Legal</p>
                <ul className="mt-3 space-y-2 text-muted-foreground">
                  <li><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} GOLAHA JOURNAL. All rights reserved.</p>
            <p>
              Trading involves risk. GOLAHA JOURNAL is a record-keeping tool and does not provide
              investment advice.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * A faithful miniature of the real dashboard layout — the same cards, calendar
 * grid and chart shapes the signed-in app renders. It is a static illustration
 * of the interface, not live account data.
 */
function DashboardPreview() {
  const bars = [38, 62, 45, 78, 55, 88, 70];
  return (
    <div className="card-surface overflow-hidden p-3 shadow-2xl">
      <div className="flex items-center justify-between px-2 pb-3">
        <div className="flex items-center gap-2">
          <GolahaMark size={20} />
          <span className="text-[11px] font-semibold tracking-tight">Dashboard</span>
        </div>
        <div className="flex gap-1">
          <span className="h-2 w-2 rounded-full bg-[var(--loss)]/60" />
          <span className="h-2 w-2 rounded-full bg-[var(--warn)]/60" />
          <span className="h-2 w-2 rounded-full bg-[var(--profit)]/60" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[
          { l: "Closed", v: "128" },
          { l: "Win rate", v: "61.7%" },
          { l: "Net P&L", v: "+4,820" },
          { l: "Avg R:R", v: "1:2.4" },
        ].map((c) => (
          <div key={c.l} className="rounded-lg border border-border bg-background/60 p-2">
            <p className="text-[8px] uppercase tracking-wider text-muted-foreground">{c.l}</p>
            <p className="num mt-1 text-[11px] font-semibold">{c.v}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2">
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <p className="text-[8px] uppercase tracking-wider text-muted-foreground">Performance over time</p>
          <div className="mt-3 flex h-24 items-end gap-1.5">
            {bars.map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-[3px]"
                style={{
                  height: `${h}%`,
                  background: i === 5 ? "var(--profit)" : "color-mix(in srgb, var(--profit) 45%, transparent)",
                }}
              />
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <p className="text-[8px] uppercase tracking-wider text-muted-foreground">Win / loss</p>
          <div className="mt-3 flex items-center justify-center">
            <div
              className="relative h-20 w-20 rounded-full"
              style={{
                background:
                  "conic-gradient(var(--profit) 0 62%, var(--loss) 62% 100%)",
              }}
            >
              <div className="absolute inset-[9px] flex flex-col items-center justify-center rounded-full bg-background">
                <span className="num text-[11px] font-semibold">62%</span>
                <span className="text-[7px] uppercase tracking-wider text-muted-foreground">Win</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-2 rounded-lg border border-border bg-background/60 p-3">
        <p className="text-[8px] uppercase tracking-wider text-muted-foreground">Trading calendar</p>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: 21 }).map((_, i) => {
            const tone = [0, 1, 3, 4, 6, 8, 9, 11, 12, 14, 15, 17, 18, 20].includes(i)
              ? i % 3 === 0
                ? "loss"
                : "profit"
              : "none";
            return (
              <div
                key={i}
                className={cn(
                  "h-4 rounded-[3px] border border-border",
                  tone === "profit" && "bg-[color-mix(in_srgb,var(--profit)_28%,transparent)]",
                  tone === "loss" && "bg-[color-mix(in_srgb,var(--loss)_28%,transparent)]",
                  tone === "none" && "bg-secondary/40",
                )}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
