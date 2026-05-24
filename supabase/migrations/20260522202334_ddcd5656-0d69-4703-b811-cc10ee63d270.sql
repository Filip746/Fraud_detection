
-- Cases table: one fraud-check case per claim/photo submission
CREATE TABLE public.cases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_reference TEXT NOT NULL,
  vehicle_plate TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | reviewing | cleared | flagged | rejected
  risk_score INTEGER NOT NULL DEFAULT 0, -- 0..100
  risk_level TEXT NOT NULL DEFAULT 'unknown', -- low | medium | high | critical | unknown
  flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Photos: each uploaded image, with its EXIF + AI analysis
CREATE TABLE public.photos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  exif JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  risk_score INTEGER NOT NULL DEFAULT 0,
  flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  analysis_status TEXT NOT NULL DEFAULT 'pending', -- pending | analyzing | done | error
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit log: every analysis action, for the audit trail UI
CREATE TABLE public.audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE,
  photo_id UUID REFERENCES public.photos(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_photos_case ON public.photos(case_id);
CREATE INDEX idx_audit_case ON public.audit_log(case_id);
CREATE INDEX idx_cases_created ON public.cases(created_at DESC);

-- Demo: internal claims-adjuster tool without auth. Open RLS (read+write) is intentional for MVP.
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "demo_all_cases" ON public.cases FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "demo_all_photos" ON public.photos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "demo_all_audit" ON public.audit_log FOR ALL USING (true) WITH CHECK (true);

-- Trigger to keep updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER cases_touch BEFORE UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Storage bucket for vehicle photos (public-read for demo)
INSERT INTO storage.buckets (id, name, public) VALUES ('vehicle-photos', 'vehicle-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "vehicle_photos_read" ON storage.objects FOR SELECT USING (bucket_id = 'vehicle-photos');
CREATE POLICY "vehicle_photos_write" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'vehicle-photos');
CREATE POLICY "vehicle_photos_update" ON storage.objects FOR UPDATE USING (bucket_id = 'vehicle-photos');
CREATE POLICY "vehicle_photos_delete" ON storage.objects FOR DELETE USING (bucket_id = 'vehicle-photos');
