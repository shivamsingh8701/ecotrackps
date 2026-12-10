import { AlertTriangle, MapPin, Sliders, Wifi, WifiOff } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type {
  AirQualityThresholds,
  AirZoneId,
  IndustrialFactoryState,
  IndustrialMetricsSummary,
} from "@/lib/industrial-simulation";

export function IndustrialAirQuality({
  state,
  metrics,
  onToggleZoneEnabled,
  onToggleZoneStatus,
  onUpdateThresholds,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  onToggleZoneEnabled: (id: AirZoneId) => void;
  onToggleZoneStatus: (id: AirZoneId) => void;
  onUpdateThresholds: (next: AirQualityThresholds) => void;
}) {
  const chartData = metrics.airReadings
    .filter((r) => r.status === "ONLINE")
    .map((r) => ({
      zone: r.label,
      "PM2.5 (µg/m³)": Number((r.pm25 ?? 0).toFixed(1)),
      "PM10 (µg/m³)": Number((r.pm10 ?? 0).toFixed(1)),
    }));

  return (
    <div className="space-y-6">
      {/* Zone Placement & Illustrative Thresholds */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <MapPin className="size-4 text-primary" /> Virtual air quality sensor placement
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Deploy or disconnect PM2.5, PM10, CO, CO₂, NO₂, SO₂ &amp; Temp/RH nodes across facility zones.
          </p>
          <div className="mt-4 divide-y divide-border rounded-md border border-border">
            {state.airZones.map((z) => (
              <div key={z.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <Switch checked={z.enabled} onCheckedChange={() => onToggleZoneEnabled(z.id)} aria-label={`Enable ${z.label}`} />
                  <span className="font-medium">{z.label}</span>
                  <span className="font-mono text-muted-foreground">({z.sensorId})</span>
                </label>
                {z.enabled && (
                  <Button
                    type="button"
                    size="sm"
                    variant={z.status === "ONLINE" ? "outline" : "destructive"}
                    onClick={() => onToggleZoneStatus(z.id)}
                  >
                    {z.status === "ONLINE" ? <><Wifi className="size-3" /> ONLINE</> : <><WifiOff className="size-3" /> {z.status}</>}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Sliders className="size-4 text-primary" /> Configurable warning thresholds (Illustrative)
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Simulation thresholds are illustrative only. For physical operations, configure limits per CPCB / SPCB and OSHA/factory standards.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <ThresholdField
              id="thr-pm25"
              label="PM2.5 (µg/m³)"
              value={state.airThresholds.pm25UgM3}
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, pm25UgM3: v })}
            />
            <ThresholdField
              id="thr-pm10"
              label="PM10 (µg/m³)"
              value={state.airThresholds.pm10UgM3}
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, pm10UgM3: v })}
            />
            <ThresholdField
              id="thr-co"
              label="CO (ppm)"
              value={state.airThresholds.coPpm}
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, coPpm: v })}
            />
            <ThresholdField
              id="thr-co2"
              label="CO₂ (ppm)"
              value={state.airThresholds.co2Ppm}
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, co2Ppm: v })}
            />
            <ThresholdField
              id="thr-no2"
              label="NO₂ (ppm)"
              value={state.airThresholds.no2Ppm}
              step="0.01"
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, no2Ppm: v })}
            />
            <ThresholdField
              id="thr-so2"
              label="SO₂ (ppm)"
              value={state.airThresholds.so2Ppm}
              step="0.01"
              onChange={(v) => onUpdateThresholds({ ...state.airThresholds, so2Ppm: v })}
            />
          </div>
        </section>
      </div>

      {/* Zone PM Trend Comparison */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <h3 className="text-base font-semibold">Zone-wise particulate concentration comparison</h3>
        <div className="mt-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="zone" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="PM2.5 (µg/m³)" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="PM10 (µg/m³)" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Live Zone Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {metrics.airReadings.map((r) => (
          <article key={r.zoneId} className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h4 className="font-semibold">{r.label}</h4>
                <p className="font-mono text-xs text-muted-foreground">{r.sensorId}</p>
              </div>
              <span className={r.status === "ONLINE" ? "rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-medium text-primary" : "rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive"}>
                {r.status}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <Metric label="PM2.5" value={r.pm25 !== null ? `${r.pm25.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
              <Metric label="PM10" value={r.pm10 !== null ? `${r.pm10.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
              <Metric label="CO" value={r.coPpm !== null ? `${r.coPpm.toFixed(2)} ppm` : "UNAVAILABLE"} />
              <Metric label="CO₂" value={r.co2Ppm !== null ? `${r.co2Ppm.toFixed(0)} ppm` : "UNAVAILABLE"} />
              <Metric label="NO₂ / SO₂" value={r.no2Ppm !== null && r.so2Ppm !== null ? `${r.no2Ppm.toFixed(3)} / ${r.so2Ppm.toFixed(3)} ppm` : "UNAVAILABLE"} />
              <Metric label="Temp / RH" value={r.temperatureC !== null && r.humidityPct !== null ? `${r.temperatureC.toFixed(1)} °C · ${r.humidityPct.toFixed(0)}%` : "UNAVAILABLE"} />
            </div>
            {r.alerts.length > 0 && (
              <div className="mt-3 space-y-1">
                {r.alerts.map((al, i) => (
                  <p key={i} className="flex items-center gap-1.5 text-xs text-destructive">
                    <AlertTriangle className="size-3.5 shrink-0" /> {al}
                  </p>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function ThresholdField({
  id,
  label,
  value,
  step = "1",
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  step?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input
        id={id}
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n) && n >= 0) onChange(n);
        }}
      />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const unavail = value === "UNAVAILABLE";
  return (
    <div className="rounded border border-border bg-background px-2.5 py-1.5">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <span className={unavail ? "font-semibold text-destructive" : "font-semibold tabular-nums"}>{value}</span>
    </div>
  );
}
