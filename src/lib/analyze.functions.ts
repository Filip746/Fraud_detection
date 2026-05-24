import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { AiAnalysis, ExifSummary } from "./types";
import { riskLevelFromScore, scorePhoto } from "./risk";

const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

async function callVisionModel(imageBase64: string, mime: string, exif: ExifSummary): Promise<AiAnalysis> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

  const exifSummary = JSON.stringify({
    dateTimeOriginal: exif.dateTimeOriginal,
    hasGps: !!exif.gps,
    cameraMake: exif.cameraMake,
    cameraModel: exif.cameraModel,
    software: exif.software,
    hasExif: exif.hasExif,
  });

  const body = {
    model: "google/gemini-2.5-flash",
    messages: [
      {
        role: "system",
        content:
          "You are a forensic image analyst for an insurance company. Inspect the photo for signs of AI generation (Stable Diffusion, Midjourney, Sora, etc.), digital manipulation (cloning, splicing, retouching), and inconsistencies with metadata. Return ONLY via the tool call.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Analyze this vehicle / damage photo for an insurance claim. EXIF summary: ${exifSummary}. Look for: AI artifacts (warped reflections, impossible geometry, inconsistent shadows, plate/text gibberish), retouching, splicing, and whether the visible scene matches the metadata (lighting time-of-day vs DateTimeOriginal, etc.). Be conservative: only call AI if you see real signals.`,
          },
          { type: "image_url", image_url: { url: `data:${mime};base64,${imageBase64}` } },
        ],
      },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: "report_analysis",
          description: "Report forensic analysis of the image",
          parameters: {
            type: "object",
            properties: {
              aiGeneratedProbability: { type: "number", description: "0..1 likelihood image is AI generated" },
              manipulationProbability: { type: "number", description: "0..1 likelihood of digital manipulation" },
              deepfakeProbability: { type: "number", description: "0..1 likelihood of deepfake/face swap" },
              contentDescription: { type: "string", description: "What is visible in the image" },
              detectedVehicle: { type: "boolean" },
              detectedDamage: { type: "boolean" },
              visualAnomalies: { type: "array", items: { type: "string" } },
              metadataInconsistencies: { type: "array", items: { type: "string" } },
              reasoning: { type: "string" },
            },
            required: [
              "aiGeneratedProbability","manipulationProbability","deepfakeProbability",
              "contentDescription","detectedVehicle","detectedDamage",
              "visualAnomalies","metadataInconsistencies","reasoning",
            ],
            additionalProperties: false,
          },
        },
      },
    ],
    tool_choice: { type: "function", function: { name: "report_analysis" } },
  };

  const resp = await fetch(AI_GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (resp.status === 429) throw new Error("Rate limit dosegnut, pokušajte ponovno za par sekundi.");
  if (resp.status === 402) throw new Error("Nema dovoljno kredita na Lovable AI workspace-u.");
  if (!resp.ok) throw new Error(`AI gateway error ${resp.status}: ${await resp.text()}`);

  const json = await resp.json();
  const call = json.choices?.[0]?.message?.tool_calls?.[0];
  if (!call) throw new Error("Model nije vratio strukturirani odgovor");
  const parsed = JSON.parse(call.function.arguments) as AiAnalysis;
  return parsed;
}

export const analyzePhoto = createServerFn({ method: "POST" })
  .inputValidator((input: { photoId: string }) =>
    z.object({ photoId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const sb = supabaseAdmin;

    const { data: photo, error: pErr } = await sb
      .from("photos")
      .select("*")
      .eq("id", data.photoId)
      .single();
    if (pErr || !photo) throw new Error("Fotografija nije pronađena");

    await sb.from("photos").update({ analysis_status: "analyzing" }).eq("id", photo.id);
    await sb.from("audit_log").insert({
      case_id: photo.case_id,
      photo_id: photo.id,
      event_type: "analysis_started",
      message: `Pokrenuta analiza za ${photo.file_name}`,
    });

    try {
      // fetch the image
      const imgResp = await fetch(photo.public_url);
      if (!imgResp.ok) throw new Error("Ne mogu dohvatiti sliku iz storage-a");
      const buf = new Uint8Array(await imgResp.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      const base64 = btoa(bin);

      const exif = (photo.exif ?? { hasExif: false }) as ExifSummary;
      const ai = await callVisionModel(base64, photo.mime_type, exif);
      const { score, flags } = scorePhoto(exif, ai);

      await sb
        .from("photos")
        .update({
          ai_analysis: ai,
          risk_score: score,
          flags,
          analysis_status: "done",
        })
        .eq("id", photo.id);

      await sb.from("audit_log").insert({
        case_id: photo.case_id,
        photo_id: photo.id,
        event_type: "analysis_completed",
        message: `Analiza dovršena — risk ${score}/100`,
        details: { aiProb: ai.aiGeneratedProbability, manipProb: ai.manipulationProbability },
      });

      // Recompute case score = max(photo scores) blended with avg
      const { data: allPhotos } = await sb
        .from("photos")
        .select("risk_score, flags")
        .eq("case_id", photo.case_id);

      const scores = (allPhotos ?? []).map((p) => p.risk_score ?? 0);
      const max = Math.max(0, ...scores);
      const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      const caseScore = Math.round(Math.min(100, max * 0.7 + avg * 0.3));
      const allFlags = (allPhotos ?? []).flatMap((p) => (Array.isArray(p.flags) ? p.flags : []));

      const level = riskLevelFromScore(caseScore);
      await sb
        .from("cases")
        .update({
          risk_score: caseScore,
          risk_level: level,
          status: level === "critical" || level === "high" ? "flagged" : "reviewing",
          flags: allFlags,
        })
        .eq("id", photo.case_id);

      return { ok: true as const, photoId: photo.id, score, level };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Nepoznata greška";
      await sb.from("photos").update({ analysis_status: "error" }).eq("id", photo.id);
      await sb.from("audit_log").insert({
        case_id: photo.case_id,
        photo_id: photo.id,
        event_type: "analysis_error",
        message,
      });
      throw new Error(message);
    }
  });
