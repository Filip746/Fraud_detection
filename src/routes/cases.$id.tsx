import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge, RiskMeter } from "@/components/RiskBadge";
import type { AiAnalysis, ExifSummary, Flag, RiskLevel } from "@/lib/types";
import { ArrowLeft, Camera, Clock, MapPin, FileText, Sparkles, ScanLine, Activity } from "lucide-react";

export const Route = createFileRoute("/cases/$id")({
  component: CaseDetail,
});

type PhotoRow = {
  id: string;
  case_id: string;
  public_url: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  exif: ExifSummary;
  ai_analysis: AiAnalysis | Record<string, never>;
  risk_score: number;
  flags: Flag[];
  analysis_status: string;
  created_at: string;
};

type CaseRow = {
  id: string;
  claim_reference: string;
  vehicle_plate: string | null;
  description: string | null;
  status: string;
  risk_score: number;
  risk_level: RiskLevel;
  flags: Flag[];
  summary: string | null;
  created_at: string;
  updated_at: string;
};

type AuditRow = {
  id: string;
  event_type: string;
  message: string;
  details: Record<string, unknown>;
  created_at: string;
  photo_id: string | null;
};

function CaseDetail() {
  const { id } = Route.useParams();

  const { data, isLoading } = useQuery({
    queryKey: ["case", id],
    queryFn: async () => {
      const [c, p, a] = await Promise.all([
        supabase.from("cases").select("*").eq("id", id).single(),
        supabase.from("photos").select("*").eq("case_id", id).order("created_at"),
        supabase.from("audit_log").select("*").eq("case_id", id).order("created_at", { ascending: false }),
      ]);
      if (c.error) throw c.error;
      return {
        kase: c.data as unknown as CaseRow,
        photos: (p.data ?? []) as unknown as PhotoRow[],
        audit: (a.data ?? []) as unknown as AuditRow[],
      };
    },
    refetchInterval: 3000,
  });

  if (isLoading || !data) {
    return <AppShell><p className="font-mono text-xs text-muted-foreground">Loading case…</p></AppShell>;
  }

  const { kase, photos, audit } = data;
  const analyzing = photos.some((p) => p.analysis_status === "analyzing" || p.analysis_status === "pending");

  return (
    <AppShell>
      <Link to="/" className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3" /> Back to dashboard
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary/80">Case file</p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">{kase.claim_reference}</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            Vehicle {kase.vehicle_plate ?? "—"} · Opened {new Date(kase.created_at).toLocaleString("hr-HR")}
          </p>
        </div>
        <RiskBadge level={kase.risk_level} score={kase.risk_score} className="text-sm" />
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="space-y-6">
          <div className="panel panel-glow p-6">
            <RiskMeter score={kase.risk_score} />
            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border/40 pt-5 text-center">
              <Mini label="Photos" value={photos.length} />
              <Mini label="Flags" value={kase.flags?.length ?? 0} />
              <Mini label="Status" value={kase.status.toUpperCase()} small />
            </div>
            {analyzing && (
              <p className="mt-4 flex items-center gap-2 font-mono text-xs text-primary">
                <Activity className="size-3.5 animate-pulse" /> analysis pipeline running…
              </p>
            )}
          </div>

          <div className="panel panel-glow overflow-hidden">
            <header className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <h2 className="font-display text-sm font-semibold tracking-wide">Forensic findings per photo</h2>
              <span className="font-mono text-xs text-muted-foreground">{photos.length} item(s)</span>
            </header>
            <div className="divide-y divide-border/40">
              {photos.map((p) => <PhotoCard key={p.id} photo={p} />)}
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="panel panel-glow p-5">
            <h3 className="font-display flex items-center gap-2 text-sm font-semibold tracking-wide"><FileText className="size-4 text-primary" /> Aggregated flags</h3>
            {kase.flags && kase.flags.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {dedup(kase.flags).map((f, i) => <FlagPill key={i} flag={f} />)}
              </ul>
            ) : (
              <p className="mt-3 font-mono text-xs text-muted-foreground">No flags detected yet.</p>
            )}
          </div>

          <div className="panel panel-glow overflow-hidden">
            <header className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <h3 className="font-display flex items-center gap-2 text-sm font-semibold tracking-wide"><ScanLine className="size-4 text-primary" /> Audit trail</h3>
              <span className="font-mono text-[10px] text-muted-foreground">{audit.length}</span>
            </header>
            <ol className="max-h-[480px] divide-y divide-border/40 overflow-y-auto">
              {audit.map((a) => (
                <li key={a.id} className="px-5 py-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-primary/80">{a.event_type}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {new Date(a.created_at).toLocaleTimeString("hr-HR")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs">{a.message}</p>
                </li>
              ))}
              {audit.length === 0 && <li className="p-5 font-mono text-xs text-muted-foreground">No events.</li>}
            </ol>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

function PhotoCard({ photo }: { photo: PhotoRow }) {
  const exif = photo.exif ?? { hasExif: false };
  const ai = photo.ai_analysis as AiAnalysis | Record<string, never>;
  const aiReady = "aiGeneratedProbability" in ai;

  return (
    <div className="grid gap-4 p-5 sm:grid-cols-[180px_1fr]">
      <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-surface">
        <img src={photo.public_url} alt={photo.file_name} className="size-full object-cover" />
        <span className="absolute left-1 top-1 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">
          {photo.risk_score}/100
        </span>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs">{photo.file_name}</span>
          {photo.analysis_status === "analyzing" && (
            <span className="font-mono text-[10px] text-primary">analyzing…</span>
          )}
          {photo.analysis_status === "error" && (
            <span className="font-mono text-[10px] text-destructive">analysis failed</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
          <Meta icon={<Clock className="size-3" />} label="Taken" value={exif.dateTimeOriginal ? new Date(exif.dateTimeOriginal).toLocaleString("hr-HR") : "—"} />
          <Meta icon={<Camera className="size-3" />} label="Device" value={[exif.cameraMake, exif.cameraModel].filter(Boolean).join(" ") || "—"} />
          <Meta icon={<MapPin className="size-3" />} label="GPS" value={exif.gps ? `${exif.gps.lat.toFixed(4)}, ${exif.gps.lng.toFixed(4)}` : "—"} />
          <Meta icon={<Sparkles className="size-3" />} label="Software" value={exif.software ?? "—"} />
          {aiReady && (
            <>
              <Meta label="AI prob." value={`${Math.round(ai.aiGeneratedProbability * 100)}%`} />
              <Meta label="Manipulation" value={`${Math.round(ai.manipulationProbability * 100)}%`} />
            </>
          )}
        </div>

        {aiReady && ai.contentDescription && (
          <p className="rounded-md bg-surface-elevated/60 p-3 text-xs text-muted-foreground">
            <span className="text-foreground">Vision: </span>{ai.contentDescription}
          </p>
        )}

        {photo.flags && photo.flags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {photo.flags.map((f, i) => <FlagPill key={i} flag={f} compact />)}
          </ul>
        )}
      </div>
    </div>
  );
}

function FlagPill({ flag, compact }: { flag: Flag; compact?: boolean }) {
  const tone =
    flag.severity === "critical" ? "bg-[var(--risk-critical)]/15 text-[var(--risk-critical)] ring-[var(--risk-critical)]/40" :
    flag.severity === "high" ? "bg-[var(--risk-high)]/15 text-[var(--risk-high)] ring-[var(--risk-high)]/40" :
    flag.severity === "medium" ? "bg-[var(--risk-medium)]/15 text-[var(--risk-medium)] ring-[var(--risk-medium)]/40" :
    "bg-muted text-muted-foreground ring-border";

  return (
    <li className={`inline-flex max-w-full items-start gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ring-1 ${tone}`}>
      <span className="mt-1 size-1 shrink-0 rounded-full bg-current" />
      <span className="min-w-0">
        <span className="block">{flag.label}</span>
        {!compact && flag.detail && <span className="mt-0.5 block text-[10px] opacity-80">{flag.detail}</span>}
      </span>
    </li>
  );
}

function Meta({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
        {icon}{label}
      </p>
      <p className="truncate font-mono text-xs">{value}</p>
    </div>
  );
}

function Mini({ label, value, small }: { label: string; value: string | number; small?: boolean }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`font-display mt-1 font-semibold ${small ? "text-sm" : "text-2xl"}`}>{value}</p>
    </div>
  );
}

function dedup(flags: Flag[]): Flag[] {
  const seen = new Set<string>();
  const out: Flag[] = [];
  for (const f of flags) {
    if (seen.has(f.code)) continue;
    seen.add(f.code);
    out.push(f);
  }
  return out;
}
