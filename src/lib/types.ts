export type RiskLevel = "low" | "medium" | "high" | "critical" | "unknown";

export type Flag = {
  code: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  label: string;
  detail?: string;
};

export type ExifSummary = {
  dateTimeOriginal?: string | null;
  gps?: { lat: number; lng: number } | null;
  cameraMake?: string | null;
  cameraModel?: string | null;
  software?: string | null;
  width?: number | null;
  height?: number | null;
  hasExif: boolean;
  raw?: Record<string, unknown>;
};

export type AiAnalysis = {
  aiGeneratedProbability: number;       // 0..1
  manipulationProbability: number;      // 0..1
  deepfakeProbability: number;          // 0..1
  contentDescription: string;
  detectedVehicle: boolean;
  detectedDamage: boolean;
  visualAnomalies: string[];
  metadataInconsistencies: string[];
  reasoning: string;
};
