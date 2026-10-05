import { supabase } from "@/integrations/supabase/client";
import { travelCarbon, type GpsTravelMode } from "@/lib/carbon-calculator";
import type { CompletedTrip } from "@/lib/gps-tracker";

export type TravelRecord = {
  id: string;
  date: string;
  transport_mode: string;
  distance_km: number;
  carbon_kg: number | null;
  source: string;
  duration_seconds: number | null;
  created_at: string;
};

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Saves a completed trip once. client_trip_id + unique constraint prevent duplicates on retry. */
export async function saveGpsTrip(clientTripId: string, mode: GpsTravelMode, trip: CompletedTrip) {
  const { kg, factor } = travelCarbon(mode, trip.distanceKm);
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("not-signed-in");
  const row = {
    user_id: u.user.id,
    client_trip_id: clientTripId,
    date: localDate(),
    transport_mode: mode,
    distance_km: round5(trip.distanceKm),
    carbon_kg: kg === null ? null : round5(kg),
    factor_id: factor?.id ?? null,
    source: "GPS",
    duration_seconds: trip.durationSec,
    // Minimum location data: start and end point only (rounded ~11 m).
    start_lat: trip.start ? Number(trip.start.lat.toFixed(4)) : null,
    start_lng: trip.start ? Number(trip.start.lng.toFixed(4)) : null,
    end_lat: trip.end ? Number(trip.end.lat.toFixed(4)) : null,
    end_lng: trip.end ? Number(trip.end.lng.toFixed(4)) : null,
  };
  const { error } = await supabase.from("travel_records").upsert(row, { onConflict: "user_id,client_trip_id", ignoreDuplicates: true });
  if (error) throw error;
  return { kg, factor };
}

export async function listTravelRecords(): Promise<TravelRecord[]> {
  const since = new Date();
  since.setDate(since.getDate() - 31);
  const { data, error } = await supabase
    .from("travel_records")
    .select("id,date,transport_mode,distance_km,carbon_kg,source,duration_seconds,created_at")
    .gte("date", localDate(since))
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, distance_km: Number(r.distance_km), carbon_kg: r.carbon_kg === null ? null : Number(r.carbon_kg) }));
}

export function summarize(records: TravelRecord[]) {
  const today = localDate();
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  const monthStart = new Date();
  monthStart.setDate(monthStart.getDate() - 29);
  const w = localDate(weekStart);
  const m = localDate(monthStart);
  const agg = (pred: (r: TravelRecord) => boolean) => {
    const rs = records.filter(pred);
    return { km: rs.reduce((t, r) => t + r.distance_km, 0), co2: rs.reduce((t, r) => t + (r.carbon_kg ?? 0), 0), count: rs.length };
  };
  return { today: agg((r) => r.date === today), week: agg((r) => r.date >= w), month: agg((r) => r.date >= m) };
}
