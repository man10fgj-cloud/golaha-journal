import { cn } from "@/lib/utils";

/**
 * GOLAHA JOURNAL mark: a "G" monogram whose bowl encloses three ascending
 * bars — the rising-candlestick motif. Drawn as SVG so it stays crisp at any
 * size and can be used for the favicon, the app icon and the wordmark.
 */
export function GolahaMark({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="GOLAHA JOURNAL"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id="gj-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#12181F" />
          <stop offset="100%" stopColor="#0A0D11" />
        </linearGradient>
        <linearGradient id="gj-green" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#0E9F6E" />
          <stop offset="100%" stopColor="#22D89A" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10.5" fill="url(#gj-bg)" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="10" fill="none" stroke="#1E252D" />
      {/* ascending bars inside the bowl */}
      <rect x="15.4" y="21.6" width="2.6" height="6.4" rx="1.1" fill="url(#gj-green)" opacity="0.55" />
      <rect x="19.6" y="18.4" width="2.6" height="9.6" rx="1.1" fill="url(#gj-green)" opacity="0.78" />
      <rect x="23.8" y="14.6" width="2.6" height="13.4" rx="1.1" fill="url(#gj-green)" />
      {/* the G */}
      <path
        d="M29.4 13.6A11.2 11.2 0 1 0 30.6 24.2L30.6 20.4L23.4 20.4"
        fill="none"
        stroke="url(#gj-green)"
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Full lockup: mark + GOLAHA JOURNAL wordmark. */
export function GolahaLogo({
  className,
  size = 30,
  showTagline = false,
}: {
  className?: string;
  size?: number;
  showTagline?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <GolahaMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="flex items-baseline gap-1.5">
          <span className="text-[15px] font-bold tracking-tight text-foreground">GOLAHA</span>
          <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            Journal
          </span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Trading Analytics
          </span>
        )}
      </span>
    </span>
  );
}
