import { CheckCircle2, FlaskConical, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  generateIndustrialRecommendations,
  type IndustrialFactoryState,
  type IndustrialMetricsSummary,
  type ScenarioPresetId,
} from "@/lib/industrial-simulation";
import { cn } from "@/lib/utils";

const SCENARIOS: { id: ScenarioPresetId; title: string; desc: string }[] = [
  { id: "normal", title: "1. Normal Factory Operation", desc: "All machines and CEMS/IAQ nodes operate within nominal ranges." },
  { id: "high_load", title: "2. High Production Load", desc: "Increases machine load (+25%) and plant energy/exhaust flow." },
  { id: "excess_fuel", title: "3. Excessive Fuel Consumption", desc: "Elevates boiler/DG fuel multiplier (+42%) and triggers fuel/combustion recommendations." },
  { id: "high_pm", title: "4. High Particulate Emissions", desc: "Triggers elevated stack & floor PM2.5/PM10 and filtration inspection alerts." },
  { id: "sensor_failure", title: "5. Sensor Failure", desc: "Disconnects CEMS PM, Stack Flow, and Boiler Room IAQ — readings show UNAVAILABLE, never 0." },
  { id: "energy_opt", title: "6. Energy Optimization", desc: "Trims idle compressor/CNC hours and compares baseline vs optimized emissions." },
];

export function IndustrialRecommendations({
  state,
  metrics,
  baselineCo2eDaily,
  onSelectScenario,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  baselineCo2eDaily: number;
  onSelectScenario: (id: ScenarioPresetId) => void;
}) {
  const recommendations = generateIndustrialRecommendations(state, metrics);
  const delta = baselineCo2eDaily - metrics.totalCo2eDaily;

  return (
    <div className="space-y-6">
      {/* Interactive Industrial Simulation Lab Scenarios */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <FlaskConical className="size-3.5" /> Industrial Simulation Lab
            </p>
            <h2 className="mt-1 text-xl font-semibold">Interactive plant test scenarios</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Run preset operating conditions and observe live changes across CEMS, machines, air quality, and recommendations.
            </p>
          </div>
          <div className="rounded-md border border-border bg-surface-soft px-4 py-2.5 text-xs">
            <span className="block text-muted-foreground">Baseline vs Active Scenario (Daily CO₂e)</span>
            <span className="mt-0.5 block text-sm font-semibold tabular-nums">
              {baselineCo2eDaily.toFixed(1)} kg → {metrics.totalCo2eDaily.toFixed(1)} kg{" "}
              <span className={delta > 0 ? "text-primary" : "text-muted-foreground"}>
                ({delta > 0 ? `−${delta.toFixed(1)} kg simulated reduction` : delta < 0 ? `+${Math.abs(delta).toFixed(1)} kg` : "at baseline"})
              </span>
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCENARIOS.map((s) => {
            const active = state.activeScenario === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectScenario(s.id)}
                className={cn(
                  "cursor-pointer rounded-md border p-4 text-left transition-colors",
                  active ? "border-primary bg-surface-soft shadow-sm" : "border-border bg-background hover:bg-muted/40",
                )}
              >
                <p className="text-sm font-semibold">{s.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{s.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Rule-Based Recommendation Engine */}
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <Lightbulb className="size-3.5" /> Industrial Recommendation Engine
            </p>
            <h3 className="mt-1 text-lg font-semibold">Actionable diagnostics from live plant telemetry</h3>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => onSelectScenario("energy_opt")}>
            Test Energy Optimization Scenario
          </Button>
        </div>

        <p className="mt-2 text-xs text-muted-foreground">
          Recommendations are diagnostic suggestions derived from active sensor readings — generating a recommendation does not imply an actual emission reduction has occurred.
        </p>

        {recommendations.length === 0 ? (
          <div className="mt-5 flex items-center gap-2 rounded-md border border-border bg-surface-soft px-4 py-4 text-sm text-foreground">
            <CheckCircle2 className="size-4 text-primary" /> No abnormal fuel, idle-runtime, or pollutant anomalies detected in the current scenario.
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {recommendations.map((rec) => (
              <article key={rec.id} className="rounded-md border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold">{rec.title}</h4>
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-[10px] font-bold uppercase",
                      rec.priority === "HIGH"
                        ? "bg-destructive/10 text-destructive"
                        : rec.priority === "MEDIUM"
                          ? "bg-accent text-accent-foreground"
                          : "bg-surface-soft text-primary",
                    )}
                  >
                    {rec.priority}
                  </span>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs leading-5">
                  <div><dt className="inline font-semibold text-foreground">Detected issue: </dt><dd className="inline text-muted-foreground">{rec.detectedIssue}</dd></div>
                  <div><dt className="inline font-semibold text-foreground">Supporting readings: </dt><dd className="inline font-mono text-muted-foreground">{rec.supportingReadings}</dd></div>
                  <div><dt className="inline font-semibold text-foreground">Suggested action: </dt><dd className="inline text-muted-foreground">{rec.suggestedAction}</dd></div>
                  <div><dt className="inline font-semibold text-foreground">Expected benefit: </dt><dd className="inline text-muted-foreground">{rec.expectedBenefit}</dd></div>
                  {rec.estimatedSavings && (
                    <div className="rounded bg-surface-soft px-2 py-1 text-primary font-medium">{rec.estimatedSavings}</div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
