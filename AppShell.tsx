import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BarChart3,
  CalendarDays,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/_core/useAuth";
import { GolahaLogo } from "@/components/Brand";
import { useTheme } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  feature?: string;
}

const NAV: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: "/app/journal", label: "Daily Journal", icon: <NotebookPen className="h-4 w-4" />, feature: "journal" },
  { href: "/app/calendar", label: "Trading Calendar", icon: <CalendarDays className="h-4 w-4" />, feature: "calendar" },
  { href: "/app/backtesting", label: "Backtesting", icon: <FlaskConical className="h-4 w-4" />, feature: "backtesting" },
  { href: "/app/analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" />, feature: "analytics" },
  { href: "/app/plan", label: "Trading Plan", icon: <Target className="h-4 w-4" />, feature: "tradingPlan" },
  { href: "/app/settings", label: "Profile & Settings", icon: <Settings className="h-4 w-4" /> },
];

/**
 * Application shell: fixed sidebar on desktop, slide-over drawer on tablet and
 * mobile, sticky top bar with the theme switch and the account menu.
 */
export function AppShell({
  children,
  features,
}: {
  children: ReactNode;
  features?: Record<string, boolean>;
}) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  // Close the drawer whenever the route changes.
  useEffect(() => setOpen(false), [location]);

  const items = NAV.filter((n) => !n.feature || features?.[n.feature] !== false);
  const isAdmin = user?.role === "admin";

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label="Main">
      {items.map((item) => {
        const active = item.href === "/app" ? location === "/app" : location.startsWith(item.href);
        return (
          <Link
            key={item.href}
            to={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
              active
                ? "bg-secondary font-medium text-foreground"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            <span className={cn(active && "text-[var(--profit)]")}>{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
      {isAdmin && (
        <>
          <div className="my-2 h-px bg-border" />
          <Link
            to="/admin"
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
              location.startsWith("/admin")
                ? "bg-secondary font-medium text-foreground"
                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            <ShieldCheck className="h-4 w-4" />
            Admin Console
          </Link>
        </>
      )}
    </nav>
  );

  const footer = (
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2 flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--profit)]/15 text-[11px] font-semibold text-profit">
          {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{user?.name || "Trader"}</p>
          <p className="truncate text-[10px] text-muted-foreground">{user?.email}</p>
        </div>
      </div>
      <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => void logout()}>
        <LogOut className="h-4 w-4" /> Sign out
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center px-5">
          <Link to="/app" aria-label="GOLAHA JOURNAL dashboard">
            <GolahaLogo size={28} />
          </Link>
        </div>
        {nav}
        {footer}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-sidebar-border bg-sidebar animate-in-up">
            <div className="flex h-16 items-center justify-between px-5">
              <GolahaLogo size={26} />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-md p-1 text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="lg:hidden">
            <GolahaLogo size={24} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggle}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
