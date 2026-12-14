import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Box,
  Building2,
  Cpu,
  Factory,
  FileText,
  Flame,
  Lightbulb,
  ShieldAlert,
  ShieldCheck,
  User,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/eco/site-header";
import { Button } from "@/components/ui/button";
import { IndustrialDashboardTab } from "@/components/industrial/IndustrialDashboardTab";
import { IndustrialChimneyCems } from "@/components/industrial/IndustrialChimneyCems";
import { IndustrialMachineTracker } from "@/components/industrial/IndustrialMachineTracker";
import { IndustrialAirQuality } from "@/components/industrial/IndustrialAirQuality";
import { IndustrialEnergyFuel } from "@/components/industrial/IndustrialEnergyFuel";
import { IndustrialRecommendations } from "@/components/industrial/IndustrialRecommendations";
import { IndustrialComplianceSafety } from "@/components/industrial/IndustrialComplianceSafety";
import { CalibrationMaintenanceTab } from "@/components/industrial/CalibrationMaintenanceTab";
import { ReportGeneratorPanel } from "@/components/eco/ReportGeneratorPanel";

const IndustrialDigitalTwin3D = lazy(() =>
  import("@/components/industrial/IndustrialDigitalTwin3D").then((m) => ({ default: m.IndustrialDigitalTwin3D })),
);
import { industrialRepository, type AccountScope, type IndustrialSensorRecord } from "@/lib/industrial-integration";
import {
  applyScenarioPreset,
  computeIndustrialMetrics,
  createInitialIndustrialState,
  type AirQualityThresholds,
  type AirZoneId,
  type CemsSensorKey,
  type IndustrialFactoryState,
  type IndustrialMachine,
  type ScenarioPresetId,
} from "@/lib/industrial-simulation";
import type { IndustrialFuelId } from "@/lib/carbon-calculator";
import { cn } from "@/lib/utils";

type IndustrialTab =
  | "dashboard"
  | "twin3d"
  | "chimney"
  | "machines"
  | "air"
  | "energy"
  | "recommendations"
  | "calibration"
  | "reports"
  | "safety";

const TABS: { id: IndustrialTab; label: string; icon: typeof Factory }[] = [
  { id: "dashboard", label: "Dashboard", icon: Activity },
  { id: "twin3d", label: "3D Digital Twin", icon: Box },
  { id: "chimney", label: "Chimney & CEMS", icon: Flame },
  { id: "machines", label: "Machine Tracker", icon: Cpu },
  { id: "air", label: "Air Quality", icon: Wind },
  { id: "energy", label: "Energy & Fuel", icon: Zap },
  { id: "recommendations", label: "Lab & Recommendations", icon: Lightbulb },
  { id: "calibration", label: "Calibration & Registry", icon: Wrench },
  { id: "reports", label: "Reports (PDF/CSV)", icon: FileText },
  { id: "safety", label: "Compliance & Safety", icon: ShieldCheck },
];

