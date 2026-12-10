import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Car, Cpu, Recycle, Scale, ShieldAlert, Trash2, Zap } from "lucide-react";
import { SiteHeader } from "@/components/eco/site-header";
import { Button } from "@/components/ui/button";
import { SmartVehicleSim } from "@/components/iot/SmartVehicleSim";
import { SmartElectricitySim } from "@/components/iot/SmartElectricitySim";
import { SmartFoodScaleSim } from "@/components/iot/SmartFoodScaleSim";
import { SmartWasteBinSim } from "@/components/iot/SmartWasteBinSim";
import { CATEGORY_LABELS } from "@/lib/carbon-calculator";
import { clearSensorRecords, deleteSensorRecord, useSensorRecords } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

type LabTab = "vehicle" | "electricity" | "food" | "waste";

const TABS: { id: LabTab; label: string; hw: string; icon: typeof Car }[] = [
  { id: "vehicle", label: "Smart Vehicle", hw: "NEO-6M GPS + ESP32", icon: Car },
  { id: "electricity", label: "Smart Electricity", hw: "PZEM-004T + CT", icon: Zap },
  { id: "food", label: "Smart Food Scale", hw: "5kg Load Cell + HX711", icon: Scale },
  { id: "waste", label: "Smart Waste Bin", hw: "HC-SR04 + Load Cell", icon: Recycle },
];

export default function IoTLabPage() {
  const [tab, setTab] = useState<LabTab>("vehicle");
  const records = useSensorRecords();
  const simRecords = records.filter((r) => r.dataSource === "SIMULATED");

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        {/* Persistent Simulation Mode Banner */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/30 bg-surface-soft px-4 py-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-xs font-bold tracking-wide uppercase text-primary">
                SIMULATION MODE — VIRTUAL SENSOR DATA
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Readings generated here come from virtual ESP32 sensor models, not connected physical hardware. All saved values are tagged{" "}
                <span className="font-mono font-semibold text-foreground">SIMULATED</span> and computed via EcoTrack&apos;s central factor registry.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link to="/#dashboard">
              View Dashboard <ArrowRight />
            </Link>
          </Button>
        </div>

        <div className="max-w-3xl">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
            <Cpu className="size-3.5" /> EcoTrack Virtual IoT Lab
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">
            Interactive hardware telemetry simulators
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Test four virtual ESP32 hardware nodes, simulate sensor faults or realistic scenarios, and stream validated readings through the shared EcoTrack calculation pipeline.
          </p>
        </div>

        {/* Module Selector */}
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="Virtual IoT hardware modules">
          {TABS.map((item) => {
            const Icon = item.icon;
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                  selected
                    ? "border-primary bg-card shadow-sm"
                    : "border-border bg-card/60 hover:bg-card",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-md",
                    selected ? "bg-primary text-primary-foreground" : "bg-secondary text-primary",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{item.hw}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Module */}
        <div className="mt-6">
          {tab === "vehicle" && <SmartVehicleSim />}
          {tab === "electricity" && <SmartElectricitySim />}
          {tab === "food" && <SmartFoodScaleSim />}
          {tab === "waste" && <SmartWasteBinSim />}
        </div>

        {/* Central Integration Log */}
        <section className="mt-10 rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6" aria-label="Sensor integration log">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase text-primary">Central Sensor Data Integration</p>
              <h2 className="mt-1 text-lg font-semibold">Simulation history &amp; telemetry feed</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Pipeline: Virtual Sensor → Validation → Integration Service → EcoTrack Calculation Engine → Repository
              </p>
            </div>
            {simRecords.length > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={() => clearSensorRecords("SIMULATED")}>
                <Trash2 /> Clear simulation log
              </Button>
            )}
          </div>

          {simRecords.length === 0 ? (
            <p className="mt-5 rounded-md border border-dashed border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
              No sensor readings saved yet. Start a simulation above and save a reading to inspect the integrated payload here.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    {["Source", "Device ID", "Category", "Measurement", "Factor Ref", "Calculated CO₂", "Timestamp", ""].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {simRecords.map((r) => (
                    <tr key={r.recordId} className="border-t border-border">
                      <td className="px-3 py-2">
                        <span className="rounded bg-surface-soft px-1.5 py-0.5 font-semibold text-primary">
                          {r.dataSource}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono">{r.deviceId}</td>
                      <td className="px-3 py-2">
                        <span className="font-medium">{CATEGORY_LABELS[r.activityCategory]}</span>
                        <div className="text-muted-foreground">{r.summaryLabel}</div>
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {r.measurementValue} {r.measurementUnit}
                      </td>
                      <td className="px-3 py-2 font-mono">{r.emissionFactorId ?? "—"}</td>
                      <td className="px-3 py-2 font-semibold tabular-nums">
                        {r.calculatedCo2 === null
                          ? "Not quantified"
                          : `${r.calculatedCo2.toFixed(4)} ${r.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}`}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(r.timestamp).toLocaleTimeString("en-IN")}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label="Delete reading"
                          onClick={() => deleteSensorRecord(r.recordId)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
