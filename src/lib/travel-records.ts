import { travelCarbon, type GpsTravelMode } from "@/lib/carbon-calculator";
import type { CompletedTrip } from "@/lib/gps-tracker";
import { travelRepository, type TravelRecord } from "@/lib/storage/repository";

export type { TravelRecord };

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;
const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function saveGpsTrip(clientTripId: string, mode: GpsTravelMode, trip: CompletedTrip) {
  const { kg, factor } = travelCarbon(mode, trip.distanceKm);
  await travelRepository.upsert({
    id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : clientTripId,
    client_trip_id: clientTripId,
    date: localDate(),
    transport_mode: mode,
    distance_km: round5(trip.distanceKm),
    carbon_kg: kg === null ? null : round5(kg),
    factor_id: factor?.id ?? null,
    source: "GPS",
    duration_seconds: trip.durationSec,
    created_at: new Date().toISOString(),
  });
  return { kg, factor };
}

export async function listTravelRecords(): Promise<TravelRecord[]> {
  return travelRepository.list();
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
    return {
      km: rs.reduce((t, r) => t + r.distance_km, 0),
      co2: rs.reduce((t, r) => t + (r.carbon_kg ?? 0), 0),
      count: rs.length,
    };
  };
  return { today: agg((r) => r.date === today), week: agg((r) => r.date >= w), month: agg((r) => r.date >= m) };
}