export default function IndustrialPage() {
  const [tab, setTab] = useState<IndustrialTab>("dashboard");
  const [accountScope, setAccountScope] = useState<AccountScope>("organization");
  const [state, setState] = useState<IndustrialFactoryState>(() => createInitialIndustrialState());

  const baselineCo2eDaily = useMemo(() => {
    const base = createInitialIndustrialState();
    return computeIndustrialMetrics(base).totalCo2eDaily;
  }, []);

  const metrics = useMemo(() => computeIndustrialMetrics(state), [state]);
  const latestMetricsRef = useRef(metrics);
  latestMetricsRef.current = metrics;

  useEffect(() => {
    if (state.simStatus !== "RUNNING") return;
    const timer = setInterval(() => {
      const m = latestMetricsRef.current;
      const nowLabel = new Date().toLocaleTimeString([], { minute: "2-digit", second: "2-digit" });
      // Accelerate telemetry accumulation slightly (1 sec = 6 min simulated window = 0.1 h) for responsive live demo
      const deltaHr = 0.1;
      setState((prev) => {
        if (prev.simStatus !== "RUNNING") return prev;
        const nextTrend = [
          ...prev.trend,
          {
            timeLabel: nowLabel,
            totalCo2eKgHr: Number(m.totalCo2eHourly.toFixed(2)),
            directCo2eKgHr: Number(m.totalDirectCo2eHourly.toFixed(2)),
            electricityCo2KgHr: Number(m.totalElectricityCo2Hourly.toFixed(2)),
            pm25UgM3: m.cems.pm25UgM3 !== null ? Number(m.cems.pm25UgM3.toFixed(1)) : null,
            noxPpm: m.cems.noxPpm !== null ? Number(m.cems.noxPpm.toFixed(1)) : null,
            so2Ppm: m.cems.so2Ppm !== null ? Number(m.cems.so2Ppm.toFixed(1)) : null,
          },
        ].slice(-24);
        return {
          ...prev,
          cumulativeElapsedHr: prev.cumulativeElapsedHr + deltaHr,
          cumulativeKwh: prev.cumulativeKwh + m.totalActivePowerKw * deltaHr,
          trend: nextTrend,
          massSamples: [
            ...prev.massSamples,
            {
              timestampMs: Date.now(),
              noxKgPerHr: m.cems.massEmissions.noxKgPerHr,
              so2KgPerHr: m.cems.massEmissions.so2KgPerHr,
              pm25KgPerHr: m.cems.massEmissions.pm25KgPerHr,
            },
          ].slice(-120),
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [state.simStatus]);

  const handleSaveSnapshot = () => {
    const ts = new Date().toISOString();
    const mkId = (suffix: string) => `${Date.now()}-${suffix}-${Math.random().toString(36).slice(2, 6)}`;
    const records: IndustrialSensorRecord[] = [
      {
        recordId: mkId("tot"),
        factoryId: state.factoryId,
        productionUnitId: "ALL",
        machineId: null,
        chimneyId: "CHIM-01",
        sensorId: "GATEWAY-AGG-01",
        pollutantOrMeasurement: "Total Factory CO2e (daily est.)",
        measurementValue: Number(metrics.totalCo2eDaily.toFixed(2)),
        unit: "kgCO₂e/day",
        timestamp: ts,
        dataSource: "SIMULATED",
        sensorStatus: "ONLINE",
        calibrationStatus: "CALIBRATED",
        mode: "SIMULATION",
        protocol: "SIMULATED_BUS",
      },
      {
        recordId: mkId("pm25"),
        factoryId: state.factoryId,
        productionUnitId: "UNIT-A",
        machineId: null,
        chimneyId: "CHIM-01",
        sensorId: state.cemsSensors.pm.id,
        pollutantOrMeasurement: "Stack PM2.5",
        measurementValue: metrics.cems.pm25UgM3,
        unit: "µg/m³",
        timestamp: ts,
        dataSource: "SIMULATED",
        sensorStatus: state.cemsSensors.pm.status,
        calibrationStatus: state.cemsSensors.pm.calibration,
        mode: "SIMULATION",
        protocol: "MODBUS_TCP",
      },
      {
        recordId: mkId("nox"),
        factoryId: state.factoryId,
        productionUnitId: "UNIT-A",
        machineId: null,
        chimneyId: "CHIM-01",
        sensorId: state.cemsSensors.nox.id,
        pollutantOrMeasurement: "Stack NOx",
        measurementValue: metrics.cems.noxPpm,
        unit: "ppm",
        timestamp: ts,
        dataSource: "SIMULATED",
        sensorStatus: state.cemsSensors.nox.status,
        calibrationStatus: state.cemsSensors.nox.calibration,
        mode: "SIMULATION",
        protocol: "MQTT",
      },
      {
        recordId: mkId("so2"),
        factoryId: state.factoryId,
        productionUnitId: "UNIT-A",
        machineId: null,
        chimneyId: "CHIM-01",
        sensorId: state.cemsSensors.so2.id,
        pollutantOrMeasurement: "Stack SO2",
        measurementValue: metrics.cems.so2Ppm,
        unit: "ppm",
        timestamp: ts,
        dataSource: "SIMULATED",
        sensorStatus: state.cemsSensors.so2.status,
        calibrationStatus: state.cemsSensors.so2.calibration,
        mode: "SIMULATION",
        protocol: "MQTT",
      },
    ];
    industrialRepository.saveBatch(records);
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        {/* Safety & Simulation Mode Banner */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/30 bg-surface-soft px-4 py-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                SIMULATION MODE — EDUCATIONAL INDUSTRIAL TELEMETRY (NOT CERTIFIED CEMS)
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                Organization &amp; factory metrics are stored separately from personal household footprint records. Pollutant concentrations are reported separately from CO₂e.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={accountScope === "organization" ? "default" : "outline"}
              onClick={() => setAccountScope("organization")}
            >
              <Building2 className="size-3.5" /> Organization Account
            </Button>
            <Button type="button" size="sm" variant="outline" asChild>
              <Link to="/">
                <User className="size-3.5" /> Personal Footprint
              </Link>
            </Button>
          </div>
        </div>

        {/* Page Heading */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <Factory className="size-3.5" /> EcoTrack Industrial Intelligence · {state.factoryId}
            </p>
            <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">
              {state.factoryName}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Monitor stack exhaust CEMS, machine-level energy and fuel intensity, factory air quality zones, and diagnostic recommendations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to="/iot-lab">Personal Virtual IoT Lab</Link>
            </Button>
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to="/methodology">Methodology &amp; Factors</Link>
            </Button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <nav className="mt-7 flex flex-wrap gap-2 border-b border-border pb-4" aria-label="Industrial Intelligence sections">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted",
                )}
              >
                <Icon className="size-4" /> {t.label}
              </button>
            );
          })}
        </nav>

        {/* Tab Views */}
        <div className="mt-6">
          {tab === "dashboard" && (
            <IndustrialDashboardTab state={state} metrics={metrics} onSaveSnapshot={handleSaveSnapshot} />
          )}
          {tab === "twin3d" && (
            <Suspense fallback={<div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">Loading 3D Industrial Digital Twin…</div>}>
              <IndustrialDigitalTwin3D state={state} metrics={metrics} />
            </Suspense>
          )}
          {tab === "chimney" && (
            <IndustrialChimneyCems
              state={state}
              metrics={metrics}
              onStart={() => setState((s) => ({ ...s, simStatus: "RUNNING" }))}
              onPause={() => setState((s) => ({ ...s, simStatus: "PAUSED" }))}
              onResume={() => setState((s) => ({ ...s, simStatus: "RUNNING" }))}
              onStop={() => setState((s) => ({ ...s, simStatus: "STOPPED" }))}
              onReset={() => setState(createInitialIndustrialState())}
              onAdjustLoad={(delta) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) =>
                    m.chimneyId === "CHIM-01"
                      ? { ...m, loadPct: Math.max(20, Math.min(115, m.loadPct + delta)) }
                      : m,
                  ),
                }))
              }
              onAdjustFuel={(deltaMult) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) =>
                    m.chimneyId === "CHIM-01"
                      ? { ...m, fuelMultiplier: Math.max(0.7, Math.min(2.0, Number((m.fuelMultiplier + deltaMult).toFixed(2)))) }
                      : m,
                  ),
                }))
              }
              onFuelChange={(fuel: Exclude<IndustrialFuelId, "none">) =>
                setState((s) => ({
                  ...s,
                  chimneyFuelOverride: fuel,
                  machines: s.machines.map((m) => (m.chimneyId === "CHIM-01" ? { ...m, fuelType: fuel } : m)),
                }))
              }
              onToggleAbnormal={() => setState((s) => ({ ...s, abnormalEmissions: !s.abnormalEmissions }))}
              onToggleSensor={(key: CemsSensorKey) =>
                setState((s) => ({
                  ...s,
                  cemsSensors: {
                    ...s.cemsSensors,
                    [key]: {
                      ...s.cemsSensors[key],
                      status: s.cemsSensors[key].status === "ONLINE" ? "DISCONNECTED" : "ONLINE",
                    },
                  },
                }))
              }
              onToggleAuxSensor={(key) => setState((s) => ({ ...s, [key]: !s[key] }))}
            />
          )}
          {tab === "machines" && (
            <IndustrialMachineTracker
              state={state}
              metrics={metrics}
              onToggleMachine={(id) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) => (m.id === id ? { ...m, running: !m.running } : m)),
                }))
              }
              onUpdateLoad={(id, loadPct) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) => (m.id === id ? { ...m, loadPct } : m)),
                }))
              }
              onAddMachine={(machine: IndustrialMachine) =>
                setState((s) => ({ ...s, machines: [...s.machines, machine] }))
              }
            />
          )}
          {tab === "air" && (
            <IndustrialAirQuality
              state={state}
              metrics={metrics}
              onToggleZoneEnabled={(id: AirZoneId) =>
                setState((s) => ({
                  ...s,
                  airZones: s.airZones.map((z) => (z.id === id ? { ...z, enabled: !z.enabled } : z)),
                }))
              }
              onToggleZoneStatus={(id: AirZoneId) =>
                setState((s) => ({
                  ...s,
                  airZones: s.airZones.map((z) =>
                    z.id === id ? { ...z, status: z.status === "ONLINE" ? "DISCONNECTED" : "ONLINE" } : z,
                  ),
                }))
              }
              onUpdateThresholds={(airThresholds: AirQualityThresholds) =>
                setState((s) => ({ ...s, airThresholds }))
              }
            />
          )}
          {tab === "energy" && (
            <IndustrialEnergyFuel
              state={state}
              metrics={metrics}
              onToggleMachine={(id) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) => (m.id === id ? { ...m, running: !m.running } : m)),
                }))
              }
              onToggleEnergySensor={(id) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) =>
                    m.id === id
                      ? { ...m, energySensorStatus: m.energySensorStatus === "ONLINE" ? "DISCONNECTED" : "ONLINE" }
                      : m,
                  ),
                }))
              }
              onUpdateSchedule={(id, operatingHoursPerDay, idleHoursPerDay) =>
                setState((s) => ({
                  ...s,
                  machines: s.machines.map((m) =>
                    m.id === id ? { ...m, operatingHoursPerDay, idleHoursPerDay } : m,
                  ),
                }))
              }
            />
          )}
          {tab === "recommendations" && (
            <IndustrialRecommendations
              state={state}
              metrics={metrics}
              baselineCo2eDaily={baselineCo2eDaily}
              onSelectScenario={(preset: ScenarioPresetId) => setState((s) => applyScenarioPreset(s, preset))}
            />
          )}
          {tab === "calibration" && <CalibrationMaintenanceTab />}
          {tab === "reports" && <ReportGeneratorPanel industrialState={state} industrialMetrics={metrics} />}
          {tab === "safety" && <IndustrialComplianceSafety state={state} />}
        </div>
      </div>
    </main>
  );
}
