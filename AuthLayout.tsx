import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GolahaLogo, GolahaMark } from "@/components/Brand";

/** Shared split-screen auth layout: brand panel + form panel. */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden border-r border-border bg-[#0B0E11] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-30" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -bottom-40 -left-20 h-[420px] w-[520px] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #16C784 0%, transparent 68%)" }}
          aria-hidden="true"
        />
        <div className="relative">
          <Link to="/" aria-label="GOLAHA JOURNAL home">
            <GolahaLogo size={30} className="[&_span]:text-white" />
          </Link>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
            The journal that tells you the truth about your trading.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#8A97A6]">
            Every metric on your dashboard is computed from the trades you actually recorded —
            nothing is estimated, and nothing is shared with another trader.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-[#C6D0DA]">
            {[
              "Private, owner-scoped trading records",
              "Separate backtesting journal",
              "Daily, weekly and monthly analytics",
              "Installable on your phone",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16C784]" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[11px] text-[#5B6675]">
          Trading involves risk. GOLAHA JOURNAL is a record-keeping tool, not investment advice.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link to="/" aria-label="GOLAHA JOURNAL home">
              <GolahaLogo size={28} />
            </Link>
          </div>
          <GolahaMark size={40} className="mb-6 hidden lg:block" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
        </div>
      </div>
    </div>
  );
}

/** Password field with a show/hide toggle. */
export function PasswordField({
  id,
  value,
  onChange,
  placeholder = "••••••••",
  autoComplete,
  minLength,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        minLength={minLength}
        required
        className="pl-9 pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground transition-colors hover:text-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

/** Email field with a leading icon. */
export function EmailField({
  id,
  value,
  onChange,
  autoComplete = "email",
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <div className="relative">
      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="you@example.com"
        autoComplete={autoComplete}
        required
        className="pl-9"
      />
    </div>
  );
}

/** Name field with a leading icon. */
export function NameField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Your name"
        autoComplete="name"
        className="pl-9"
      />
    </div>
  );
}

/** Inline form error. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-destructive/40 bg-loss-soft px-3 py-2 text-xs text-loss">
      {message}
    </p>
  );
}

/** Submit button with a busy state. */
export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <Button type="submit" className="w-full" size="lg" disabled={busy}>
      {busy ? busyLabel : label}
      {!busy && <ArrowRight className="h-4 w-4" />}
    </Button>
  );
}

export { Redirect, Link, useState, type FormEvent };
