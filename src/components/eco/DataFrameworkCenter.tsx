import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BookCheck,
  Calculator,
  CheckCircle2,
  FileText,
  Radio,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { INDUSTRIAL_FUEL_FACTORS, INDUSTRIAL_GWPS, SOURCES } from "@/lib/carbon-calculator";
import { cn } from "@/lib/utils";

type PipelineStage = {
  id: number;
  title: string;
  short: string;
  icon: typeof Activity;
  studentSummary: string;
  engineerDetail: string;
  sensors: string[];
  requiredInputs: string[];
  formulas: string[];
  failureConditions: string[];
};

const STAGES: PipelineStage[] = [
  {
    id: 1,
    title: "STAGE 1 — DATA ACQUISITION",
    short: "Data Acquisition",
    icon: Activity,
    studentSummary:
      "Raw measurements enter EcoTrack from Virtual IoT simulators, manual entries, browser GPS, or future physical sensors.",
    engineerDetail:
      "Every incoming event is stamped with unique recordId, sensorId, UTC ISO timestamp, unit, and explicit dataMode (SIMULATED | LIVE HARDWARE | MANUAL INPUT | IMPORTED DATA).",
    sensors: ["ESP32-NEO6M-01", "ESP32-PZEM004T-01", "ESP32-HX711-SCALE-01", "ESP32-BIN-HCSR04-01", "CEMS-NDIR-CO2", "CEMS-EC-NOX", "CEMS-PITOT-F", "IND-3PH-MTR-01"],
    requiredInputs: ["sensorId", "parameter", "numeric value (or explicit null)", "unit", "timestamp", "dataMode"],
    formulas: ["No unit math applied yet — raw reading preserved verbatim for auditability."],
    failureConditions: ["Sensor disconnected (marked DISCONNECTED / UNAVAILABLE, never coerced to 0)", "Missing timestamp or unit"],
  },
  {
    id: 2,
    title: "STAGE 2 — DATA TRANSMISSION",
    short: "Data Transmission",
    icon: Radio,
    studentSummary:
      "Device controllers (ESP32 or industrial PLC gateways) package sensor telemetry and deliver it safely to EcoTrack.",
    engineerDetail:
      "Architecture supports SIMULATED_BUS (active) alongside gateway-ready schemas for Modbus RTU/TCP, MQTT, and HTTP REST. Physical hardware is never marked connected unless actually verified.",
    sensors: ["Industrial Gateway (MQTT / Modbus TCP / HTTP API)", "ESP32 Wi-Fi Telemetry"],
    requiredInputs: ["deviceId", "protocol identifier", "connection health heartbeat", "simulationId / clientTripId"],
    formulas: ["Idempotency key checks prevent duplicate transmissions on retry."],
    failureConditions: ["Gateway UART / Modbus timeout", "Duplicate simulationId submission blocked"],
  },
  {
    id: 3,
    title: "STAGE 3 — DATA VALIDATION",
    short: "Data Validation",
    icon: ShieldCheck,
    studentSummary:
      "EcoTrack checks every number before calculating: negative, NaN, out-of-range, uncalibrated, or duplicate readings are rejected.",
    engineerDetail:
      "Applies Zod schemas, finite-number assertions, physical bounds (e.g. ultrasonic fill 0–100%, moisture 0–<1, pressure > 0 kPa), calibration approval checks, and linear calibration when approved.",
    sensors: ["All Personal & Industrial Registry Sensors"],
    requiredInputs: ["Valid sensorId", "Finite reading", "Calibration status & approved slope/offset"],
    formulas: ["Corrected = (Raw × Calibration slope) + Calibration offset  [only if approved=true]"],
    failureConditions: ["Uncalibrated load cell blocks save", "Negative distance/kWh/mass rejected", "CALIBRATION OVERDUE flagged in reports"],
  },
  {
    id: 4,
    title: "STAGE 4 — UNIT NORMALIZATION",
    short: "Unit Normalization",
    icon: Scale,
    studentSummary:
      "Measurements are converted into compatible units (grams → kg, Watts → kW, hot wet stack flow → dry normal Nm³/h).",
    engineerDetail:
      "Explicitly refuses to normalize stack flow or convert ppmv → mg/Nm³ if temperature, absolute pressure, moisture fraction, O₂ reference, or molecular weight is missing.",
    sensors: ["CEMS-RTD-T", "CEMS-PITOT-F", "CEMS-PT-ABS", "CEMS-H2O-M", "CEMS-O2-ANL"],
    requiredInputs: ["Q_actual (m³/h)", "T (°C → K)", "P_abs (kPa)", "Moisture B_ws (0..1)", "Normal Ref T_n (273.15 K) & P_n (101.325 kPa)"],
    formulas: [
      "Q_normal,dry = Q_actual × (P_abs / P_normal) × (T_normal / T_abs) × (1 − B_ws)",
      "Molar volume V_m = (8.31446 × T_normal) / P_normal  [22.414 m³/kmol at 273.15 K, 101.325 kPa]",
      "C (mg/Nm³) = C (ppmv) × (MW / V_m) × [(21 − O₂_ref) / (21 − O₂_meas)]",
    ],
    failureConditions: ["Missing pressure, temperature, or moisture → returns INSUFFICIENT DATA", "O₂ ≥ 20.95% prevents division near zero"],
  },
  {
    id: 5,
    title: "STAGE 5 — CALCULATION ENGINE",
    short: "Calculation Engine",
    icon: Calculator,
    studentSummary:
      "Validated, unit-normalized inputs enter EcoTrack's single centralized calculation service to compute CO₂, CO₂e, and pollutant mass rates.",
    engineerDetail:
      "Strictly separates GHGs (CO₂, CH₄, N₂O → CO₂e via IPCC AR6 GWP100) from criteria pollutants (CO, NOx, SO₂, PM2.5, PM10). Uses trapezoidal integration for time-aligned stack mass rates.",
    sensors: ["All Quantified Activity & Stack Channels"],
    requiredInputs: ["Normalized activity data", "Verified or documented emission factor", "Valid production output (for intensity)"],
    formulas: [
      "Personal: Emissions = Activity × Emission Factor",
      "Stack Mass Rate (kg/h) = Concentration (mg/Nm³) × Q_normal,dry (Nm³/h) ÷ 1,000,000",
      "Time Integration (kg) = Σ [((r_i + r_{i-1}) / 2) × Δt_h]",
      "Machine Intensity (kgCO₂e/unit) = Allocated Emissions ÷ Production Output",
    ],
    failureConditions: ["Missing production output → Intensity N/A", "Unquantified waste/food → excluded from CO₂ total"],
  },
  {
    id: 6,
    title: "STAGE 6 — SOURCE & VERIFICATION ENGINE",
    short: "Verification Registry",
    icon: BookCheck,
    studentSummary:
      "Every emission factor is tagged with its official source document, geography, year, and verification badge.",
    engineerDetail:
      "Separates VERIFIED (eligible for Verified Total), PARTIALLY VERIFIED / UNVERIFIED (Provisional Estimate Total), and MISSING (Unquantified Activities) so incomplete activities never masquerade as audited totals.",
    sensors: ["Emission Factor Registry (40 Personal + 4 Industrial Fuel Factors)"],
    requiredInputs: ["sourceId", "verificationStatus", "publicationDate", "retrievalDate", "geography & boundary"],
    formulas: ["Verified Total = Σ VERIFIED results  |  Provisional Total = Σ PARTIALLY VERIFIED / UNVERIFIED results"],
    failureConditions: ["MISSING factor → 'Not quantified — emission factor unavailable'"],
  },
  {
    id: 7,
    title: "STAGE 7 — REPORT GENERATION",
    short: "Report Generation",
    icon: FileText,
    studentSummary:
      "EcoTrack compiles transparent reports with raw data, validated values, formulas, missing-data disclosures, and PDF/CSV downloads.",
    engineerDetail:
      "Preserves calculation inputs, data modes, calibration flags, excluded activities, and mandatory 'DEMONSTRATION REPORT — SIMULATED DATA' disclaimers whenever simulated telemetry is used.",
    sensors: ["All Personal, IoT Lab, & Industrial Telemetry Stores"],
    requiredInputs: ["Reporting horizon", "Facility/user scope", "Validated & unverified logs"],
    formulas: ["Exports structured 10-section audit-ready draft in PDF and CSV."],
    failureConditions: ["Never auto-submits to government portals", "Missing readings explicitly listed in Section 8"],
  },
];

