import { Link } from "react-router-dom";
import { ArrowRight, Cpu, Factory, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  clearSensorRecords,
  deleteSensorRecord,
  summarizeSimulatedRecords,
  useSensorRecords,
} from "@/lib/sensor-integration";
import { CATEGORY_LABELS } from "@/lib/carbon-calculator";

const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function IoTDashboardPanel({ onApplyToCalculator }: { onApplyToCalculator: () => void }) {
  const records = useSensorRecords();
  const simRecords = records.filter((r) => r.dataSource === "SIMULATED");
  const summary = summarizeSimulatedRecords(records);

  return (
    <section className="mt-10 rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6" aria-label="Virtual IoT Lab telemetry">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-surface-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase text-primary">
            <Cpu className="size-3" /> Simulation Mode — Virtual Sensor Data
          </div>
          <h3 className="mt-2 text-lg font-semibold">Virtual IoT Lab sensor readings</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved readings from simulated hardware modules, kept separate from manual entries and calculated through the same factor registry.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {simRecords.length > 0 && (
            <>
              <Button type="button" size="sm" onClick={onApplyToCalculator}>
                Apply to calculator <ArrowRight />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => clearSensorRecords("SIMULATED")}
              >
                <Trash2 /> Clear simulated
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link to="/iot-lab">
              <Cpu /> Open Virtual IoT Lab
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/industrial">
              <Factory /> Industrial Intelligence
            </Link>
          </Button>
        </div>
      </div>

      {simRecords.length === 0 ? (
        <div className="mt-5 rounded-md border border-dashed border-border bg-background px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            No simulated IoT sensor readings saved yet. Run a virtual sensor simulation in the Virtual IoT Lab to transfer telemetry here.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryTile
              label="Vehicle GPS (SIMULATED)"
              primary={`${fmt.format(summary.transport.distanceKm)} km`}
              secondary={`${fmt.format(summary.transport.co2)} kgCO₂ · ${summary.transport.count} trip(s)`}
            />
            <SummaryTile
              label="Smart Meter (SIMULATED)"
              primary={`${summary.electricity.energyKwh.toFixed(3)} kWh`}
              secondary={`${fmt.format(summary.electricity.co2)} kgCO₂ · ${summary.electricity.count} reading(s)`}
            />
            <SummaryTile
              label="Food Scale (SIMULATED)"
              primary={`${summary.food.grams.toFixed(0)} g`}
              secondary={`${fmt.format(summary.food.co2e)} kgCO₂e · ${summary.food.count} item(s)`}
            />
            <SummaryTile
              label="Smart Bin (SIMULATED)"
              primary={`${summary.waste.weightKg.toFixed(2)} kg`}
              secondary={
                summary.waste.co2e === null
                  ? `Not quantified · ${summary.waste.count} reading(s)`
                  : `${fmt.format(summary.waste.co2e)} kgCO₂e · ${summary.waste.count} reading(s)`
              }
            />
          </div>

          <div className="mt-5 divide-y divide-border rounded-md border border-border bg-background">
            {simRecords.slice(0, 6).map((r) => (
              <div key={r.recordId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-surface-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
                      {r.dataSource}
                    </span>
                    <span className="font-medium">{CATEGORY_LABELS[r.activityCategory]}</span>
                    <span className="text-muted-foreground">· {r.summaryLabel}</span>
                    <span className="font-mono text-xs text-muted-foreground">({r.deviceId})</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(r.timestamp).toLocaleString("en-IN")} · {r.measurementValue} {r.measurementUnit}
                    {r.emissionFactorValue !== null && r.emissionFactorUnit
                      ? ` × ${r.emissionFactorValue} ${r.emissionFactorUnit}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">
                    {r.calculatedCo2 === null
                      ? "Not quantified"
                      : `${r.calculatedCo2.toFixed(3)} ${r.gasType === "CO2" ? "kgCO₂" : "kgCO₂e"}`}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Remove simulated record"
                    onClick={() => deleteSensorRecord(r.recordId)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function SummaryTile({ label, primary, secondary }: { label: string; primary: string; secondary: string }) {
  return (
    <div className="rounded-md border border-border bg-background p-3.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-lg font-semibold tabular-nums">{primary}</p>
      <p className="mt-1 text-xs text-muted-foreground">{secondary}</p>
    </div>
  );
}
