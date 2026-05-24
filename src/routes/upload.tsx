import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { extractExif } from "@/lib/exif";
import { analyzePhoto } from "@/lib/analyze.functions";
import { AppShell } from "@/components/AppShell";
import { Upload, Loader2, ImagePlus, X } from "lucide-react";

export const Route = createFileRoute("/upload")({
  component: UploadPage,
});

type Stage = "idle" | "uploading" | "analyzing" | "done";

function UploadPage() {
  const navigate = useNavigate();
  const runAnalyze = useServerFn(analyzePhoto);

  const [claimRef, setClaimRef] = useState(`CLM-${Math.floor(Math.random() * 90000 + 10000)}`);
  const [plate, setPlate] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onPick(list: FileList | null) {
    if (!list) return;
    const arr = Array.from(list).filter((f) => f.type.startsWith("image/"));
    setFiles((prev) => [...prev, ...arr]);
    setPreviews((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
  }

  function removeAt(i: number) {
    setFiles((p) => p.filter((_, idx) => idx !== i));
    setPreviews((p) => p.filter((_, idx) => idx !== i));
  }

  async function submit() {
    setError(null);
    if (files.length === 0) { setError("Dodajte barem jednu fotografiju"); return; }
    if (!claimRef.trim()) { setError("Unesite broj prijave"); return; }

    try {
      setStage("uploading");
      setProgress("Creating case…");

      const { data: created, error: caseErr } = await supabase
        .from("cases")
        .insert({
          claim_reference: claimRef.trim(),
          vehicle_plate: plate.trim() || null,
          description: description.trim() || null,
          status: "reviewing",
        })
        .select("id")
        .single();
      if (caseErr || !created) throw caseErr ?? new Error("Failed to create case");

      const caseId = created.id;
      const photoIds: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgress(`Uploading ${i + 1}/${files.length}: extracting EXIF…`);
        const exif = await extractExif(file);

        setProgress(`Uploading ${i + 1}/${files.length}: storing image…`);
        const path = `${caseId}/${Date.now()}-${i}-${file.name.replace(/[^a-z0-9.\-_]/gi, "_")}`;
        const { error: upErr } = await supabase.storage
          .from("vehicle-photos")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;

        const { data: urlData } = supabase.storage.from("vehicle-photos").getPublicUrl(path);

        const { data: photoRow, error: pErr } = await supabase
          .from("photos")
          .insert({
            case_id: caseId,
            storage_path: path,
            public_url: urlData.publicUrl,
            file_name: file.name,
            file_size: file.size,
            mime_type: file.type,
            exif: exif as unknown as never,
          })
          .select("id")
          .single();
        if (pErr || !photoRow) throw pErr ?? new Error("Failed to save photo");
        photoIds.push(photoRow.id);
      }

      setStage("analyzing");
      for (let i = 0; i < photoIds.length; i++) {
        setProgress(`Running forensic analysis ${i + 1}/${photoIds.length}…`);
        await runAnalyze({ data: { photoId: photoIds[i] } });
      }

      setStage("done");
      setProgress("Done");
      navigate({ to: "/cases/$id", params: { id: caseId } });
    } catch (e) {
      setStage("idle");
      setError(e instanceof Error ? e.message : "Greška prilikom analize");
    }
  }

  const busy = stage !== "idle" && stage !== "done";

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary/80">Step 01 · Intake</p>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">New claim review</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Učitajte fotografije iz prijave štete. Sustav će ekstraktirati EXIF, provjeriti AI/manipulaciju i izračunati fraud risk score.
        </p>

        <div className="panel panel-glow mt-8 space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Claim reference">
              <input
                value={claimRef}
                onChange={(e) => setClaimRef(e.target.value)}
                disabled={busy}
                className="w-full rounded-md border border-input bg-background/60 px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </Field>
            <Field label="Vehicle plate">
              <input
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="ZG-1234-AB"
                disabled={busy}
                className="w-full rounded-md border border-input bg-background/60 px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </Field>
          </div>
          <Field label="Description (optional)">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              disabled={busy}
              placeholder="npr. Sudar straga, parking…"
              className="w-full resize-none rounded-md border border-input bg-background/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </Field>

          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Photos</p>
            <label className={`relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-background/30 px-6 py-10 text-center transition-colors hover:border-primary/60 ${busy ? "pointer-events-none opacity-50" : ""}`}>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => onPick(e.target.files)}
                disabled={busy}
              />
              <ImagePlus className="size-7 text-primary" />
              <p className="mt-2 text-sm">Drop files or click to select</p>
              <p className="text-xs text-muted-foreground">JPEG with EXIF gives the best fraud detection</p>
            </label>

            {previews.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {previews.map((src, i) => (
                  <div key={src} className="group relative aspect-square overflow-hidden rounded-md border border-border bg-surface">
                    <img src={src} alt="" className="size-full object-cover" />
                    {!busy && (
                      <button
                        onClick={() => removeAt(i)}
                        className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/80 opacity-0 ring-1 ring-border transition-opacity group-hover:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                    <span className="absolute bottom-1 left-1 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">
                      {files[i] ? Math.round(files[i].size / 1024) + " KB" : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/60 pt-5">
            <p className="font-mono text-xs text-muted-foreground">{busy ? progress : `${files.length} file(s) ready`}</p>
            <button
              onClick={submit}
              disabled={busy || files.length === 0}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-[0_8px_30px_-12px_var(--primary)] hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {busy ? "Analyzing…" : "Submit for analysis"}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