export function DataFrameworkCenter() {
  const [selectedId, setSelectedId] = useState<number>(1);
  const active = STAGES.find((s) => s.id === selectedId) ?? STAGES[0]!;
  const ActiveIcon = active.icon;

  return (
    <section className="border-b border-border bg-card py-14">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase text-primary">EcoTrack Methodology &amp; Data Framework</p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">
            End-to-End Telemetry, Normalization &amp; Verification Pipeline
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Click any stage in the interactive flowchart below to inspect its engineering formulas, required sensors, unit rules, and failure handling.
          </p>
        </div>

        {/* Interactive 7-Stage Flowchart */}
        <div className="mt-8 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const selected = stage.id === selectedId;
            return (
              <div key={stage.id} className="flex items-stretch gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedId(stage.id)}
                  className={cn(
                    "flex flex-1 cursor-pointer flex-col justify-between rounded-lg border p-3.5 text-left transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background hover:bg-surface-soft",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("text-[10px] font-bold uppercase", selected ? "text-primary-foreground/80" : "text-primary")}>
                      Stage {stage.id}
                    </span>
                    <Icon className="size-4 shrink-0" />
                  </div>
                  <p className="mt-3 text-xs font-semibold leading-snug">{stage.short}</p>
                </button>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className="hidden size-4 self-center shrink-0 text-muted-foreground lg:block" aria-hidden />
                )}
              </div>
            );
          })}
        </div>

        {/* Active Stage Inspector */}
        <div className="mt-6 rounded-lg border border-border bg-background p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-md bg-secondary text-primary">
                <ActiveIcon className="size-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold">{active.title}</h2>
                <p className="text-xs text-muted-foreground">Interactive pipeline inspection</p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-primary">Overview</p>
                <p className="mt-1 leading-6 text-foreground">{active.studentSummary}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-primary">Engineering Specification</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{active.engineerDetail}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-primary">Formulas &amp; Rules</p>
                <div className="mt-1.5 space-y-1.5">
                  {active.formulas.map((f) => (
                    <p key={f} className="rounded bg-muted px-3 py-1.5 font-mono text-xs text-foreground">
                      {f}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="rounded-md border border-border bg-card p-4">
                <p className="font-semibold text-foreground">Relevant Sensors / Assets</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {active.sensors.map((s) => (
                    <span key={s} className="rounded bg-surface-soft px-2 py-0.5 font-mono text-[11px] text-primary">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-md border border-border bg-card p-4">
                <p className="font-semibold text-foreground">Required Inputs</p>
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {active.requiredInputs.map((i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-primary" /> {i}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-md border border-destructive/25 bg-destructive/5 p-4">
                <p className="font-semibold text-destructive">Failure &amp; Data-Integrity Conditions</p>
                <ul className="mt-2 space-y-1 text-destructive/90">
                  {active.failureConditions.map((fc) => (
                    <li key={fc}>• {fc}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Source Verification & Industrial Fuels Summary */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="rounded-lg border border-border bg-background p-5">
            <h3 className="text-base font-semibold">Source Verification Registry</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              {Object.values(SOURCES).map((s) => (
                <div key={s.id} className="rounded border border-border bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{s.short}</span>
                    <span className={cn("rounded px-2 py-0.5 font-semibold", s.verificationStatus === "VERIFIED" ? "bg-surface-soft text-primary" : "bg-accent text-accent-foreground")}>
                      {s.verificationStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{s.organization} · Published: {s.publicationDate} · Retrieved: {s.retrievalDate}</p>
                  <p className="mt-1 text-muted-foreground">Limitations: {s.limitations}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-background p-5">
            <h3 className="text-base font-semibold">Industrial Stationary Combustion Factors (Provisional Defaults)</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              GWP100 (IPCC AR6 WG1 Table 7.15): CO₂ = {INDUSTRIAL_GWPS.CO2}, fossil CH₄ = {INDUSTRIAL_GWPS.CH4}, N₂O = {INDUSTRIAL_GWPS.N2O}. Marked PARTIALLY VERIFIED when facility-specific fuel calorific certificates are absent.
            </p>
            <div className="mt-3 overflow-x-auto rounded border border-border bg-card">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Fuel</th>
                    <th className="px-3 py-2 font-medium">NCV (GJ/unit)</th>
                    <th className="px-3 py-2 font-medium">CO₂ (kg/GJ)</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(INDUSTRIAL_FUEL_FACTORS).map((f) => (
                    <tr key={f.id} className="border-t border-border">
                      <td className="px-3 py-2 font-medium">{f.label} ({f.unit})</td>
                      <td className="px-3 py-2">{f.ncvGjPerUnit}</td>
                      <td className="px-3 py-2">{f.co2KgPerGj}</td>
                      <td className="px-3 py-2"><span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold">PARTIALLY VERIFIED</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
