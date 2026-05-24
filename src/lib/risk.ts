import type { AiAnalysis, ExifSummary, Flag, RiskLevel } from "./types";

export function scorePhoto(exif: ExifSummary, ai: AiAnalysis): { score: number; flags: Flag[] } {
  const flags: Flag[] = [];
  let score = 0;

  // EXIF heuristics
  if (!exif.hasExif) {
    score += 25;
    flags.push({
      code: "no_exif",
      severity: "high",
      label: "Nedostaju EXIF metapodaci",
      detail: "Fotografija nema EXIF — često znak screenshot-a, downloada ili re-spremanja.",
    });
  } else {
    if (!exif.dateTimeOriginal) {
      score += 10;
      flags.push({ code: "no_datetime", severity: "medium", label: "Nedostaje vrijeme snimanja" });
    } else {
      const taken = new Date(exif.dateTimeOriginal).getTime();
      const days = (Date.now() - taken) / (1000 * 60 * 60 * 24);
      if (days > 365) {
        score += 30;
        flags.push({
          code: "old_photo",
          severity: "high",
          label: `Stara fotografija (${Math.round(days)} dana)`,
          detail: "Snimljena više od godinu dana prije prijave štete.",
        });
      } else if (days > 30) {
        score += 12;
        flags.push({
          code: "stale_photo",
          severity: "medium",
          label: `Fotografija starija od mjesec dana (${Math.round(days)}d)`,
        });
      }
    }

    if (!exif.gps) {
      score += 8;
      flags.push({ code: "no_gps", severity: "low", label: "Nema GPS koordinata" });
    }

    if (exif.software && /photoshop|gimp|lightroom|affinity|pixelmator|snapseed/i.test(exif.software)) {
      score += 20;
      flags.push({
        code: "edit_software",
        severity: "high",
        label: `Tragovi editora: ${exif.software}`,
        detail: "EXIF Software polje pokazuje da je slika otvarana u editoru.",
      });
    }

    if (exif.software && /ai|stable|midjourney|dall|sora|gemini|firefly/i.test(exif.software)) {
      score += 40;
      flags.push({
        code: "ai_software",
        severity: "critical",
        label: `Sumnjiv softver: ${exif.software}`,
      });
    }
  }

  // AI signals
  if (ai.aiGeneratedProbability >= 0.7) {
    score += 45;
    flags.push({
      code: "ai_generated",
      severity: "critical",
      label: `Vjerojatno AI generirano (${Math.round(ai.aiGeneratedProbability * 100)}%)`,
      detail: ai.reasoning,
    });
  } else if (ai.aiGeneratedProbability >= 0.4) {
    score += 20;
    flags.push({
      code: "ai_suspect",
      severity: "high",
      label: `Sumnja na AI generaciju (${Math.round(ai.aiGeneratedProbability * 100)}%)`,
    });
  }

  if (ai.manipulationProbability >= 0.6) {
    score += 30;
    flags.push({
      code: "manipulated",
      severity: "high",
      label: `Znakovi manipulacije (${Math.round(ai.manipulationProbability * 100)}%)`,
      detail: ai.visualAnomalies.join("; "),
    });
  }

  if (ai.deepfakeProbability >= 0.5) {
    score += 25;
    flags.push({
      code: "deepfake",
      severity: "critical",
      label: `Mogući deepfake (${Math.round(ai.deepfakeProbability * 100)}%)`,
    });
  }

  if (!ai.detectedVehicle) {
    score += 15;
    flags.push({
      code: "no_vehicle",
      severity: "medium",
      label: "Vozilo nije jasno detektirano",
    });
  }

  if (ai.metadataInconsistencies.length > 0) {
    score += 10 * ai.metadataInconsistencies.length;
    for (const m of ai.metadataInconsistencies) {
      flags.push({ code: "metadata_mismatch", severity: "high", label: m });
    }
  }

  return { score: Math.min(100, Math.round(score)), flags };
}

export function riskLevelFromScore(score: number): RiskLevel {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}
