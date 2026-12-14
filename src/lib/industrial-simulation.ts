/**
 * Deterministic Industrial Physics & CEMS Simulation Model.
 *
 * Educational & software-testing simulation only — NOT certified industrial CEMS equipment.
 * All GHG & mass-emission calculations delegate directly to `@/lib/carbon-calculator`.
 */
import {
  calculateEmissionIntensity,
  calculateIndustrialElectricityEmissions,
  calculateIndustrialFuelEmissions,
  calculateStackMassEmission,
  type IndustrialFuelId,
  type StackMassEmissionResult,
} from "@/lib/carbon-calculator";
import type { CalibrationStatus, SensorStatus } from "@/lib/industrial-integration";

export type MachineCategory =
  | "boiler"
  | "diesel_generator"
  | "furnace"
  | "motor"
  | "compressor"
  | "welding"
  | "manufacturing"
  | "heating"
  | "production_line";

export const MACHINE_CATEGORIES: { id: MachineCategory; label: string }[] = [
  { id: "boiler", label: "Industrial Boiler" },
  { id: "diesel_generator", label: "Diesel Generator" },
  { id: "furnace", label: "Furnace" },
  { id: "motor", label: "Industrial Motor" },
  { id: "compressor", label: "Compressor" },
  { id: "welding", label: "Welding Equipment" },
  { id: "manufacturing", label: "Manufacturing Machine" },
  { id: "heating", label: "Industrial Heating System" },
  { id: "production_line", label: "Production Line" },
];

export interface IndustrialMachine {
  id: string;
  name: string;
  productionUnitId: string;
  category: MachineCategory;
  running: boolean;
  loadPct: number; // 0..120
  operatingHoursPerDay: number;
  idleHoursPerDay: number;
  ratedPowerKw: number;
  powerFactor: number;
  fuelType: IndustrialFuelId;
  ratedFuelPerHr: number;
  fuelMultiplier: number; // 1.0 normal, >1.25 excessive fuel burn
  productionOutputPerHr: number;
  outputUnit: string;
  chimneyId: string | null;
  energySensorStatus: SensorStatus;
}

export type CemsSensorKey = "probe" | "co2" | "co" | "nox" | "so2" | "pm" | "temp" | "flow";

export interface CemsSensorNode {
  key: CemsSensorKey;
  id: string;
  name: string;
  hardwareSpec: string;
  status: SensorStatus;
  calibration: CalibrationStatus;
  lastCalibrated: string;
}

export type AirZoneId =
  | "factory_floor"
  | "production_area"
  | "boiler_room"
  | "warehouse"
  | "outdoor_boundary"
  | "near_exhaust";

export interface AirQualityZoneConfig {
  id: AirZoneId;
  label: string;
  sensorId: string;
  enabled: boolean;
  status: SensorStatus;
  calibration: CalibrationStatus;
}

export interface AirQualityThresholds {
  pm25UgM3: number;
  pm10UgM3: number;
  coPpm: number;
  co2Ppm: number;
  no2Ppm: number;
  so2Ppm: number;
}

export const DEFAULT_AIR_THRESHOLDS: AirQualityThresholds = {
  pm25UgM3: 60,
  pm10UgM3: 100,
  coPpm: 9,
  co2Ppm: 1000,
  no2Ppm: 0.1,
  so2Ppm: 0.08,
};

export interface AirZoneReading {
  zoneId: AirZoneId;
  label: string;
  sensorId: string;
  status: SensorStatus;
  pm25: number | null;
  pm10: number | null;
  coPpm: number | null;
  co2Ppm: number | null;
  no2Ppm: number | null;
  so2Ppm: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  alerts: string[];
}

export interface IndustrialTrendPoint {
  timeLabel: string;
  totalCo2eKgHr: number;
  directCo2eKgHr: number;
  electricityCo2KgHr: number;
  pm25UgM3: number | null;
  noxPpm: number | null;
  so2Ppm: number | null;
}

export type ScenarioPresetId =
  | "normal"
  | "high_load"
  | "excess_fuel"
  | "high_pm"
  | "sensor_failure"
  | "energy_opt";

export interface IndustrialAlert {
  id: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  parameter: string;
  thresholdOrBaseline: string;
  actualValue: string;
  timestamp: string;
  sourceSensor: string;
  dataMode: "SIMULATED" | "DISCONNECTED";
  recommendedAction: string;
}

export interface StackMassSample {
  timestampMs: number;
  noxKgPerHr: number | null;
  so2KgPerHr: number | null;
  pm25KgPerHr: number | null;
}

export interface IndustrialFactoryState {
  factoryId: string;
  factoryName: string;
  simStatus: "IDLE" | "RUNNING" | "PAUSED" | "STOPPED";
  activeScenario: ScenarioPresetId;
  machines: IndustrialMachine[];
  chimneyFuelOverride: IndustrialFuelId | null;
  abnormalEmissions: boolean;
  highParticulateFault: boolean;
  o2ReferencePct: number;
  stackPressureKpa: number;
  moistureFraction: number;
  pressureSensorOnline: boolean;
  moistureSensorOnline: boolean;
  o2SensorOnline: boolean;
  applyO2Correction: boolean;
  cemsSensors: Record<CemsSensorKey, CemsSensorNode>;
  airZones: AirQualityZoneConfig[];
  airThresholds: AirQualityThresholds;
  threePhaseVoltageV: number;
  cumulativeKwh: number;
  cumulativeElapsedHr: number;
  trend: IndustrialTrendPoint[];
  massSamples: StackMassSample[];
}

