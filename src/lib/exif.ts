import exifr from "exifr";
import type { ExifSummary } from "./types";

export async function extractExif(file: File): Promise<ExifSummary> {
  try {
    const parsed = await exifr.parse(file, {
      gps: true,
      tiff: true,
      exif: true,
      pick: [
        "DateTimeOriginal", "CreateDate", "ModifyDate",
        "Make", "Model", "Software",
        "ExifImageWidth", "ExifImageHeight",
        "latitude", "longitude",
        "LensModel", "ISO", "FNumber", "ExposureTime",
      ],
    });

    if (!parsed) {
      return { hasExif: false };
    }

    const dt = parsed.DateTimeOriginal || parsed.CreateDate || parsed.ModifyDate;
    return {
      hasExif: true,
      dateTimeOriginal: dt ? new Date(dt).toISOString() : null,
      gps:
        typeof parsed.latitude === "number" && typeof parsed.longitude === "number"
          ? { lat: parsed.latitude, lng: parsed.longitude }
          : null,
      cameraMake: parsed.Make ?? null,
      cameraModel: parsed.Model ?? null,
      software: parsed.Software ?? null,
      width: parsed.ExifImageWidth ?? null,
      height: parsed.ExifImageHeight ?? null,
      raw: parsed as Record<string, unknown>,
    };
  } catch {
    return { hasExif: false };
  }
}
