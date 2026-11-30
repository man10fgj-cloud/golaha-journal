import { useEffect, useState } from "react";
import { GolahaMark } from "@/components/Brand";

/**
 * Branded loading screen. Shown while the session resolves and as the PWA
 * splash, so the first paint is never a blank page.
 */
export function LoadingScreen({ label = "Loading your journal" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background">
      <div className="relative">
        <GolahaMark size={56} />
        <span
          className="absolute -inset-2 rounded-2xl border border-[var(--profit)]/25"
          style={{ animation: "spinSlow 2.4s linear infinite" }}
          aria-hidden="true"
        />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold tracking-tight">GOLAHA JOURNAL</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}…</p>
      </div>
      <div className="h-0.5 w-40 overflow-hidden rounded-full bg-secondary">
        <div className="h-full w-1/3 rounded-full bg-[var(--profit)]" style={{ animation: "shimmer 1.4s ease infinite" }} />
      </div>
    </div>
  );
}

/**
 * Full-screen splash used on first visit of a session (PWA-style), then fades.
 */
export function SplashGate({ children }: { children: React.ReactNode }) {
  const [done, setDone] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.sessionStorage.getItem("golaha-splash") === "1";
  });

  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => {
      window.sessionStorage.setItem("golaha-splash", "1");
      setDone(true);
    }, 700);
    return () => window.clearTimeout(t);
  }, [done]);

  if (!done) return <LoadingScreen label="Preparing your workspace" />;
  return <>{children}</>;
}
