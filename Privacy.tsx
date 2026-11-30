import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { GolahaLogo } from "@/components/Brand";

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "1. What this policy covers",
    body: [
      "GOLAHA JOURNAL is a trading journal and analytics application. This policy explains what data the application stores, why it stores it, and who can see it.",
      "It covers the account you create and the trading records you enter. It does not cover any third-party service you may reach from a link on this site.",
    ],
  },
  {
    title: "2. What we store",
    body: [
      "Account data: your email address, your display name (optional), and a bcrypt hash of your password. Your password itself is never stored and cannot be read back by anyone, including the administrator.",
      "Trading data: the trades, backtests, trading plans, trading rules and risk settings you enter, together with any trade screenshots you upload.",
      "Operational data: an audit log of security-relevant events (account creation, password change, and administrative actions) with the actor and a timestamp.",
    ],
  },
  {
    title: "3. Who can see your data",
    body: [
      "You, and only you. Every database query that returns trading records is filtered by your authenticated user id. There is no feature that lists, searches or exports another trader's records, and no shared workspace.",
      "An administrator can see account-level information (email, name, role, account status, and how many records an account holds) in order to operate the platform. An administrator cannot read the contents of your trades, backtests, plans or notes through the application.",
    ],
  },
  {
    title: "4. How your data is protected",
    body: [
      "Passwords are hashed with bcrypt before they are stored. Sessions are carried in a signed, HTTP-only cookie.",
      "Administrator rights are stored in the database, are re-checked on every request, and cannot be granted from the user interface. A suspended account is refused at the authentication layer.",
      "Uploaded screenshots are stored in object storage and are reachable only through an unguessable key. Do not upload anything you would not want exposed if a link to it were shared.",
    ],
  },
  {
    title: "5. Email",
    body: [
      "This application does not send email. There is no verification email, no password-reset email and no marketing email. Your account is active immediately after registration, and you can change your password at any time from Profile & Settings.",
    ],
  },
  {
    title: "6. Your control over your data",
    body: [
      "You can edit or delete any trade, backtest, plan or rule you have entered, at any time, from the application.",
      "You can export your daily trades and your backtests as CSV files from Profile & Settings.",
      "You can change your display name, email address and password from Profile & Settings.",
    ],
  },
  {
    title: "7. Data retention and deletion",
    body: [
      "Your records are kept for as long as your account exists. Deleting a record removes it from the database. Deleting your account removes your trading records with it.",
      "To request deletion of your account, contact the platform administrator.",
    ],
  },
  {
    title: "8. Cookies",
    body: [
      "One cookie is used: the session cookie that keeps you signed in. It is HTTP-only and is cleared when you sign out. No advertising or analytics cookies are set.",
    ],
  },
  {
    title: "9. Not investment advice",
    body: [
      "GOLAHA JOURNAL is a record-keeping and analysis tool. It does not provide investment advice, does not execute trades, and does not connect to a broker. All trading decisions and their consequences are yours.",
    ],
  },
];

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="GOLAHA JOURNAL home">
            <GolahaLogo size={26} />
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--profit)]">Legal</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
        </p>
        <div className="mt-10 space-y-8">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h2 className="text-base font-semibold tracking-tight">{s.title}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-12 rounded-xl border border-border bg-card p-5">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Questions about this policy, or a request to delete your account? Contact the platform
            administrator through the support address published in the application footer.
          </p>
        </div>
      </main>
    </div>
  );
}
