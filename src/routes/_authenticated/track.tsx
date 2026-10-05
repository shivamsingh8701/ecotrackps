import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Leaf, MapPin } from "lucide-react";

import { SiteHeader } from "@/components/eco/site-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GPS_TRAVEL_MODES, travelCarbon, type GpsTravelMode } from "@/lib/carbon-calculator";
import { GPS_ERROR_MESSAGES, useGpsTracker, type CompletedTrip } from "@/lib/gps-tracker";
import { listTravelRecords, saveGpsTrip, summarize } from "@/lib/travel-records";

export const Route = createFileRoute("/_authenticated/track")({
  head: () => ({
    meta: [
      { title: "Active GPS Travel Tracking — EcoTrack" },
      { name: "description", content: "Measure an active journey with your phone's GPS and add its transport CO₂ to EcoTrack." },
      { property: "og:title", content: "Active GPS Travel Tracking — EcoTrack" },
      { property: "og:description", content: "Track distance with your phone's GPS during a trip and see its estimated CO₂." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

const fmt = (n: number, d = 2) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const modeLabel = (id: string) => GPS_TRAVEL_MODES.find((m) => m.id === id)?.label ?? id;

type HistoryEntry = { date: string; total: number };
function latestCalculatorToday(): HistoryEntry | null {
  try {
    const list = JSON.parse(window.localStorage.getItem("ecotrack-history-v2") ?? "[]") as HistoryEntry[];
    const e = list[0];
    if (e && new Date(e.date).toDateString() === new Date().toDateString()) return e;
  } catch {
    /* ignore */
  }
  return null;
}

function TrackPage() {
  const gps = useGpsTracker();
  const qc = useQueryClient();
  const [mode, setMode] = useState<GpsTravelMode>("motorcycle");
  const [saved, setSaved] = useState<{ km: number; mode: GpsTravelMode; kg: number | null } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [calcToday, setCalcToday] = useState<HistoryEntry | null>(null);
  const pending = useRef<{ id: string; trip: CompletedTrip; mode: GpsTravelMode } | null>(null);
  const records = useQuery({ queryKey: ["travel_records"], queryFn: listTravelRecords });

  useEffect(() => setCalcToday(latestCalculatorToday()), []);

  async function persist() {
    const p = pending.current;
    if (!p) return;
    setSaveError(null);
    try {
      const { kg } = await saveGpsTrip(p.id, p.mode, p.trip);
      setSaved({ km: p.trip.distanceKm, mode: p.mode, kg });
      pending.current = null;
      await qc.invalidateQueries({ queryKey: ["travel_records"] });
    } catch {
      setSaveError("The trip couldn't be saved. Check your internet connection and try again.");
    }
  }

  function onStop() {
    const trip = gps.stop();
    pending.current = { id: crypto.randomUUID(), trip, mode };
    void persist();
  }

  function newTrip() {
    setSaved(null);
    setSaveError(null);
    gps.reset();
  }

  const s = summarize(records.data ?? []);
  const tracking = gps.status === "tracking" || gps.status === "requesting";
  const statusLabel = gps.status === "completed" ? "Trip Completed" : gps.status === "tracking" ? "Tracking" : gps.status === "requesting" ? "Waiting for GPS…" : "Ready";

  return (
    <>
      <SiteHeader />
      <main id="top" className="mx-auto grid max-w-5xl gap-6 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="gps-title" className="rounded-xl border border-border bg-card p-6">
          <h1 id="gps-title" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Leaf className="size-5 text-primary" aria-hidden /> Active GPS Travel Tracking
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Keep this page open on your phone during the trip. Tracking may pause if the browser is closed or the screen locks.</p>

          <div className="mt-6 grid gap-2">
            <Label htmlFor="mode">Transport Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as GpsTravelMode)} disabled={tracking}>
              <SelectTrigger id="mode" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {GPS_TRAVEL_MODES.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm" aria-live="polite">
            <div><dt className="text-muted-foreground">Status</dt><dd className="mt-1 font-medium">{statusLabel}</dd></div>
            <div><dt className="text-muted-foreground">Distance</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{fmt(gps.distanceKm)} km</dd></div>
            <div><dt className="text-muted-foreground">GPS Accuracy</dt><dd className="mt-1 tabular-nums">±{gps.accuracy === null ? "--" : Math.round(gps.accuracy)} m</dd></div>
            <div><dt className="text-muted-foreground">Tracking Time</dt><dd className="mt-1 tabular-nums">{clock(gps.elapsed)}</dd></div>
          </dl>

          {gps.error && <p role="alert" className="mt-4 rounded-md border border-border bg-muted p-3 text-sm">{GPS_ERROR_MESSAGES[gps.error]}</p>}
          {saveError && (
            <div role="alert" className="mt-4 rounded-md border border-border bg-muted p-3 text-sm">
              {saveError} <Button variant="link" className="h-auto p-0" onClick={() => void persist()}>Retry</Button>
            </div>
          )}

          {gps.status === "completed" && saved ? (
            <div className="mt-6 rounded-lg border border-border p-4">
              <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-5 text-primary" aria-hidden /> Trip Saved</p>
              <ul className="mt-3 grid gap-1 text-sm">
                <li>Distance: {fmt(saved.km)} km</li>
                <li>Transport: {modeLabel(saved.mode)}</li>
                <li>CO₂: {saved.kg === null ? "Not quantified (no verified factor yet)" : `${fmt(saved.kg, 3)} kgCO₂`}</li>
              </ul>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Button asChild className="h-11"><a href="#travel-dashboard">View Carbon Dashboard</a></Button>
                <Button variant="outline" className="h-11" onClick={newTrip}>Start new trip</Button>
              </div>
            </div>
          ) : tracking ? (
            <Button className="mt-6 h-12 w-full" variant="destructive" onClick={onStop}>Stop Tracking</Button>
          ) : gps.status === "completed" ? null : (
            <Button className="mt-6 h-12 w-full" onClick={gps.start}><MapPin aria-hidden /> Start Tracking</Button>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            CO₂ = distance (km) × emission factor from EcoTrack's factor registry. Walking and bicycle add 0 tailpipe CO₂; auto and metro are recorded but not quantified until a verified factor is added. Only the trip's start and end points are stored.
          </p>
        </section>

        <section id="travel-dashboard" aria-labelledby="dash-title" className="scroll-mt-20 rounded-xl border border-border bg-card p-6">
          <h2 id="dash-title" className="text-lg font-semibold tracking-tight">Travel dashboard</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            {([["Today", s.today], ["Last 7 days", s.week], ["Last 30 days", s.month]] as const).map(([label, v]) => (
              <div key={label} className="rounded-lg border border-border p-3">
                <p className="text-muted-foreground">{label}</p>
                <p className="mt-1 font-semibold tabular-nums">{fmt(v.km)} km</p>
                <p className="tabular-nums text-muted-foreground">{fmt(v.co2, 3)} kgCO₂</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-border p-3 text-sm">
            <p className="text-muted-foreground">Today's estimated footprint</p>
            {calcToday ? (
              <p className="mt-1">
                <span className="text-lg font-semibold tabular-nums">{fmt(calcToday.total + s.today.co2)} kg</span>
                <span className="text-muted-foreground"> = calculator {fmt(calcToday.total)} kg + GPS trips {fmt(s.today.co2, 3)} kgCO₂</span>
              </p>
            ) : (
              <p className="mt-1">GPS trips today: {fmt(s.today.co2, 3)} kgCO₂. <Link to="/" hash="calculator" className="underline underline-offset-4">Run the calculator</Link> to add electricity and food.</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">Don't enter the same journey manually in the calculator, or it will be counted twice.</p>
          </div>

          <h3 className="mt-6 text-sm font-medium">Travel history</h3>
          {records.isLoading ? (
            <p className="mt-2 text-sm text-muted-foreground">Loading trips…</p>
          ) : records.isError ? (
            <p className="mt-2 text-sm text-muted-foreground">Trips couldn't be loaded. Please refresh.</p>
          ) : (records.data ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Start tracking your footprint to build your history.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border text-sm">
              {records.data!.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span className="font-medium">{modeLabel(r.transport_mode)}</span>
                    <span className="text-muted-foreground"> · {new Date(r.created_at).toLocaleDateString("en-IN")} · {r.source}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    {fmt(r.distance_km)} km<br />
                    <span className="text-muted-foreground">{r.carbon_kg === null ? "not quantified" : `${fmt(r.carbon_kg, 3)} kgCO₂`}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

// Ensure travelCarbon stays the single CO₂ path (used in saveGpsTrip).
void travelCarbon;
