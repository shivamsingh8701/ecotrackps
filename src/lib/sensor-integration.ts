/**
 * Central Sensor Data Integration Service.
 *
 * Pipeline:
 * Virtual Sensor -> Sensor Reading -> Validation -> Data Integration Service
 * -> EcoTrack Calculation Engine (carbon-calculator.ts) -> Repository & Dashboard.
 */
import { useSyncExternalStore } from "react";
import {
  calculateFootprint,
  ELECTRICITY_FACTOR_ID,
  getFactor,
  WASTE_FACTOR_BY_PATHWAY,
  type CarbonResult,
  type Category,
  type FoodEntry,
  type GasType,
  type LifestyleInputs,
  type TransportMode,
  type Trip,
  type WastePathway,
} from "@/lib/carbon-calculator";
import {
  sensorRepository,
  subscribeSensorStorage,
  type DataSourceType,
  type DeviceType,
  type IntegratedSensorRecord,
} from "@/lib/storage/repository";

export type { DataSourceType, DeviceType, IntegratedSensorRecord };

export type VehicleSensorPayload = {
  kind: "transport";
  mode: TransportMode;
  vehicleId: string | null;
  distanceKm: number;
  durationSec: number;
  avgSpeedKmh: number;
  estimatedFuelLiters: number | null;
  startCoords: string;
  endCoords: string;
};

export type ElectricitySensorPayload = {
  kind: "electricity";
  energyKwh: number;
  voltageV: number;
  currentA: number;
  powerFactor: number;
  activePowerW: number;
  durationHours: number;
  activeAppliances: string[];
};

export type FoodSensorPayload = {
  kind: "food";
  foodItemId: string | null;
  foodLabel: string;
  grams: number;
  calibrated: boolean;
  tared: boolean;
};

export type WasteSensorPayload = {
  kind: "waste";
  weightKg: number;
  fillLevelPct: number;
  ultrasonicDistanceCm: number;
  binHeightCm: number;
  wastePathway: WastePathway;
  wasteCategoryLabel: string;
};

export type SensorReadingInput = {
  deviceId: string;
  deviceType: DeviceType;
  simulationId: string;
  dataSource: DataSourceType;
  timestamp?: string;
  payload:
    | VehicleSensorPayload
    | ElectricitySensorPayload
    | FoodSensorPayload
    | WasteSensorPayload;
};

export type ValidationResult = { valid: true } | { valid: false; error: string };
export type IntegrationResult = { ok: true; record: IntegratedSensorRecord } | { ok: false; error: string };

export function validateSensorReading(reading: SensorReadingInput): ValidationResult {
  if (!reading.deviceId.trim()) return { valid: false, error: "Device ID is required." };
  if (!reading.simulationId.trim()) {
    return { valid: false, error: "Simulation ID is required to prevent duplicate submissions." };
  }
  if (sensorRepository.existsBySimulationId(reading.simulationId)) {
    return {
      valid: false,
      error: "This reading has already been saved. Run or change the simulation before saving again.",
    };
  }

  const p = reading.payload;
  if (p.kind === "transport") {
    if (!Number.isFinite(p.distanceKm) || p.distanceKm <= 0) {
      return { valid: false, error: "Distance travelled must be greater than 0 km before saving." };
    }
    if (p.vehicleId) {
      try {
        getFactor(p.vehicleId);
      } catch {
        return { valid: false, error: `Unknown vehicle emission factor: ${p.vehicleId}` };
      }
    }
    return { valid: true };
  }

  if (p.kind === "electricity") {
    if (!Number.isFinite(p.energyKwh) || p.energyKwh <= 0) {
      return { valid: false, error: "Measured energy must be greater than 0 kWh before saving." };
    }
    if (!Number.isFinite(p.voltageV) || p.voltageV <= 0 || !Number.isFinite(p.currentA) || p.currentA < 0) {
      return { valid: false, error: "Invalid voltage or current sensor reading." };
    }
    return { valid: true };
  }

  if (p.kind === "food") {
    if (!Number.isFinite(p.grams) || p.grams <= 0) {
      return { valid: false, error: "Scale weight must be greater than 0 g before saving." };
    }
    if (!p.calibrated) {
      return { valid: false, error: "Load cell must be calibrated before saving a reading." };
    }
    if (p.foodItemId) {
      try {
        getFactor(p.foodItemId);
      } catch {
        return { valid: false, error: `Unknown food emission factor: ${p.foodItemId}` };
      }
    }
    return { valid: true };
  }

  if (p.kind === "waste") {
    if (!Number.isFinite(p.weightKg) || p.weightKg <= 0) {
      return { valid: false, error: "Waste weight must be greater than 0 kg before saving." };
    }
    if (!Number.isFinite(p.fillLevelPct) || p.fillLevelPct < 0 || p.fillLevelPct > 100) {
      return { valid: false, error: "Ultrasonic fill level reading is out of range (0–100%)." };
    }
    return { valid: true };
  }

  return { valid: false, error: "Unsupported sensor payload." };
}

