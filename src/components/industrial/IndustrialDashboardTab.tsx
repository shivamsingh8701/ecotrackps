import { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, Factory, Gauge, Radio, ShieldCheck, Wifi, Zap } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { IndustrialFactoryState, IndustrialMetricsSummary } from "@/lib/industrial-simulation";
import { useIndustrialRecords } from "@/lib/industrial-integration";

const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function IndustrialDashboardTab({
  state,
  metrics,
  onSaveSnapshot,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  onSaveSnapshot: () => void;
}) {
  const [scopeFilter, setScopeFilter] = useState("factory");
  const [pollutantFilter, setPollutantFilter] = useState("all");
  const [reportWindow, setReportWindow] = useState<"daily" | "weekly" | "monthly">("daily");
  const [dateFilter, setDateFilter] = useState("");
  const storedRecords = useIndustrialRecords();

  const windowMultiplier = reportWindow === "daily" ? 1 : reportWindow === "weekly" ? 7 : 30;

  const filteredMachines = useMemo(() => {
    return state.machines
      .map((m, idx) => ({ m, t: metrics.machineTelemetry[idx]! }))
      .filter(({ m }) => {
        if (scopeFilter === "factory") return true;
        if (scopeFilter === "unit-a") return m.productionUnitId === "UNIT-A";
        if (scopeFilter === "unit-b") return m.productionUnitId === "UNIT-B";
        if (scopeFilter === "chimney") return m.chimneyId === "CHIM-01";
        return m.id === scopeFilter;
      });
  }, [state.machines, metrics.machineTelemetry, scopeFilter]);

  const scopedDirectDaily = filteredMachines.reduce((s, x) => s + x.t.directCo2eDaily, 0);
  const scopedElecDaily = filteredMachines.reduce((s, x) => s + (x.t.electricityCo2Daily ?? 0), 0);
  const scopedTotalDaily = scopedDirectDaily + scopedElecDaily;
  const scopedFuelDaily = filteredMachines.reduce((s, x) => s + x.t.dailyFuel, 0);

  const machineChartData = filteredMachines.map(({ m, t }) => ({
    name: m.name.replace(/ #\d+$/, ""),
    "Direct Fuel (kgCO₂e/d)": Number((t.directCo2eDaily * windowMultiplier).toFixed(2)),
    "Electricity (kgCO₂/d)": Number(((t.electricityCo2Daily ?? 0) * windowMultiplier).toFixed(2)),
  }));

  const filteredLogs = useMemo(() => {
    return storedRecords.filter((r) => {
      if (dateFilter && !r.timestamp.startsWith(dateFilter)) return false;
      if (pollutantFilter !== "all" && !r.pollutantOrMeasurement.toLowerCase().includes(pollutantFilter)) return false;
      return true;
    });
  }, [storedRecords, dateFilter, pollutantFilter]);

  return (
    <div className="space-y-6">
      {/* Scope & Filters */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.2fr)]">
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="ind-scope">Monitoring scope</Label>
            <Select value={scopeFilter} onValueChange={setScopeFilter}>
              <SelectTrigger id="ind-scope"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="factory">Entire Factory ({state.factoryName})</SelectItem>
                <SelectItem value="unit-a">Production Unit A (Thermal &amp; Power)</SelectItem>
                <SelectItem value="unit-b">Production Unit B (Machining)</SelectItem>
                <SelectItem value="chimney">Chimney Stack CHIM-01 / Outlet OUT-01</SelectItem>
                {state.machines.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    Machine: {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="ind-report-window">Report horizon</Label>
            <Select value={reportWindow} onValueChange={(v) => setReportWindow(v as "daily" | "weekly" | "monthly")}>
              <SelectTrigger id="ind-report-window"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily report (× 1)</SelectItem>
                <SelectItem value="weekly">Weekly projection (× 7)</SelectItem>
                <SelectItem value="monthly">Monthly projection (× 30)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="ind-pollutant-filter">Pollutant / log filter</Label>
            <Select value={pollutantFilter} onValueChange={setPollutantFilter}>
              <SelectTrigger id="ind-pollutant-filter"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All parameters</SelectItem>
                <SelectItem value="pm">Particulate Matter (PM2.5 / PM10)</SelectItem>
                <SelectItem value="nox">NOx</SelectItem>
                <SelectItem value="so2">SO₂</SelectItem>
                <SelectItem value="co2">CO₂ / CO₂e</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="ind-date-filter">Log date filter</Label>
            <div className="flex min-w-0 gap-2">
              <Input id="ind-date-filter" type="date" className="min-w-0 flex-1" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
              <Button type="button" variant="outline" className="shrink-0" onClick={onSaveSnapshot}>
                Log snapshot
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* GHG KPIs (Strictly separate from non-GHG air pollutants) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          icon={<Factory className="size-4" />}
          label={`Total CO₂e (${reportWindow})`}
          value={`${fmt.format(scopedTotalDaily * windowMultiplier)} kg`}
          sub={`${fmt.format(metrics.totalCo2eHourly)} kgCO₂e/h active rate`}
          highlight
        />
        <KpiCard
          icon={<Gauge className="size-4" />}
          label="Direct fuel CO₂e"
          value={`${fmt.format(scopedDirectDaily * windowMultiplier)} kg`}
          sub={`Fuel burned: ${fmt.format(scopedFuelDaily * windowMultiplier)} units`}
        />
        <KpiCard
          icon={<Zap className="size-4" />}
          label="Electricity CO₂"
          value={`${fmt.format(scopedElecDaily * windowMultiplier)} kg`}
          sub={`CEA Grid factor: 0.675 kgCO₂/kWh`}
        />
        <KpiCard
          icon={<Wifi className="size-4" />}
          label="Sensor connectivity"
          value={`${metrics.onlineSensorsCount} / ${metrics.totalSensorsCount}`}
          sub={metrics.onlineSensorsCount < metrics.totalSensorsCount ? "Disconnected sensors flagged" : "All virtual sensors online"}
        />
        <KpiCard
          icon={<AlertTriangle className="size-4" />}
          label="Active environmental alerts"
          value={`${metrics.alerts.length}`}
          sub={metrics.alerts.length === 0 ? "Within simulated thresholds" : "Inspect alerts below"}
        />
      </div>

      {/* Chimney CEMS Separate Pollutant Readouts */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Chimney CHIM-01 · Separate Pollutant Telemetry</p>
            <h3 className="mt-1 text-lg font-semibold">Stack concentrations &amp; exhaust parameters</h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="size-3.5" /> Pollutants are never merged into CO₂e
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
          <PollutantTile label="CO₂" value={metrics.cems.co2Pct !== null ? `${metrics.cems.co2Pct.toFixed(2)} %` : "UNAVAILABLE"} />
          <PollutantTile label="CO" value={metrics.cems.coPpm !== null ? `${metrics.cems.coPpm.toFixed(0)} ppm` : "UNAVAILABLE"} />
          <PollutantTile label="NOx" value={metrics.cems.noxPpm !== null ? `${metrics.cems.noxPpm.toFixed(0)} ppm` : "UNAVAILABLE"} />
          <PollutantTile label="SO₂" value={metrics.cems.so2Ppm !== null ? `${metrics.cems.so2Ppm.toFixed(0)} ppm` : "UNAVAILABLE"} />
          <PollutantTile label="PM2.5" value={metrics.cems.pm25UgM3 !== null ? `${metrics.cems.pm25UgM3.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
          <PollutantTile label="PM10" value={metrics.cems.pm10UgM3 !== null ? `${metrics.cems.pm10UgM3.toFixed(1)} µg/m³` : "UNAVAILABLE"} />
          <PollutantTile label="Exhaust Temp" value={metrics.cems.temperatureC !== null ? `${metrics.cems.temperatureC.toFixed(1)} °C` : "UNAVAILABLE"} />
          <PollutantTile label="Gas Flow" value={metrics.cems.actualFlowM3PerHr !== null ? `${metrics.cems.actualFlowM3PerHr.toFixed(0)} m³/h` : "UNAVAILABLE"} />
        </div>
      </section>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <BarChart3 className="size-4 text-primary" /> Machine-wise GHG breakdown ({reportWindow})
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">Direct combustion CO₂e vs purchased electricity CO₂.</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={machineChartData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Direct Fuel (kgCO₂e/d)" stackId="a" fill="var(--chart-1)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Electricity (kgCO₂/d)" stackId="a" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Radio className="size-4 text-primary" /> Historical emission trend (live simulation ticks)
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Recorded during active simulation ticks or manual snapshots (zero fabricated historical charts).
          </p>
          <div className="mt-4 h-64 w-full">
            {state.trend.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
                Start chimney/plant monitoring or click &quot;Log snapshot&quot; to record live trend points.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={state.trend} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="totalCo2eKgHr" name="Total kgCO₂e/h" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="pm25UgM3" name="Stack PM2.5 (µg/m³)" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Alerts & Persisted Telemetry Log */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-base font-semibold">Environmental &amp; sensor alerts</h3>
          {metrics.alerts.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No active threshold or sensor-fault alerts.</p>
          ) : (
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {metrics.structuredAlerts.map((sa) => (
                <div key={sa.id} className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-semibold text-destructive">
                      <AlertTriangle className="size-3.5 shrink-0" /> [{sa.severity}] {sa.parameter}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {sa.sourceSensor} · {sa.dataMode}
                    </span>
                  </div>
                  <p className="mt-1 text-foreground">
                    Actual: <strong>{sa.actualValue}</strong> (Threshold/Baseline: {sa.thresholdOrBaseline})
                  </p>
                  <p className="mt-0.5 text-muted-foreground">Action: {sa.recommendedAction}</p>
                </div>
              ))}
              {metrics.alerts
                .filter((a) => !a.startsWith("Chimney CHIM-01:"))
                .map((a, i) => (
                  <p key={i} className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {a}
                  </p>
                ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-base font-semibold">Persisted industrial telemetry log</h3>
          {filteredLogs.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No logged snapshots match the current filter. Click &quot;Log snapshot&quot; above to save an industrial reading batch.
            </p>
          ) : (
            <div className="mt-3 max-h-56 overflow-y-auto divide-y divide-border rounded-md border border-border">
              {filteredLogs.slice(0, 12).map((r) => (
                <div key={r.recordId} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold">{r.pollutantOrMeasurement}</span>{" "}
                    <span className="text-muted-foreground">· {r.sensorId} · {r.dataSource}</span>
                  </div>
                  <div className="font-mono font-medium">
                    {r.measurementValue === null ? "UNAVAILABLE" : `${r.measurementValue.toFixed(2)} ${r.unit}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div className={highlight ? "rounded-lg bg-primary p-5 text-primary-foreground shadow-soft" : "rounded-lg border border-border bg-card p-5 shadow-sm"}>
      <p className={highlight ? "flex items-center gap-1.5 text-xs text-primary-foreground/80" : "flex items-center gap-1.5 text-xs text-muted-foreground"}>
        {icon} {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className={highlight ? "mt-1 text-xs text-primary-foreground/75" : "mt-1 text-xs text-muted-foreground"}>{sub}</p>
    </div>
  );
}

function PollutantTile({ label, value }: { label: string; value: string }) {
  const missing = value === "UNAVAILABLE";
  return (
    <div className={missing ? "rounded-md border border-destructive/40 bg-destructive/5 p-3" : "rounded-md border border-border bg-background p-3"}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={missing ? "mt-1 text-xs font-semibold text-destructive" : "mt-1 text-sm font-semibold tabular-nums"}>{value}</p>
    </div>
  );
}
