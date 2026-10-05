CREATE TABLE public.travel_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_trip_id text NOT NULL,
  date date NOT NULL DEFAULT current_date,
  transport_mode text NOT NULL,
  distance_km numeric NOT NULL CHECK (distance_km >= 0),
  carbon_kg numeric,
  factor_id text,
  source text NOT NULL CHECK (source IN ('Manual','GPS')),
  duration_seconds integer,
  start_lat double precision,
  start_lng double precision,
  end_lat double precision,
  end_lng double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_trip_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_records TO authenticated;
GRANT ALL ON public.travel_records TO service_role;
ALTER TABLE public.travel_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own select" ON public.travel_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own insert" ON public.travel_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own update" ON public.travel_records FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own delete" ON public.travel_records FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX travel_records_user_date ON public.travel_records (user_id, date DESC);