function emptyLifestyle(): LifestyleInputs {
  return { trips: [], electricity: 0, foods: [], waste: 0, wastePathway: "other" };
}

export function submitSensorReading(reading: SensorReadingInput): IntegrationResult {
  const check = validateSensorReading(reading);
  if (!check.valid) return { ok: false, error: check.error };

  const timestamp = reading.timestamp ?? new Date().toISOString();
  const recordId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const p = reading.payload;
  const baseInput = emptyLifestyle();
  let emissionFactorId: string | null = null;
  let emissionFactorLabel: string | null = null;
  let emissionFactorValue: number | null = null;
  let emissionFactorUnit: string | null = null;
  let calculatedCo2: number | null = null;
  let gasType: GasType | null = null;
  let measurementType = "";
  let measurementValue = 0;
  let measurementUnit = "";
  let summaryLabel = "";
  const activityCategory: Category = p.kind;
  let metadata: Record<string, string | number | boolean | null> = {};

  if (p.kind === "transport") {
    const trip: Trip = { mode: p.mode, vehicleId: p.vehicleId, km: p.distanceKm };
    const result: CarbonResult = calculateFootprint({ ...baseInput, trips: [trip] });
    if (p.vehicleId && p.mode !== "other") {
      const f = getFactor(p.vehicleId);
      emissionFactorId = f.id;
      emissionFactorLabel = f.label;
      emissionFactorValue = f.factor;
      emissionFactorUnit = f.unit;
      calculatedCo2 = result.transport;
      gasType = f.gasType;
    }
    measurementType = "distance";
    measurementValue = Number(p.distanceKm.toFixed(3));
    measurementUnit = "km";
    summaryLabel = emissionFactorLabel ?? `Other (${p.mode})`;
    metadata = {
      mode: p.mode,
      vehicleId: p.vehicleId,
      durationSec: p.durationSec,
      avgSpeedKmh: Number(p.avgSpeedKmh.toFixed(1)),
      estimatedFuelLiters: p.estimatedFuelLiters,
      startCoords: p.startCoords,
      endCoords: p.endCoords,
    };
  } else if (p.kind === "electricity") {
    const f = getFactor(ELECTRICITY_FACTOR_ID);
    const result = calculateFootprint({ ...baseInput, electricity: p.energyKwh });
    emissionFactorId = f.id;
    emissionFactorLabel = f.label;
    emissionFactorValue = f.factor;
    emissionFactorUnit = f.unit;
    calculatedCo2 = result.electricity;
    gasType = f.gasType;
    measurementType = "energy";
    measurementValue = Number(p.energyKwh.toFixed(4));
    measurementUnit = "kWh";
    summaryLabel = p.activeAppliances.length ? `Smart Meter (${p.activeAppliances.join(", ")})` : "Smart Meter Load";
    metadata = {
      voltageV: Number(p.voltageV.toFixed(1)),
      currentA: Number(p.currentA.toFixed(2)),
      powerFactor: Number(p.powerFactor.toFixed(2)),
      activePowerW: Number(p.activePowerW.toFixed(1)),
      durationHours: Number(p.durationHours.toFixed(2)),
      appliances: p.activeAppliances.join(", "),
    };
  } else if (p.kind === "food") {
    if (p.foodItemId) {
      const f = getFactor(p.foodItemId);
      const entry: FoodEntry = { itemId: p.foodItemId, grams: p.grams };
      const result = calculateFootprint({ ...baseInput, foods: [entry] });
      emissionFactorId = f.id;
      emissionFactorLabel = f.label;
      emissionFactorValue = f.factor;
      emissionFactorUnit = f.unit;
      calculatedCo2 = result.food;
      gasType = f.gasType;
    }
    measurementType = "food_mass";
    measurementValue = Number(p.grams.toFixed(1));
    measurementUnit = "g";
    summaryLabel = p.foodLabel;
    metadata = {
      foodItemId: p.foodItemId,
      foodLabel: p.foodLabel,
      calibrated: p.calibrated,
      tared: p.tared,
    };
  } else if (p.kind === "waste") {
    const result = calculateFootprint({ ...baseInput, waste: p.weightKg, wastePathway: p.wastePathway });
    const fid = WASTE_FACTOR_BY_PATHWAY[p.wastePathway];
    if (fid) {
      const f = getFactor(fid);
      emissionFactorId = f.id;
      emissionFactorLabel = f.label;
      emissionFactorValue = f.factor;
      emissionFactorUnit = f.unit;
      calculatedCo2 = result.waste;
      gasType = f.gasType;
    }
    measurementType = "waste_mass";
    measurementValue = Number(p.weightKg.toFixed(3));
    measurementUnit = "kg";
    summaryLabel = `Smart Bin (${p.wasteCategoryLabel}, ${Math.round(p.fillLevelPct)}% full)`;
    metadata = {
      fillLevelPct: Number(p.fillLevelPct.toFixed(1)),
      ultrasonicDistanceCm: Number(p.ultrasonicDistanceCm.toFixed(1)),
      binHeightCm: p.binHeightCm,
      wastePathway: p.wastePathway,
      wasteCategoryLabel: p.wasteCategoryLabel,
    };
  }

  const record: IntegratedSensorRecord = {
    recordId,
    deviceId: reading.deviceId,
    deviceType: reading.deviceType,
    activityCategory,
    measurementType,
    measurementValue,
    measurementUnit,
    timestamp,
    dataSource: reading.dataSource,
    simulationId: reading.simulationId,
    emissionFactorId,
    emissionFactorLabel,
    emissionFactorValue,
    emissionFactorUnit,
    calculatedCo2,
    gasType,
    summaryLabel,
    metadata,
  };

  try {
    sensorRepository.save(record);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to persist sensor reading.",
    };
  }

  return { ok: true, record };
}

