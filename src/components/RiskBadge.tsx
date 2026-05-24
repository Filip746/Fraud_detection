import type { RiskLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

const map: Record<RiskLevel, { label: string; bg: string; ring: string; text: string }> = {
  low:      { label: "LOW",      bg: "bg-[var(--risk-low)]/15",      ring: "ring-[var(--risk-low)]/40",      text: "text-[var(--risk-low)]" },
  medium:   { label: "MEDIUM",   bg: "bg-[var(--risk-medium)]/15",   ring: "ring-[var(--risk-medium)]/40",   text: "text-[var(--risk-medium)]" },
  high:     { label: "HIGH",     bg: "bg-[var(--risk-high)]/15",     ring: "ring-[var(--risk-high)]/40",     text: "text-[var(--risk-high)]" },
  critical: { label: "CRITICAL", bg: "bg-[var(--risk-critical)]/20", ring: "ring-[var(--risk-critical)]/50", text: "text-[var(--risk-critical)]" },
  unknown:  { label: "PENDING",  bg: "bg-muted",                     ring: "ring-border",                    text: "text-muted-foreground" },
};

export function RiskBadge({ level, score, className }: { level: RiskLevel; score?: number; className?: string }) {
  const s = map[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-mono font-medium ring-1",
        s.bg, s.ring, s.text, className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
      {s.label}
      {typeof score === "number" && <span className="opacity-70">{score}/100</span>}
    </span>
  );
}

export function RiskMeter({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score));
  const color =
    pct >= 75 ? "var(--risk-critical)" :
    pct >= 50 ? "var(--risk-high)" :
    pct >= 25 ? "var(--risk-medium)" : "var(--risk-low)";
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-widest text-muted-foreground">Fraud Risk Score</span>
        <span className="font-display text-3xl font-semibold" style={{ color }}>{pct}<span className="text-base text-muted-foreground">/100</span></span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 12px ${color}` }} />
      </div>
    </div>
  );
}
