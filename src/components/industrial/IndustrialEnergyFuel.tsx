import { Fuel, Gauge, Power, Wifi, WifiOff, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { INDUSTRIAL_FUEL_FACTORS } from "@/lib/carbon-calculator";
import type { IndustrialFactoryState, IndustrialMetricsSummary } from "@/lib/industrial-simulation";

export function IndustrialEnergyFuel({
  state,
  metrics,
  onToggleMachine,
  onToggleEnergySensor,
  onUpdateSchedule,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  onToggleMachine: (id: string) => void;
  onToggleEnergySensor: (id: string) => void;
  onUpdateSchedule: (id: string, operatingHoursPerDay: number, idleHoursPerDay: number) => void;
}) {
  const dailyKwhTotal = metrics.machineTelemetry.reduce((s, t) => s + (t.dailyKwh ?? 0), 0);

  return (
    <div className="space-y-6">
      {/* Three-phase Plant Meter & Smart Fuel Flow */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-foreground p-6 text-background shadow-sm">
          <div className="flex items-center justify-between text-xs text-background/70">
            <span className="flex items-center gap-1.5 font-semibold uppercase text-accent">
              <Zap className="size-3.5" /> Three-Phase Energy Meter + CT + PLC Gateway
            </span>
            <span>415 V AC 3φ (Simulated)</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-background/65">Line Voltage (V_L)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{state.threePhaseVoltageV.toFixed(1)} V</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Line Current (I_L)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.threePhaseCurrentA.toFixed(1)} A</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Power Factor (PF)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.weightedPowerFactor.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Active Power (P)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{metrics.totalActivePowerKw.toFixed(1)} kW</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Scheduled Daily Energy</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{dailyKwhTotal.toFixed(0)} kWh</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Electricity CO₂ (CEA)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{metrics.totalElectricityCo2Daily.toFixed(1)} kgCO₂/d</p>
            </div>
          </div>
          <p className="mt-4 border-t border-background/15 pt-3 font-mono text-[11px] text-background/75">
            P = √3 × V_L × I_L × PF · Electricity CO₂ = kWh × 0.675 kgCO₂/kWh (CEA FY2025–26)
          </p>
        </section>

        <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <Fuel className="size-4" /> Smart Fuel Flow Meter &amp; Direct Combustion
            </p>
            <span className="rounded bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-primary">
              IPCC 2006 + AR6 GWP100
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-md border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Active Fuel CO₂e Rate</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.totalDirectCo2eHourly.toFixed(1)} kg/h</p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Daily Fuel CO₂e</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{metrics.totalDirectCo2eDaily.toFixed(1)} kg/d</p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Live Metered Run Time</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{state.cumulativeElapsedHr.toFixed(2)} h</p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">Live Accumulated kWh</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{state.cumulativeKwh.toFixed(2)} kWh</p>
            </div>
          </div>
        </section>
      </div>

      {/* Per-Machine Load, Operating Schedule & Meter Fault Toggle */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <Gauge className="size-4 text-primary" /> Machine power, fuel &amp; operating schedule controls
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                {["Machine", "Switch", "Meter Sensor", "Active kW", "Hrs / day", "Idle h/day", "Fuel / day", "Elec CO₂", "Fuel CO₂e"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.machines.map((m, idx) => {
                const t = metrics.machineTelemetry[idx]!;
                return (
                  <tr key={m.id} className="border-t border-border">
                    <td className="px-3 py-2.5 font-medium">{m.name}</td>
                    <td className="px-3 py-2.5">
                      <Switch checked={m.running} onCheckedChange={() => onToggleMachine(m.id)} aria-label={`Switch ${m.name}`} />
                    </td>
                    <td className="px-3 py-2.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={m.energySensorStatus === "ONLINE" ? "outline" : "destructive"}
                        onClick={() => onToggleEnergySensor(m.id)}
                      >
                        {m.energySensorStatus === "ONLINE" ? <><Wifi className="size-3" /> ONLINE</> : <><WifiOff className="size-3" /> OFFLINE</>}
                      </Button>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {t.activePowerKw !== null ? `${t.activePowerKw.toFixed(1)} kW` : <span className="text-destructive">UNAVAILABLE</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <Input
                        type="number"
                        min="0"
                        max="24"
                        step="0.5"
                        className="h-8 w-20"
                        value={m.operatingHoursPerDay}
                        aria-label={`${m.name} operating hours`}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0 && v <= 24) onUpdateSchedule(m.id, v, Math.min(v, m.idleHoursPerDay));
                        }}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <Input
                        type="number"
                        min="0"
                        max={m.operatingHoursPerDay}
                        step="0.5"
                        className="h-8 w-20"
                        value={m.idleHoursPerDay}
                        aria-label={`${m.name} idle hours`}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0 && v <= m.operatingHoursPerDay) onUpdateSchedule(m.id, m.operatingHoursPerDay, v);
                        }}
                      />
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {m.fuelType === "none" ? "—" : `${t.dailyFuel.toFixed(1)} ${INDUSTRIAL_FUEL_FACTORS[m.fuelType].unit}`}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {t.electricityCo2Daily !== null ? `${t.electricityCo2Daily.toFixed(1)} kg` : <span className="text-destructive">UNAVAILABLE</span>}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{t.directCo2eDaily.toFixed(1)} kg</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Power className="size-3.5 text-primary" /> Switching machines or adjusting load/hours immediately recalculates the Industrial Dashboard and Recommendations.
        </p>
      </section>
    </div>
  );
}
