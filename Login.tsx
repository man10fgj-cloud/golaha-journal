import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { Label } from "@/components/ui/label";
import {
  AuthLayout,
  EmailField,
  FormError,
  PasswordField,
  SubmitButton,
} from "@/components/AuthLayout";

export default function Login() {
  const { login, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Declarative redirect: waits until the session actually exists, so the guard
  // on /app cannot bounce the user back to this form.
  if (user) return <Redirect to="/app" />;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to open your trading journal."
      footer={
        <>
          No account yet?{" "}
          <Link to="/register" className="font-medium text-foreground underline underline-offset-4">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <EmailField id="email" value={email} onChange={setEmail} autoComplete="email" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordField id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <FormError message={error} />
        <SubmitButton busy={busy} label="Sign In" busyLabel="Signing in…" />
      </form>
      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted-foreground">
        Forgot your password? Sign in and change it from Profile &amp; Settings — this app does not
        send email, so there is no reset link.
      </p>
    </AuthLayout>
  );
}
