import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { AlertTriangle, FileImage, ShieldCheck, ShieldAlert, Plus, ArrowRight } from "lucide-react";
import type { RiskLevel } from "@/lib/types";

type CaseRow = {
  id: string;
  claim_reference: string;
  vehicle_plate: string | null;
  status: string;
  risk_score: number;
  risk_level: RiskLevel;
  flags: unknown[];
  created_at: string;
};

export const Route = createFileRoute("/")({
  component: Dashboard,
});

function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["cases"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cases")
        .select("id, claim_reference, vehicle_plate, status, risk_score, risk_level, flags, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as CaseRow[];
    },
    refetchInterval: 4000,
  });

  const cases = data ?? [];
  const total = cases.length;
  const flagged = cases.filter((c) => c.risk_level === "high" || c.risk_level === "critical").length;
  const cleared = cases.filter((c) => c.risk_level === "low").length;
  const avg = total ? Math.round(cases.reduce((a, c) => a + (c.risk_score ?? 0), 0) / total) : 0;

  return (
    <AppShell>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary/80">Claims review console</p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">Fraud detection dashboard</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Live pregled svih prijava i njihovog fraud risk score-a. Sustav analizira EXIF, traži AI generirane i manipulirane fotografije.
          </p>
        </div>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-[0_8px_30px_-12px_var(--primary)] hover:bg-primary/90"
        >
          <Plus className="size-4" /> New case
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total cases" value={total} icon={<FileImage className="size-4" />} />
        <StatCard label="Flagged" value={flagged} icon={<ShieldAlert className="size-4" />} tone="critical" />
        <StatCard label="Cleared" value={cleared} icon={<ShieldCheck className="size-4" />} tone="low" />
        <StatCard label="Avg. risk" value={`${avg}/100`} icon={<AlertTriangle className="size-4" />} tone={avg >= 50 ? "high" : avg >= 25 ? "medium" : "low"} />
      </div>

      <section className="panel panel-glow mt-8 overflow-hidden">
        <header className="flex items-center justify-between border-b border-border/60 px-5 py-3">
          <h2 className="font-display text-sm font-semibold tracking-wide">Case queue</h2>
          <span className="font-mono text-xs text-muted-foreground">auto-refresh · 4s</span>
        </header>

        {isLoading ? (
          <div className="p-10 text-center font-mono text-xs text-muted-foreground">Loading…</div>
        ) : cases.length === 0 ? (
          <EmptyState />
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <tr className="[&>th]:px-5 [&>th]:py-3 [&>th]:font-normal">
                <th>Claim</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Risk</th>
                <th>Flags</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-t border-border/40 transition-colors hover:bg-surface-elevated/60">
                  <td className="px-5 py-3 font-mono text-xs">{c.claim_reference}</td>
                  <td className="px-5 py-3 font-mono text-xs">{c.vehicle_plate ?? "—"}</td>
                  <td className="px-5 py-3 text-xs uppercase tracking-wider text-muted-foreground">{c.status}</td>
                  <td className="px-5 py-3"><RiskBadge level={c.risk_level} score={c.risk_score} /></td>
                  <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{Array.isArray(c.flags) ? c.flags.length : 0}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted-foreground">
                    {new Date(c.created_at).toLocaleString("hr-HR", { dateStyle: "short", timeStyle: "short" })}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      to="/cases/$id"
                      params={{ id: c.id }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Review <ArrowRight className="size-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AppShell>
  );
}

function StatCard({
  label, value, icon, tone = "neutral",
}: { label: string; value: string | number; icon: React.ReactNode; tone?: "neutral" | "low" | "medium" | "high" | "critical" }) {
  const color =
    tone === "critical" ? "text-[var(--risk-critical)]" :
    tone === "high" ? "text-[var(--risk-high)]" :
    tone === "medium" ? "text-[var(--risk-medium)]" :
    tone === "low" ? "text-[var(--risk-low)]" : "text-primary";
  return (
    <div className="panel panel-glow relative overflow-hidden p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
        <span className={color}>{icon}</span>
      </div>
      <div className={`mt-3 font-display text-3xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="p-12 text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-primary/10 ring-1 ring-primary/30">
        <FileImage className="size-5 text-primary" />
      </div>
      <p className="font-display text-lg font-semibold">No cases yet</p>
      <p className="mt-1 text-sm text-muted-foreground">Učitajte fotografije iz prijave štete da pokrenete analizu.</p>
      <Link to="/upload" className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        <Plus className="size-4" /> Create first case
      </Link>
    </div>
  );
}
