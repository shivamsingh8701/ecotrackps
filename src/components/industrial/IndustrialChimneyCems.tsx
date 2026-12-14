import { Flame, Pause, Play, Radio, RotateCcw, Square, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { INDUSTRIAL_FUEL_FACTORS, integrateTimeWeightedMass, type IndustrialFuelId } from "@/lib/carbon-calculator";
import type { CemsSensorKey, IndustrialFactoryState, IndustrialMetricsSummary } from "@/lib/industrial-simulation";
import { cn } from "@/lib/utils";

export function IndustrialChimneyCems({
  state,
  metrics,
  onStart,
  onPause,
  onResume,
  onStop,
  onReset,
  onAdjustLoad,
  onAdjustFuel,
  onFuelChange,
  onToggleAbnormal,
  onToggleSensor,
  onToggleAuxSensor,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReset: () => void;
  onAdjustLoad: (deltaPct: number) => void;
  onAdjustFuel: (deltaMult: number) => void;
  onFuelChange: (fuel: Exclude<IndustrialFuelId, "none">) => void;
  onToggleAbnormal: () => void;
  onToggleSensor: (key: CemsSensorKey) => void;
  onToggleAuxSensor: (key: "pressureSensorOnline" | "moistureSensorOnline" | "o2SensorOnline" | "applyO2Correction") => void;
}) {
  const { cems } = metrics;
  const activeFuel =
    state.chimneyFuelOverride ??
    state.machines.find((m) => m.chimneyId === "CHIM-01")?.fuelType ??
    "natural_gas";

  const plumeOpacity = state.simStatus === "STOPPED" ? 0.1 : Math.min(0.95, 0.25 + ((cems.pm25UgM3 ?? 40) / 140) * 0.65);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Continuous Emission Monitoring System (CEMS · Simulated)</p>
            <h2 className="mt-1 text-xl font-semibold">Chimney Stack CHIM-01 &amp; Exhaust Probe Assembly</h2>
          </div>
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", state.simStatus === "RUNNING" ? "bg-surface-soft text-primary" : "bg-muted text-muted-foreground")}>
            <Radio className="size-3.5" /> {state.simStatus}
          </span>
        </div>

        {/* Interactive Chimney SVG */}
        <div className="mt-5 rounded-md border border-border bg-surface-soft/50 p-4">
          <svg viewBox="0 0 640 245" className="w-full" role="img" aria-label="Industrial chimney and CEMS sensor assembly">
            {/* Sky / ground */}
            <rect x="0" y="0" width="640" height="245" rx="8" fill="var(--background)" />
            <line x1="20" y1="220" x2="620" y2="220" stroke="var(--border)" strokeWidth="2" />

            {/* Exhaust Plume */}
            <g style={{ opacity: plumeOpacity, transition: "opacity 350ms ease" }}>
              <circle cx="170" cy="48" r="18" fill={state.highParticulateFault ? "var(--chart-5)" : "var(--muted-foreground)"} fillOpacity="0.28" />
              <circle cx="205" cy="36" r="24" fill={state.highParticulateFault ? "var(--chart-5)" : "var(--muted-foreground)"} fillOpacity="0.22" />
              <circle cx="250" cy="28" r="28" fill={state.highParticulateFault ? "var(--chart-5)" : "var(--muted-foreground)"} fillOpacity="0.16" />
            </g>

            {/* Boiler / Plant Base */}
            <rect x="42" y="158" width="90" height="62" rx="4" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
            <text x="87" y="193" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--foreground)">BOILER / DG</text>
            <rect x="132" y="176" width="22" height="28" fill="var(--muted)" stroke="var(--border)" />

            {/* Chimney Stack */}
            <polygon points="148,220 156,64 184,64 192,220" fill="var(--card)" stroke="var(--border)" strokeWidth="2.5" />
            <rect x="153" y="60" width="34" height="7" rx="2" fill="var(--primary)" />

            {/* Heated Gas Sampling Probe + Pitot */}
            <line x1="172" y1="112" x2="255" y2="112" stroke="var(--primary)" strokeWidth="3" />
            <circle cx="172" cy="112" r="5" fill={state.cemsSensors.probe.status === "ONLINE" ? "var(--primary)" : "var(--destructive)"} />
            <text x="200" y="104" fontSize="9" fontWeight="600" fill="var(--foreground)">1. Gas Probe + Flow</text>

            {/* CEMS Analyzer Cabinet */}
            <rect x="255" y="84" width="165" height="96" rx="6" fill="var(--card)" stroke="var(--primary)" strokeWidth="1.5" />
            <text x="337" y="101" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--primary)">CEMS ANALYZER RACK</text>
            <text x="266" y="119" fontSize="8.5" fill="var(--foreground)">• 2. NDIR CO₂: {cems.co2Pct !== null ? `${cems.co2Pct.toFixed(1)}%` : "N/A"}</text>
            <text x="266" y="133" fontSize="8.5" fill="var(--foreground)">• 3. EC CO: {cems.coPpm !== null ? `${cems.coPpm.toFixed(0)} ppm` : "N/A"}</text>
            <text x="266" y="147" fontSize="8.5" fill="var(--foreground)">• 4. EC NOx: {cems.noxPpm !== null ? `${cems.noxPpm.toFixed(0)} ppm` : "N/A"}</text>
            <text x="266" y="161" fontSize="8.5" fill="var(--foreground)">• 5. EC SO₂: {cems.so2Ppm !== null ? `${cems.so2Ppm.toFixed(0)} ppm` : "N/A"}</text>
            <text x="266" y="174" fontSize="8.5" fill="var(--foreground)">• 6. Optical PM2.5: {cems.pm25UgM3 !== null ? `${cems.pm25UgM3.toFixed(0)} µg/m³` : "N/A"}</text>

            {/* PLC / Gateway */}
            <line x1="420" y1="132" x2="462" y2="132" stroke="var(--primary)" strokeWidth="2" strokeDasharray="4 3" />
            <rect x="462" y="96" width="150" height="72" rx="6" fill="var(--foreground)" />
            <text x="537" y="117" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--accent)">9. INDUSTRIAL PLC / SIM</text>
            <text x="537" y="134" textAnchor="middle" fontSize="8.5" fill="var(--background)">10. Gateway: MQTT/Modbus</text>
            <text x="537" y="151" textAnchor="middle" fontSize="8.5" fill="var(--background)">
              7. Temp: {cems.temperatureC !== null ? `${cems.temperatureC.toFixed(0)} °C` : "ERR"} · 8. Flow: {cems.actualFlowM3PerHr !== null ? `${cems.actualFlowM3PerHr.toFixed(0)}` : "ERR"}
            </text>
          </svg>
        </div>

        {/* Live Concentrations & Calculated Mass Emissions */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatBox
            label="CO₂ (NDIR)"
            value={cems.co2Pct !== null ? `${cems.co2Pct.toFixed(2)} %` : "UNAVAILABLE"}
            sub={cems.co2Pct !== null ? `${Math.round(cems.co2Pct * 10000).toLocaleString()} ppm` : "Sensor offline"}
          />
          <StatBox
            label="CO (Electrochemical)"
            value={cems.coPpm !== null ? `${cems.coPpm.toFixed(1)} ppm` : "UNAVAILABLE"}
            sub={cems.massEmissions.coKgPerHr !== null ? `${cems.massEmissions.coMgPerNm3?.toFixed(1)} mg/Nm³ · ${cems.massEmissions.coKgPerHr.toFixed(3)} kg/h` : "Mass rate unavailable"}
          />
          <StatBox
            label="Total NOx (NO + NO₂)"
            value={cems.noxPpm !== null ? `${cems.noxPpm.toFixed(1)} ppm` : "UNAVAILABLE"}
            sub={
              cems.noPpm !== null && cems.no2Ppm !== null
                ? `NO: ${cems.noPpm.toFixed(0)} · NO₂: ${cems.no2Ppm.toFixed(0)} ppm${
                    cems.massEmissions.noxKgPerHr !== null ? ` · ${cems.massEmissions.noxKgPerHr.toFixed(3)} kg/h` : ""
                  }`
                : "Mass rate unavailable"
            }
          />
          <StatBox
            label="SO₂ (Electrochemical)"
            value={cems.so2Ppm !== null ? `${cems.so2Ppm.toFixed(1)} ppm` : "UNAVAILABLE"}
            sub={cems.massEmissions.so2KgPerHr !== null ? `${cems.massEmissions.so2MgPerNm3?.toFixed(1)} mg/Nm³ · ${cems.massEmissions.so2KgPerHr.toFixed(3)} kg/h` : "Mass rate unavailable"}
          />
          <StatBox
            label="PM2.5 (Optical)"
            value={cems.pm25UgM3 !== null ? `${cems.pm25UgM3.toFixed(1)} µg/m³` : "UNAVAILABLE"}
            sub={cems.massEmissions.pm25KgPerHr !== null ? `${cems.massEmissions.pm25KgPerHr.toFixed(4)} kg/h mass rate` : "Mass rate unavailable"}
          />
          <StatBox
            label="PM10 (Optical)"
            value={cems.pm10UgM3 !== null ? `${cems.pm10UgM3.toFixed(1)} µg/m³` : "UNAVAILABLE"}
            sub={cems.massEmissions.pm10KgPerHr !== null ? `${cems.massEmissions.pm10KgPerHr.toFixed(4)} kg/h mass rate` : "Mass rate unavailable"}
          />
          <StatBox
            label="Exhaust Temp & O₂"
            value={cems.temperatureC !== null ? `${cems.temperatureC.toFixed(1)} °C` : "UNAVAILABLE"}
            sub={`O₂ meas: ${cems.o2MeasuredPct !== null ? `${cems.o2MeasuredPct.toFixed(1)}%` : "UNAVAILABLE"} · Ref: ${state.o2ReferencePct}%`}
          />
          <StatBox
            label="Dry Normal Flow"
            value={cems.massEmissions.dryNormalFlowNm3PerHr !== null ? `${cems.massEmissions.dryNormalFlowNm3PerHr.toFixed(0)} Nm³/h` : "INSUFFICIENT DATA"}
            sub={`Actual: ${cems.actualFlowM3PerHr !== null ? `${cems.actualFlowM3PerHr.toFixed(0)} m³/h` : "UNAVAILABLE"}`}
          />
        </div>

        {/* Calculation Method Transparency & Time-Weighted Mass Integration */}
        <div className="mt-4 rounded-md border border-border bg-background p-3.5 text-xs leading-5 text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-foreground">Stack Mass Emission Method &amp; Normalization Status</p>
            <span className={cems.massEmissions.status === "VALID" ? "rounded bg-surface-soft px-2 py-0.5 font-semibold text-primary" : "rounded bg-destructive/10 px-2 py-0.5 font-semibold text-destructive"}>
              {cems.massEmissions.status}
            </span>
          </div>
          <p className="mt-1 font-mono">
            Q_normal,dry = Q_actual × ({cems.massEmissions.normalTempK} K / T_K) × (P_abs / {cems.massEmissions.normalPressureKpa} kPa) × (1 − B_ws) · Molar vol = {cems.massEmissions.molarVolumeM3PerKmol.toFixed(3)} m³/kmol
          </p>
          <p className="mt-1">
            P = {cems.pressureKpa !== null ? `${cems.pressureKpa} kPa` : "MISSING"}, B_ws = {cems.moistureFraction !== null ? `${(cems.moistureFraction * 100).toFixed(0)}%` : "MISSING"}, O₂ correction = {state.applyO2Correction ? (cems.massEmissions.o2CorrectionFactor !== null ? `×${cems.massEmissions.o2CorrectionFactor.toFixed(2)} (ref ${state.o2ReferencePct}%)` : "INCOMPLETE") : "Disabled"}.
            {cems.massEmissions.missingInputs.length > 0 && (
              <span className="font-medium text-destructive"> Missing: {cems.massEmissions.missingInputs.join(", ")}.</span>
            )}
          </p>
          {(() => {
            const noxInt = integrateTimeWeightedMass(state.massSamples.map((s) => ({ timestampMs: s.timestampMs, rateKgPerHr: s.noxKgPerHr })));
            return (
              <p className="mt-1 text-foreground">
                Time-weighted NOx mass integration ({state.massSamples.length} samples):{" "}
                {noxInt.totalKg !== null ? `${noxInt.totalKg.toFixed(5)} kg over ${noxInt.integratedHours.toFixed(3)} h` : "Start monitoring to accumulate ≥2 time-aligned samples."}
              </p>
            );
          })()}
        </div>

        {/* Simulation Controls */}
        <div className="mt-5 flex flex-wrap gap-2">
          {state.simStatus !== "RUNNING" ? (
            <Button type="button" onClick={state.simStatus === "PAUSED" ? onResume : onStart}>
              <Play /> {state.simStatus === "PAUSED" ? "Resume monitoring" : "Start monitoring"}
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={onPause}>
              <Pause /> Pause monitoring
            </Button>
          )}
          <Button type="button" variant="destructive" onClick={onStop} disabled={state.simStatus === "STOPPED"}>
            <Square /> Stop
          </Button>
          <Button type="button" variant="outline" onClick={onReset}>
            <RotateCcw /> Reset
          </Button>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-semibold">
            <Flame className="size-4 text-primary" /> Process &amp; combustion controls
          </h3>
          <div className="mt-4 space-y-4">
            <div>
              <Label className="mb-1.5 block text-xs">Production load adjustment</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => onAdjustLoad(-15)}>Decrease load (-15%)</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => onAdjustLoad(15)}>Increase load (+15%)</Button>
              </div>
            </div>
            <div>
              <Label className="mb-1.5 block text-xs">Fuel consumption trim</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => onAdjustFuel(-0.15)}>Decrease fuel</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => onAdjustFuel(0.2)}>Increase fuel</Button>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="chimney-fuel">Chimney boiler/burner fuel</Label>
              <Select value={activeFuel === "none" ? "natural_gas" : activeFuel} onValueChange={(v) => onFuelChange(v as Exclude<IndustrialFuelId, "none">)}>
                <SelectTrigger id="chimney-fuel"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.values(INDUSTRIAL_FUEL_FACTORS).map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button type="button" size="sm" variant={state.abnormalEmissions ? "destructive" : "outline"} onClick={onToggleAbnormal}>
                {state.abnormalEmissions ? "Clear Abnormal Emissions" : "Simulate Abnormal Emissions"}
              </Button>
            </div>
            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <p className="font-semibold text-foreground">Optional Normalization Inputs (Section C9)</p>
              <label className="flex items-center justify-between gap-2">
                <span>Pressure Transmitter (CEMS-PT-ABS)</span>
                <Switch checked={state.pressureSensorOnline} onCheckedChange={() => onToggleAuxSensor("pressureSensorOnline")} />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Moisture Analyzer (CEMS-H2O-M)</span>
                <Switch checked={state.moistureSensorOnline} onCheckedChange={() => onToggleAuxSensor("moistureSensorOnline")} />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>O₂ Analyzer (CEMS-O2-ANL)</span>
                <Switch checked={state.o2SensorOnline} onCheckedChange={() => onToggleAuxSensor("o2SensorOnline")} />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>Apply Reference O₂ Correction</span>
                <Switch checked={state.applyO2Correction} onCheckedChange={() => onToggleAuxSensor("applyO2Correction")} />
              </label>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">CEMS sensor assembly &amp; fault toggle</h3>
          <p className="mt-1 text-xs text-muted-foreground">Click any sensor to simulate disconnection or restore it.</p>
          <div className="mt-3 divide-y divide-border rounded-md border border-border">
            {Object.values(state.cemsSensors).map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-muted-foreground">{s.id} · {s.hardwareSpec}</p>
                </div>
                <Button type="button" size="sm" variant={s.status === "ONLINE" ? "outline" : "destructive"} onClick={() => onToggleSensor(s.key)}>
                  {s.status === "ONLINE" ? <><Wifi className="size-3" /> ONLINE</> : <><WifiOff className="size-3" /> {s.status}</>}
                </Button>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}

function StatBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  const unavailable = value === "UNAVAILABLE";
  return (
    <div className={unavailable ? "rounded-md border border-destructive/40 bg-destructive/5 p-3" : "rounded-md border border-border bg-background p-3"}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={unavailable ? "mt-1 text-sm font-semibold text-destructive" : "mt-1 text-base font-semibold tabular-nums"}>{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}