export function createInitialIndustrialState(): IndustrialFactoryState {
  const machines: IndustrialMachine[] = [
    {
      id: "MCH-BOIL-01",
      name: "Industrial Steam Boiler #1",
      productionUnitId: "UNIT-A",
      category: "boiler",
      running: true,
      loadPct: 72,
      operatingHoursPerDay: 16,
      idleHoursPerDay: 1.5,
      ratedPowerKw: 18,
      powerFactor: 0.91,
      fuelType: "natural_gas",
      ratedFuelPerHr: 95,
      fuelMultiplier: 1.0,
      productionOutputPerHr: 1200,
      outputUnit: "kg steam",
      chimneyId: "CHIM-01",
      energySensorStatus: "ONLINE",
    },
    {
      id: "MCH-DG-01",
      name: "Diesel Generator #1",
      productionUnitId: "UNIT-A",
      category: "diesel_generator",
      running: true,
      loadPct: 45,
      operatingHoursPerDay: 6,
      idleHoursPerDay: 1.0,
      ratedPowerKw: 6,
      powerFactor: 0.88,
      fuelType: "diesel",
      ratedFuelPerHr: 38,
      fuelMultiplier: 1.0,
      productionOutputPerHr: 140,
      outputUnit: "kWh gen",
      chimneyId: "CHIM-01",
      energySensorStatus: "ONLINE",
    },
    {
      id: "MCH-CNC-01",
      name: "CNC Machining Line #1",
      productionUnitId: "UNIT-B",
      category: "production_line",
      running: true,
      loadPct: 78,
      operatingHoursPerDay: 14,
      idleHoursPerDay: 2.0,
      ratedPowerKw: 85,
      powerFactor: 0.89,
      fuelType: "none",
      ratedFuelPerHr: 0,
      fuelMultiplier: 1.0,
      productionOutputPerHr: 90,
      outputUnit: "parts",
      chimneyId: null,
      energySensorStatus: "ONLINE",
    },
    {
      id: "MCH-CMP-01",
      name: "Rotary Air Compressor #1",
      productionUnitId: "UNIT-B",
      category: "compressor",
      running: true,
      loadPct: 68,
      operatingHoursPerDay: 18,
      idleHoursPerDay: 4.0,
      ratedPowerKw: 45,
      powerFactor: 0.85,
      fuelType: "none",
      ratedFuelPerHr: 0,
      fuelMultiplier: 1.0,
      productionOutputPerHr: 420,
      outputUnit: "m³ air",
      chimneyId: null,
      energySensorStatus: "ONLINE",
    },
  ];

  const cemsSensors: Record<CemsSensorKey, CemsSensorNode> = {
    probe: { key: "probe", id: "CEMS-PRB-01", name: "Heated Gas Sampling Probe", hardwareSpec: "SS316L heated probe + filter", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    co2: { key: "co2", id: "CEMS-NDIR-CO2", name: "NDIR CO₂ Analyzer", hardwareSpec: "Dual-beam NDIR (0–25% vol)", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    co: { key: "co", id: "CEMS-EC-CO", name: "Electrochemical CO Sensor", hardwareSpec: "0–2000 ppm, ±2% FS", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    nox: { key: "nox", id: "CEMS-EC-NOX", name: "Electrochemical NOx Sensor", hardwareSpec: "0–1000 ppm (as NO₂)", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    so2: { key: "so2", id: "CEMS-EC-SO2", name: "Electrochemical SO₂ Sensor", hardwareSpec: "0–1000 ppm, ±2% FS", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    pm: { key: "pm", id: "CEMS-OPT-PM", name: "Optical Particulate Sensor", hardwareSpec: "Laser scatter PM2.5 / PM10", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-11-28" },
    temp: { key: "temp", id: "CEMS-RTD-T", name: "Exhaust Gas Temp (K-Type/RTD)", hardwareSpec: "0–650 °C stainless sheath", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
    flow: { key: "flow", id: "CEMS-PITOT-F", name: "Stack Gas Flow-Rate Sensor", hardwareSpec: "S-Type Pitot + ΔP transmitter", status: "ONLINE", calibration: "CALIBRATED", lastCalibrated: "2026-12-01" },
  };

  const airZones: AirQualityZoneConfig[] = [
    { id: "factory_floor", label: "Factory Floor", sensorId: "IAQ-FLR-01", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
    { id: "production_area", label: "Production Area", sensorId: "IAQ-PRD-02", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
    { id: "boiler_room", label: "Boiler Room", sensorId: "IAQ-BLR-03", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
    { id: "warehouse", label: "Warehouse", sensorId: "IAQ-WHS-04", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
    { id: "outdoor_boundary", label: "Outdoor Boundary", sensorId: "IAQ-BND-05", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
    { id: "near_exhaust", label: "Near Exhaust Outlets", sensorId: "IAQ-EXH-06", enabled: true, status: "ONLINE", calibration: "CALIBRATED" },
  ];

  return {
    factoryId: "FAC-01",
    factoryName: "EcoTrack Demo Manufacturing Plant",
    simStatus: "IDLE",
    activeScenario: "normal",
    machines,
    chimneyFuelOverride: null,
    abnormalEmissions: false,
    highParticulateFault: false,
    o2ReferencePct: 6,
    stackPressureKpa: 101.8,
    moistureFraction: 0.08,
    pressureSensorOnline: true,
    moistureSensorOnline: true,
    o2SensorOnline: true,
    applyO2Correction: true,
    cemsSensors,
    airZones,
    airThresholds: { ...DEFAULT_AIR_THRESHOLDS },
    threePhaseVoltageV: 415.0,
    cumulativeKwh: 0,
    cumulativeElapsedHr: 0,
    trend: [],
    massSamples: [],
  };
}

export type MachineTelemetry = {
  machineId: string;
  activePowerKw: number | null;
  dailyKwh: number | null;
  hourlyFuel: number;
  dailyFuel: number;
  directCo2eHourly: number;
  directCo2eDaily: number;
  electricityCo2Hourly: number | null;
  electricityCo2Daily: number | null;
  totalCo2eHourly: number;
  totalCo2eDaily: number;
  dailyOutput: number;
  intensityPerUnit: number | null;
  alerts: string[];
};

export type CemsTelemetry = {
  co2Pct: number | null;
  coPpm: number | null;
  noPpm: number | null;
  no2Ppm: number | null;
  noxPpm: number | null;
  so2Ppm: number | null;
  pm25UgM3: number | null;
  pm10UgM3: number | null;
  temperatureC: number | null;
  actualFlowM3PerHr: number | null;
  o2MeasuredPct: number | null;
  pressureKpa: number | null;
  moistureFraction: number | null;
  massEmissions: StackMassEmissionResult;
  alerts: string[];
};

export type IndustrialMetricsSummary = {
  machineTelemetry: MachineTelemetry[];
  cems: CemsTelemetry;
  airReadings: AirZoneReading[];
  totalDirectCo2eHourly: number;
  totalElectricityCo2Hourly: number;
  totalCo2eHourly: number;
  totalDirectCo2eDaily: number;
  totalElectricityCo2Daily: number;
  totalCo2eDaily: number;
  totalActivePowerKw: number;
  threePhaseCurrentA: number;
  weightedPowerFactor: number;
  onlineSensorsCount: number;
  totalSensorsCount: number;
  alerts: string[];
  structuredAlerts: IndustrialAlert[];
};

export function computeIndustrialMetrics(state: IndustrialFactoryState): IndustrialMetricsSummary {
  const alerts: string[] = [];

  // 1. Machine-level calculations
  const machineTelemetry: MachineTelemetry[] = state.machines.map((m) => {
    const mAlerts: string[] = [];
    const loadRatio = m.running ? m.loadPct / 100 : 0;
    const sensorOnline = m.energySensorStatus === "ONLINE";

    const activePowerKw = !sensorOnline
      ? null
      : m.running
        ? m.ratedPowerKw * (0.18 + 0.82 * loadRatio)
        : 0;
    const dailyKwh = activePowerKw === null ? null : activePowerKw * m.operatingHoursPerDay;
    const elec = calculateIndustrialElectricityEmissions(dailyKwh ?? 0);
    const elecHourly = calculateIndustrialElectricityEmissions(activePowerKw ?? 0);

    const effectiveFuelType = m.chimneyId && state.chimneyFuelOverride ? state.chimneyFuelOverride : m.fuelType;
    const hourlyFuel =
      effectiveFuelType === "none" || !m.running
        ? 0
        : m.ratedFuelPerHr * (0.2 + 0.8 * loadRatio) * m.fuelMultiplier;
    const dailyFuel = hourlyFuel * m.operatingHoursPerDay;
    const fuelHourly = calculateIndustrialFuelEmissions(effectiveFuelType, hourlyFuel);
    const fuelDaily = calculateIndustrialFuelEmissions(effectiveFuelType, dailyFuel);

    const totalCo2eHourly = fuelHourly.co2eKg + (activePowerKw === null ? 0 : elecHourly.co2Kg);
    const totalCo2eDaily = fuelDaily.co2eKg + (dailyKwh === null ? 0 : elec.co2Kg);
    const dailyOutput = m.running ? m.productionOutputPerHr * Math.max(0.1, loadRatio) * (m.operatingHoursPerDay - m.idleHoursPerDay) : 0;
    const intensityPerUnit = calculateEmissionIntensity(totalCo2eDaily, dailyOutput);

    if (!sensorOnline) mAlerts.push("Energy meter sensor disconnected — kWh & electricity CO₂ marked unavailable.");
    if (m.fuelMultiplier > 1.2 && m.running) mAlerts.push(`Fuel consumption ${(m.fuelMultiplier * 100 - 100).toFixed(0)}% above nominal curve.`);
    if (m.idleHoursPerDay >= 3 && m.running) mAlerts.push(`High idle runtime (${m.idleHoursPerDay.toFixed(1)} h/day).`);
    if (m.loadPct > 100 && m.running) mAlerts.push(`Overload operation (${m.loadPct}% rated load).`);

    mAlerts.forEach((a) => alerts.push(`${m.name}: ${a}`));

    return {
      machineId: m.id,
      activePowerKw,
      dailyKwh,
      hourlyFuel,
      dailyFuel,
      directCo2eHourly: fuelHourly.co2eKg,
      directCo2eDaily: fuelDaily.co2eKg,
      electricityCo2Hourly: activePowerKw === null ? null : elecHourly.co2Kg,
      electricityCo2Daily: dailyKwh === null ? null : elec.co2Kg,
      totalCo2eHourly,
      totalCo2eDaily,
      dailyOutput,
      intensityPerUnit,
      alerts: mAlerts,
    };
  });

  // 2. Three-phase plant electrical totals (only from ONLINE meters)
  const onlineMachines = state.machines.filter((m, idx) => machineTelemetry[idx]!.activePowerKw !== null && m.running);
  const totalActivePowerKw = machineTelemetry.reduce((s, t) => s + (t.activePowerKw ?? 0), 0);
  const weightedPowerFactor =
    totalActivePowerKw > 0
      ? onlineMachines.reduce((s, m) => s + m.powerFactor * m.ratedPowerKw, 0) /
        Math.max(1, onlineMachines.reduce((s, m) => s + m.ratedPowerKw, 0))
      : 1;
  const threePhaseCurrentA =
    totalActivePowerKw > 0
      ? (totalActivePowerKw * 1000) / (Math.sqrt(3) * state.threePhaseVoltageV * weightedPowerFactor)
      : 0;

  // 3. Chimney CEMS deterministic physics model driven by chimney-linked machines
  const chimneyMachines = state.machines.filter((m) => m.chimneyId === "CHIM-01" && m.running);
  const totalChimneyLoad = chimneyMachines.reduce((s, m) => s + m.loadPct, 0);
  const avgFuelMult =
    chimneyMachines.length > 0
      ? chimneyMachines.reduce((s, m) => s + m.fuelMultiplier, 0) / chimneyMachines.length
      : 1;
  const primaryFuel =
    state.chimneyFuelOverride ??
    chimneyMachines.find((m) => m.fuelType !== "none")?.fuelType ??
    "natural_gas";

  // Fuel-specific baseline emission characteristics (CO2%, NOx, SO2, PM)
  const fuelProfile =
    primaryFuel === "coal"
      ? { co2Base: 11.4, noxBase: 195, so2Base: 260, pmBase: 58 }
      : primaryFuel === "furnace_oil"
        ? { co2Base: 10.6, noxBase: 175, so2Base: 220, pmBase: 46 }
        : primaryFuel === "diesel"
          ? { co2Base: 9.2, noxBase: 165, so2Base: 65, pmBase: 32 }
          : { co2Base: 8.1, noxBase: 72, so2Base: 8, pmBase: 12 };

  const active = chimneyMachines.length > 0;
  const loadFactor = active ? Math.max(0.25, totalChimneyLoad / 120) : 0;
  const abnormalMult = state.abnormalEmissions ? 2.15 : 1.0;
  const pmFaultMult = state.highParticulateFault ? 3.4 : 1.0;
  const probeOk = state.cemsSensors.probe.status === "ONLINE";

  const sensorVal = (key: CemsSensorKey, computed: number) =>
    probeOk && state.cemsSensors[key].status === "ONLINE" ? computed : null;

  const o2MeasuredPct = active ? Math.max(3.5, Math.min(18, 12.5 - loadFactor * 4.2)) : 20.9;
  const rawTempC = active ? 135 + loadFactor * 95 * avgFuelMult + (state.abnormalEmissions ? 48 : 0) : 32;
  const rawFlowM3Hr = active ? 2400 + loadFactor * 3800 * avgFuelMult : 120;
  const rawCo2Pct = active ? Math.min(18, fuelProfile.co2Base * (0.65 + 0.35 * loadFactor)) : 0.042;
  const rawCoPpm = active ? (38 + loadFactor * 42) * avgFuelMult * abnormalMult : 1.5;
  const rawNoxPpm = active ? fuelProfile.noxBase * (0.55 + 0.45 * loadFactor) * abnormalMult : 0.8;
  const rawSo2Ppm = active ? fuelProfile.so2Base * (0.55 + 0.45 * loadFactor) * avgFuelMult : 0.4;
  const rawPm25 = active ? fuelProfile.pmBase * (0.6 + 0.4 * loadFactor) * abnormalMult * pmFaultMult : 18;
  const rawPm10 = rawPm25 * 1.65;

  const co2Pct = sensorVal("co2", rawCo2Pct);
  const coPpm = sensorVal("co", rawCoPpm);
  const noxPpm = sensorVal("nox", rawNoxPpm);
  const noPpm = noxPpm === null ? null : noxPpm * 0.90;
  const no2Ppm = noxPpm === null ? null : noxPpm * 0.10;
  const so2Ppm = sensorVal("so2", rawSo2Ppm);
  const pm25UgM3 = sensorVal("pm", rawPm25);
  const pm10UgM3 = sensorVal("pm", rawPm10);
  const temperatureC = sensorVal("temp", rawTempC);
  const actualFlowM3PerHr = sensorVal("flow", rawFlowM3Hr);
  const effectiveO2 = state.o2SensorOnline ? o2MeasuredPct : null;
  const effectivePressure = state.pressureSensorOnline ? state.stackPressureKpa : null;
  const effectiveMoisture = state.moistureSensorOnline ? state.moistureFraction : null;

  const massEmissions = calculateStackMassEmission({
    actualFlowM3PerHr,
    temperatureC,
    pressureKpa: effectivePressure,
    moistureFraction: effectiveMoisture,
    o2MeasuredPct: effectiveO2,
    o2ReferencePct: state.o2ReferencePct,
    applyO2Correction: state.applyO2Correction,
    coPpm,
    noxPpm,
    so2Ppm,
    pm25UgPerM3: pm25UgM3,
    pm10UgPerM3: pm10UgM3,
  });

  const nowIso = new Date().toISOString();
  const structuredAlerts: IndustrialAlert[] = [];
  const cemsAlerts: string[] = [];
  Object.values(state.cemsSensors).forEach((s) => {
    if (s.status !== "ONLINE") {
      cemsAlerts.push(`${s.name} (${s.id}) is ${s.status} — reading marked unavailable.`);
      structuredAlerts.push({
        id: `alt-cems-${s.id}`,
        severity: "HIGH",
        parameter: s.name,
        thresholdOrBaseline: "ONLINE",
        actualValue: s.status,
        timestamp: nowIso,
        sourceSensor: s.id,
        dataMode: "DISCONNECTED",
        recommendedAction: "Verify sensor power, Modbus link, and sampling line integrity.",
      });
    }
  });
  if (!state.pressureSensorOnline || !state.moistureSensorOnline || (state.applyO2Correction && !state.o2SensorOnline)) {
    cemsAlerts.push(`Flow normalization INCOMPLETE — missing: ${massEmissions.missingInputs.join(", ")}.`);
    structuredAlerts.push({
      id: "alt-cems-norm",
      severity: "MEDIUM",
      parameter: "CEMS Flow Normalization",
      thresholdOrBaseline: "All required transmitters online",
      actualValue: "INSUFFICIENT DATA",
      timestamp: nowIso,
      sourceSensor: "CEMS-PT-ABS / H2O / O2",
      dataMode: "DISCONNECTED",
      recommendedAction: "Enable or restore pressure, moisture, and O₂ analyzers for dry Nm³/h conversion.",
    });
  }
  if (pm25UgM3 !== null && pm25UgM3 > 75) {
    cemsAlerts.push(`Elevated stack PM2.5 (${pm25UgM3.toFixed(1)} µg/m³) — inspect baghouse/cyclone filtration.`);
    structuredAlerts.push({
      id: "alt-cems-pm25",
      severity: "HIGH",
      parameter: "Stack PM2.5",
      thresholdOrBaseline: "75 µg/m³ (illustrative)",
      actualValue: `${pm25UgM3.toFixed(1)} µg/m³`,
      timestamp: nowIso,
      sourceSensor: state.cemsSensors.pm.id,
      dataMode: "SIMULATED",
      recommendedAction: "Inspect baghouse filter bags and differential pressure drop.",
    });
  }
  if (coPpm !== null && coPpm > 120) {
    cemsAlerts.push(`Elevated stack CO (${coPpm.toFixed(0)} ppm) — check air-fuel combustion ratio.`);
    structuredAlerts.push({
      id: "alt-cems-co",
      severity: "HIGH",
      parameter: "Stack CO",
      thresholdOrBaseline: "120 ppm (illustrative)",
      actualValue: `${coPpm.toFixed(0)} ppm`,
      timestamp: nowIso,
      sourceSensor: state.cemsSensors.co.id,
      dataMode: "SIMULATED",
      recommendedAction: "Tune air-fuel damper and O₂ trim controller.",
    });
  }
  cemsAlerts.forEach((a) => alerts.push(`Chimney CHIM-01: ${a}`));

  // 4. Factory Premises Air Quality
  const airReadings: AirZoneReading[] = state.airZones
    .filter((z) => z.enabled)
    .map((z) => {
      if (z.status !== "ONLINE") {
        alerts.push(`${z.label} (${z.sensorId}): Sensor ${z.status} — air quality data unavailable.`);
        return {
          zoneId: z.id,
          label: z.label,
          sensorId: z.sensorId,
          status: z.status,
          pm25: null,
          pm10: null,
          coPpm: null,
          co2Ppm: null,
          no2Ppm: null,
          so2Ppm: null,
          temperatureC: null,
          humidityPct: null,
          alerts: [`Sensor ${z.status}`],
        };
      }

      const zoneMult =
        z.id === "boiler_room"
          ? 1.35
          : z.id === "near_exhaust"
            ? 1.45
            : z.id === "production_area"
              ? 1.15
              : z.id === "factory_floor"
                ? 1.05
                : z.id === "warehouse"
                  ? 0.78
                  : 0.65;

      const activityScale = active ? 0.8 + loadFactor * 0.45 : 0.4;
      const pm25 = 24 * zoneMult * activityScale * (state.highParticulateFault ? 2.7 : 1);
      const pm10 = pm25 * 1.68;
      const co = 2.1 * zoneMult * activityScale * (state.abnormalEmissions ? 2.4 : 1);
      const co2 = 445 + 190 * zoneMult * activityScale;
      const no2 = 0.025 * zoneMult * activityScale * (state.abnormalEmissions ? 2.2 : 1);
      const so2 = (primaryFuel === "coal" || primaryFuel === "furnace_oil" ? 0.042 : 0.012) * zoneMult * activityScale;
      const temp = z.id === "boiler_room" ? 36.4 : z.id === "outdoor_boundary" ? 27.8 : 30.2;
      const hum = z.id === "boiler_room" ? 41 : 54;

      const zAlerts: string[] = [];
      if (pm25 > state.airThresholds.pm25UgM3) zAlerts.push(`PM2.5 (${pm25.toFixed(1)} µg/m³) > ${state.airThresholds.pm25UgM3} illustrative threshold`);
      if (pm10 > state.airThresholds.pm10UgM3) zAlerts.push(`PM10 (${pm10.toFixed(1)} µg/m³) > ${state.airThresholds.pm10UgM3} illustrative threshold`);
      if (co > state.airThresholds.coPpm) zAlerts.push(`CO (${co.toFixed(1)} ppm) > ${state.airThresholds.coPpm} ppm threshold`);
      if (co2 > state.airThresholds.co2Ppm) zAlerts.push(`CO₂ (${co2.toFixed(0)} ppm) > ${state.airThresholds.co2Ppm} ppm threshold`);

      zAlerts.forEach((a) => alerts.push(`${z.label}: ${a}`));

      return {
        zoneId: z.id,
        label: z.label,
        sensorId: z.sensorId,
        status: z.status,
        pm25,
        pm10,
        coPpm: co,
        co2Ppm: co2,
        no2Ppm: no2,
        so2Ppm: so2,
        temperatureC: temp,
        humidityPct: hum,
        alerts: zAlerts,
      };
    });

  const totalDirectCo2eHourly = machineTelemetry.reduce((s, m) => s + m.directCo2eHourly, 0);
  const totalElectricityCo2Hourly = machineTelemetry.reduce((s, m) => s + (m.electricityCo2Hourly ?? 0), 0);
  const totalDirectCo2eDaily = machineTelemetry.reduce((s, m) => s + m.directCo2eDaily, 0);
  const totalElectricityCo2Daily = machineTelemetry.reduce((s, m) => s + (m.electricityCo2Daily ?? 0), 0);

  const cemsOnline = Object.values(state.cemsSensors).filter((s) => s.status === "ONLINE").length;
  const iaqOnline = state.airZones.filter((z) => z.enabled && z.status === "ONLINE").length;
  const mchOnline = state.machines.filter((m) => m.energySensorStatus === "ONLINE").length;
  const totalSensorsCount =
    Object.values(state.cemsSensors).length +
    state.airZones.filter((z) => z.enabled).length +
    state.machines.length;

  return {
    machineTelemetry,
    cems: {
      co2Pct,
      coPpm,
      noPpm,
      no2Ppm,
      noxPpm,
      so2Ppm,
      pm25UgM3,
      pm10UgM3,
      temperatureC,
      actualFlowM3PerHr,
      o2MeasuredPct: effectiveO2,
      pressureKpa: effectivePressure,
      moistureFraction: effectiveMoisture,
      massEmissions,
      alerts: cemsAlerts,
    },
    airReadings,
    totalDirectCo2eHourly,
    totalElectricityCo2Hourly,
    totalCo2eHourly: totalDirectCo2eHourly + totalElectricityCo2Hourly,
    totalDirectCo2eDaily,
    totalElectricityCo2Daily,
    totalCo2eDaily: totalDirectCo2eDaily + totalElectricityCo2Daily,
    totalActivePowerKw,
    threePhaseCurrentA,
    weightedPowerFactor,
    onlineSensorsCount: cemsOnline + iaqOnline + mchOnline,
    totalSensorsCount: totalSensorsCount,
    alerts,
    structuredAlerts,
  };
}

export interface IndustrialRecommendation {
  id: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  detectedIssue: string;
  supportingReadings: string;
  suggestedAction: string;
  expectedBenefit: string;
  estimatedSavings: string | null;
}

export function generateIndustrialRecommendations(
  state: IndustrialFactoryState,
  metrics: IndustrialMetricsSummary,
): IndustrialRecommendation[] {
  const recs: IndustrialRecommendation[] = [];

  // 1 & 2. High energy & idle operation
  state.machines.forEach((m, idx) => {
    const t = metrics.machineTelemetry[idx]!;
    if (m.running && m.idleHoursPerDay >= 2.5 && t.activePowerKw !== null) {
      const potentialKwhSaved = t.activePowerKw * 0.35 * (m.idleHoursPerDay - 1);
      const potentialCo2Saved = potentialKwhSaved * 0.675;
      recs.push({
        id: `idle-${m.id}`,
        priority: m.idleHoursPerDay >= 3.5 ? "HIGH" : "MEDIUM",
        title: `Reduce idle operating hours on ${m.name}`,
        detectedIssue: `Machine logs ${m.idleHoursPerDay.toFixed(1)} idle hours/day out of ${m.operatingHoursPerDay} h.`,
        supportingReadings: `Active power: ${t.activePowerKw.toFixed(1)} kW · Daily electricity: ${t.dailyKwh?.toFixed(1)} kWh`,
        suggestedAction: "Enable automatic VFD standby / idle cut-off scheduling between production batches.",
        expectedBenefit: "Lowers non-productive electricity draw and reduces electricity-related CO₂.",
        estimatedSavings: `Potential ~${potentialKwhSaved.toFixed(1)} kWh/day (~${potentialCo2Saved.toFixed(1)} kgCO₂/day) if idle runtime drops to 1.0 h/day (simulated estimate).`,
      });
    }

    if (m.running && m.fuelMultiplier > 1.2) {
      recs.push({
        id: `fuel-${m.id}`,
        priority: "HIGH",
        title: `Excessive fuel consumption detected on ${m.name}`,
        detectedIssue: `Fuel flow rate is ${(m.fuelMultiplier * 100 - 100).toFixed(0)}% above rated curve for ${m.loadPct}% load.`,
        supportingReadings: `Hourly fuel: ${t.hourlyFuel.toFixed(1)} · Direct emissions: ${t.directCo2eHourly.toFixed(1)} kgCO₂e/h`,
        suggestedAction: "Inspect burner nozzles, fuel injectors, and air-fuel ratio tuning; schedule preventive maintenance.",
        expectedBenefit: "Restores thermal efficiency and curbs direct stationary combustion emissions.",
        estimatedSavings: `Up to ~${(t.directCo2eDaily * (1 - 1 / m.fuelMultiplier)).toFixed(1)} kgCO₂e/day potential if restored to nominal efficiency.`,
      });
    }
  });

  // 3. Waste heat recovery (high exhaust temp)
  if (metrics.cems.temperatureC !== null && metrics.cems.temperatureC > 195) {
    recs.push({
      id: "waste-heat-recovery",
      priority: "MEDIUM",
      title: "Evaluate stack waste heat recovery (economizer)",
      detectedIssue: `Chimney exhaust temperature is ${metrics.cems.temperatureC.toFixed(1)} °C, indicating recoverable sensible heat.`,
      supportingReadings: `Stack Temp: ${metrics.cems.temperatureC.toFixed(1)} °C · Flow: ${metrics.cems.actualFlowM3PerHr?.toFixed(0) ?? "N/A"} m³/h`,
      suggestedAction: "Install or clean feedwater economizer / combustion air preheater downstream of the boiler.",
      expectedBenefit: "Reduces primary fuel demand per kg of steam produced.",
      estimatedSavings: null,
    });
  }

  // 4. Incomplete combustion (CO spike)
  if (metrics.cems.coPpm !== null && metrics.cems.coPpm > 100) {
    recs.push({
      id: "combustion-control",
      priority: "HIGH",
      title: "Tune combustion air-fuel control",
      detectedIssue: `Stack CO concentration reached ${metrics.cems.coPpm.toFixed(0)} ppm (incomplete combustion indicator).`,
      supportingReadings: `CO: ${metrics.cems.coPpm.toFixed(0)} ppm · O₂: ${metrics.cems.o2MeasuredPct !== null ? `${metrics.cems.o2MeasuredPct.toFixed(1)}%` : "UNAVAILABLE"}`,
      suggestedAction: "Inspect damper actuators and O₂ trim controller to eliminate fuel-rich pockets.",
      expectedBenefit: "Improves combustion completeness and reduces CO pollutant mass emissions.",
      estimatedSavings: null,
    });
  }

  // 5. Particulate & dust filtration inspection
  if (metrics.cems.pm25UgM3 !== null && metrics.cems.pm25UgM3 > 60) {
    recs.push({
      id: "dust-filtration",
      priority: "HIGH",
      title: "Inspect baghouse / cyclone particulate filtration",
      detectedIssue: `Stack PM2.5 is ${metrics.cems.pm25UgM3.toFixed(1)} µg/m³ (PM10: ${metrics.cems.pm10UgM3?.toFixed(1) ?? "N/A"} µg/m³).`,
      supportingReadings: `CEMS Optical PM sensor: ${metrics.cems.pm25UgM3.toFixed(1)} µg/m³`,
      suggestedAction: "Check differential pressure across filter bags, seals, and pulse-jet cleaning valves.",
      expectedBenefit: "Lowers particulate matter mass emissions and premises ambient PM exposure.",
      estimatedSavings: null,
    });
  }

  // 6. Fuel switching / equipment upgrade
  if (state.machines.some((m) => m.running && (m.fuelType === "coal" || m.fuelType === "furnace_oil"))) {
    recs.push({
      id: "fuel-upgrade",
      priority: "MEDIUM",
      title: "Assess cleaner fuel or high-efficiency equipment upgrade",
      detectedIssue: "High-carbon solid/residual fuel is currently active in thermal equipment.",
      supportingReadings: `Direct combustion emissions: ${metrics.totalDirectCo2eDaily.toFixed(1)} kgCO₂e/day`,
      suggestedAction: "Evaluate switching stationary boilers/heating from coal or furnace oil to natural gas or industrial heat pumps.",
      expectedBenefit: "Substantially lowers CO₂ per GJ and SO₂ / particulate output.",
      estimatedSavings: null,
    });
  }

  // 7. Line comparison & emission intensity
  const withIntensity = state.machines
    .map((m, idx) => ({ m, t: metrics.machineTelemetry[idx]! }))
    .filter((x) => x.t.intensityPerUnit !== null);
  if (withIntensity.length >= 2) {
    const top = [...withIntensity].sort((a, b) => b.t.totalCo2eDaily - a.t.totalCo2eDaily)[0]!;
    recs.push({
      id: "intensity-focus",
      priority: "LOW",
      title: `Prioritize optimization on highest-emitting unit: ${top.m.name}`,
      detectedIssue: `${top.m.name} accounts for the largest daily CO₂e share (${top.t.totalCo2eDaily.toFixed(1)} kgCO₂e/day).`,
      supportingReadings: `Intensity: ${top.t.intensityPerUnit?.toFixed(3)} kgCO₂e / ${top.m.outputUnit}`,
      suggestedAction: "Track batch-level energy intensity weekly and benchmark against best-performing shifts.",
      expectedBenefit: "Focuses engineering effort on the largest single emission contributor.",
      estimatedSavings: null,
    });
  }

  // 8. Sensor connectivity / calibration health
  if (metrics.onlineSensorsCount < metrics.totalSensorsCount) {
    recs.push({
      id: "sensor-health",
      priority: "HIGH",
      title: "Restore disconnected / faulty industrial sensors",
      detectedIssue: `${metrics.totalSensorsCount - metrics.onlineSensorsCount} sensor(s) are offline or faulted.`,
      supportingReadings: `Online sensors: ${metrics.onlineSensorsCount} / ${metrics.totalSensorsCount}`,
      suggestedAction: "Check field gateway wiring, Modbus/4-20 mA loop power, and calibration status before relying on totals.",
      expectedBenefit: "Eliminates blind spots in emission accounting and compliance logs.",
      estimatedSavings: null,
    });
  }

  return recs;
}

export function applyScenarioPreset(
  prev: IndustrialFactoryState,
  scenario: ScenarioPresetId,
): IndustrialFactoryState {
  const fresh = createInitialIndustrialState();
  fresh.simStatus = prev.simStatus === "IDLE" ? "RUNNING" : prev.simStatus;
  fresh.activeScenario = scenario;
  fresh.cumulativeKwh = prev.cumulativeKwh;
  fresh.cumulativeElapsedHr = prev.cumulativeElapsedHr;
  fresh.trend = prev.trend;

  if (scenario === "normal") {
    return fresh;
  }
  if (scenario === "high_load") {
    fresh.machines = fresh.machines.map((m) => ({ ...m, loadPct: Math.min(110, m.loadPct + 25) }));
    return fresh;
  }
  if (scenario === "excess_fuel") {
    fresh.machines = fresh.machines.map((m) =>
      m.fuelType !== "none" ? { ...m, fuelMultiplier: 1.42 } : m,
    );
    fresh.abnormalEmissions = true;
    return fresh;
  }
  if (scenario === "high_pm") {
    fresh.highParticulateFault = true;
    fresh.abnormalEmissions = true;
    return fresh;
  }
  if (scenario === "sensor_failure") {
    fresh.cemsSensors.pm.status = "DISCONNECTED";
    fresh.cemsSensors.flow.status = "FAULT";
    fresh.airZones = fresh.airZones.map((z) =>
      z.id === "boiler_room" ? { ...z, status: "DISCONNECTED" } : z,
    );
    return fresh;
  }
  if (scenario === "energy_opt") {
    fresh.machines = fresh.machines.map((m) => ({
      ...m,
      idleHoursPerDay: Math.min(0.5, m.idleHoursPerDay),
      operatingHoursPerDay: Math.max(4, m.operatingHoursPerDay - Math.max(0, m.idleHoursPerDay - 0.5)),
      loadPct: m.category === "compressor" ? 56 : m.loadPct,
    }));
    return fresh;
  }
  return fresh;
}