export function deleteSensorRecord(recordId: string) {
  sensorRepository.remove(recordId);
}

export function clearSensorRecords(source?: DataSourceType) {
  sensorRepository.clear(source);
}

const EMPTY_RECORDS: IntegratedSensorRecord[] = [];

export function useSensorRecords(): IntegratedSensorRecord[] {
  return useSyncExternalStore(
    subscribeSensorStorage,
    () => sensorRepository.list(),
    () => EMPTY_RECORDS,
  );
}

export function summarizeSimulatedRecords(records: IntegratedSensorRecord[]) {
  const sim = records.filter((r) => r.dataSource === "SIMULATED");
  const byCat = (c: Category) => sim.filter((r) => r.activityCategory === c);
  const sumCo2 = (rs: IntegratedSensorRecord[]) => rs.reduce((a, r) => a + (r.calculatedCo2 ?? 0), 0);

  const transport = byCat("transport");
  const electricity = byCat("electricity");
  const food = byCat("food");
  const waste = byCat("waste");

  return {
    totalRecords: sim.length,
    transport: { count: transport.length, distanceKm: transport.reduce((a, r) => a + r.measurementValue, 0), co2: sumCo2(transport) },
    electricity: { count: electricity.length, energyKwh: electricity.reduce((a, r) => a + r.measurementValue, 0), co2: sumCo2(electricity) },
    food: { count: food.length, grams: food.reduce((a, r) => a + r.measurementValue, 0), co2e: sumCo2(food) },
    waste: {
      count: waste.length,
      weightKg: waste.reduce((a, r) => a + r.measurementValue, 0),
      co2e: waste.some((r) => r.calculatedCo2 !== null) ? sumCo2(waste) : null,
    },
  };
}

export function buildCalculatorInputsFromSimulated(records: IntegratedSensorRecord[]): {
  trips: { mode: TransportMode; vehicleId: string | null; km: string }[];
  electricity: string;
  foods: { itemId: string; grams: string }[];
  waste: string;
  wastePathway: WastePathway;
} {
  const sim = records.filter((r) => r.dataSource === "SIMULATED");

  const trips = sim
    .filter((r) => r.activityCategory === "transport")
    .map((r) => ({
      mode: (r.metadata?.["mode"] as TransportMode | undefined) ?? "motorcycle",
      vehicleId: (r.metadata?.["vehicleId"] as string | null | undefined) ?? r.emissionFactorId ?? null,
      km: String(Number(r.measurementValue.toFixed(2))),
    }));

  const totalKwh = sim
    .filter((r) => r.activityCategory === "electricity")
    .reduce((sum, r) => sum + r.measurementValue, 0);

  const foods = sim
    .filter((r) => r.activityCategory === "food" && r.emissionFactorId)
    .map((r) => ({
      itemId: r.emissionFactorId!,
      grams: String(Number(r.measurementValue.toFixed(1))),
    }));

  const wasteRecords = sim.filter((r) => r.activityCategory === "waste");
  const totalWasteKg = wasteRecords.reduce((sum, r) => sum + r.measurementValue, 0);
  const latestPathway = (wasteRecords[0]?.metadata?.["wastePathway"] as WastePathway | undefined) ?? "other";

  return {
    trips,
    electricity: totalKwh > 0 ? String(Number(totalKwh.toFixed(3))) : "",
    foods,
    waste: totalWasteKg > 0 ? String(Number(totalWasteKg.toFixed(2))) : "",
    wastePathway: latestPathway,
  };
}
