import { Route, Switch, Redirect } from "wouter";
import Protected from "./_core/Protected";
import { useAuth } from "./_core/useAuth";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SplashGate } from "@/components/LoadingScreen";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Privacy from "./pages/Privacy";
import Dashboard from "./pages/Dashboard";
import Journal from "./pages/Journal";
import CalendarPage from "./pages/CalendarPage";
import Backtesting from "./pages/Backtesting";
import Analytics from "./pages/Analytics";
import TradingPlan from "./pages/TradingPlan";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";

/** Wraps a page in the login guard. */
function Guarded({ children }: { children: React.ReactNode }) {
  return <Protected>{children}</Protected>;
}

/**
 * Admin gate. The server refuses every admin procedure to a non-admin, so this
 * is only the UI half of the same rule — it never grants anything.
 */
function AdminGate() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!user) return <Redirect to="/login" />;
  if (user.role !== "admin") return <Redirect to="/app" />;
  return <Admin />;
}

export default function App() {
  return (
    <ThemeProvider>
      <SplashGate>
        <Switch>
          {/* Public site */}
          <Route path="/" component={Home} />
          <Route path="/login" component={Login} />
          <Route path="/register" component={Register} />
          <Route path="/signup" component={Register} />
          <Route path="/privacy" component={Privacy} />

          {/* Application */}
          <Route path="/app">
            <Guarded>
              <Dashboard />
            </Guarded>
          </Route>
          <Route path="/app/journal">
            <Guarded>
              <Journal />
            </Guarded>
          </Route>
          <Route path="/app/calendar">
            <Guarded>
              <CalendarPage />
            </Guarded>
          </Route>
          <Route path="/app/backtesting">
            <Guarded>
              <Backtesting />
            </Guarded>
          </Route>
          <Route path="/app/analytics">
            <Guarded>
              <Analytics />
            </Guarded>
          </Route>
          <Route path="/app/plan">
            <Guarded>
              <TradingPlan />
            </Guarded>
          </Route>
          <Route path="/app/settings">
            <Guarded>
              <Settings />
            </Guarded>
          </Route>

          {/* Admin — role checked in the UI and enforced again on the server */}
          <Route path="/app/admin" component={AdminGate} />
          <Route path="/admin" component={AdminGate} />

          <Route>
            {() => (
              <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">404</p>
                <h1 className="text-xl font-semibold tracking-tight">This page does not exist</h1>
                <a href="/" className="text-sm text-[var(--profit)] underline underline-offset-4">
                  Back to GOLAHA JOURNAL
                </a>
              </div>
            )}
          </Route>
        </Switch>
      </SplashGate>
    </ThemeProvider>
  );
}
