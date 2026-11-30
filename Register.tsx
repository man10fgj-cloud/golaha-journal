import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "@/_core/useAuth";
import { Label } from "@/components/ui/label";
import {
  AuthLayout,
  EmailField,
  FormError,
  NameField,
  PasswordField,
  SubmitButton,
} from "@/components/AuthLayout";

export default function Register() {
  const { signup, user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const strong = password.length >= 8;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!strong) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await signup(email.trim(), password, name.trim() || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (user) return <Redirect to="/app" />;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Your journal is private to you from the first trade."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <NameField id="name" value={name} onChange={setName} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <EmailField id="email" value={email} onChange={setEmail} autoComplete="email" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordField
            id="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            minLength={8}
          />
          <p className={strong ? "flex items-center gap-1.5 text-[11px] text-profit" : "text-[11px] text-muted-foreground"}>
            {strong && <CheckCircle2 className="h-3 w-3" />}
            At least 8 characters
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordField
            id="confirm"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            minLength={8}
          />
        </div>
        <FormError message={error} />
        <SubmitButton busy={busy} label="Create account" busyLabel="Creating your account…" />
      </form>
      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted-foreground">
        By creating an account you agree to the{" "}
        <Link to="/privacy" className="underline underline-offset-4">
          privacy policy
        </Link>
        . No verification email is sent — your account is active immediately.
      </p>
    </AuthLayout>
  );
}
