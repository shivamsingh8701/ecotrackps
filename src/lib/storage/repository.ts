/**
 * Database-ready repository interfaces & safe local development storage adapters.
 *
 * When a real database / backend API is configured later, implement these
 * interfaces without changing any UI or calculation engine code.
 */
import type { Category, GasType } from "@/lib/carbon-calculator";

export type DataSourceType = "SIMULATED" | "PHYSICAL" | "MANUAL";

export type DeviceType =
  | "smart-vehicle"
  | "smart-electricity"
  | "smart-food-scale"
  | "smart-waste-bin";

export interface IntegratedSensorRecord {
  recordId: string;
  deviceId: string;
  deviceType: DeviceType;
  activityCategory: Category;
  measurementType: string;
  measurementValue: number;
  measurementUnit: string;
  timestamp: string;
  dataSource: DataSourceType;
  simulationId: string;
  emissionFactorId: string | null;
  emissionFactorLabel: string | null;
  emissionFactorValue: number | null;
  emissionFactorUnit: string | null;
  calculatedCo2: number | null;
  gasType: GasType | null;
  summaryLabel: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface SensorRecordRepository {
  list(): IntegratedSensorRecord[];
  listBySource(source: DataSourceType): IntegratedSensorRecord[];
  listByCategory(category: Category): IntegratedSensorRecord[];
  existsBySimulationId(simulationId: string): boolean;
  save(record: IntegratedSensorRecord): void;
  remove(recordId: string): void;
  clear(source?: DataSourceType): void;
}

export interface TravelRecord {
  id: string;
  client_trip_id: string;
  date: string;
  transport_mode: string;
  distance_km: number;
  carbon_kg: number | null;
  factor_id: string | null;
  source: DataSourceType | "GPS";
  duration_seconds: number | null;
  created_at: string;
}

export interface TravelRecordRepository {
  list(): Promise<TravelRecord[]>;
  upsert(record: TravelRecord): Promise<void>;
}

const SENSOR_STORAGE_KEY = "ecotrack-sensor-records-v1";
const TRAVEL_STORAGE_KEY = "ecotrack-local-travel-v1";
const SENSOR_EVENT = "ecotrack-sensor-records";

function safeReadArray<T>(key: string): { items: T[]; corrupted: boolean } {
  if (typeof window === "undefined") return { items: [], corrupted: false };
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { items: [], corrupted: false };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { items: [], corrupted: true };
    return { items: parsed as T[], corrupted: false };
  } catch {
    return { items: [], corrupted: true };
  }
}

function safeWriteArray<T>(key: string, items: T[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

function isValidSensorRecord(value: unknown): value is IntegratedSensorRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<IntegratedSensorRecord>;
  return (
    typeof r.recordId === "string" &&
    typeof r.deviceId === "string" &&
    typeof r.deviceType === "string" &&
    typeof r.activityCategory === "string" &&
    typeof r.measurementType === "string" &&
    typeof r.measurementValue === "number" &&
    Number.isFinite(r.measurementValue) &&
    r.measurementValue >= 0 &&
    typeof r.measurementUnit === "string" &&
    typeof r.timestamp === "string" &&
    (r.dataSource === "SIMULATED" || r.dataSource === "PHYSICAL" || r.dataSource === "MANUAL") &&
    typeof r.simulationId === "string"
  );
}

class LocalSensorRecordRepository implements SensorRecordRepository {
  private cache: IntegratedSensorRecord[] | null = null;
  public lastWarning: string | null = null;

  private readAll(): IntegratedSensorRecord[] {
    if (this.cache) return this.cache;
    const { items, corrupted } = safeReadArray<unknown>(SENSOR_STORAGE_KEY);
    if (corrupted) {
      this.lastWarning = "Saved sensor readings could not be parsed, so EcoTrack started with a clean log.";
      this.cache = [];
      return this.cache;
    }
    this.cache = items.filter(isValidSensorRecord).slice(0, 120);
    return this.cache;
  }

  private commit(next: IntegratedSensorRecord[]) {
    this.cache = next.slice(0, 120);
    const ok = safeWriteArray(SENSOR_STORAGE_KEY, this.cache);
    this.lastWarning = ok ? null : "Sensor reading saved in session memory, but local storage could not be updated.";
    if (typeof window !== "undefined") window.dispatchEvent(new Event(SENSOR_EVENT));
  }

  public invalidateCache() {
    this.cache = null;
  }

  list(): IntegratedSensorRecord[] {
    return this.readAll();
  }

  listBySource(source: DataSourceType): IntegratedSensorRecord[] {
    return this.readAll().filter((r) => r.dataSource === source);
  }

  listByCategory(category: Category): IntegratedSensorRecord[] {
    return this.readAll().filter((r) => r.activityCategory === category);
  }

  existsBySimulationId(simulationId: string): boolean {
    return this.readAll().some((r) => r.simulationId === simulationId);
  }

  save(record: IntegratedSensorRecord): void {
    const existing = this.readAll();
    if (existing.some((r) => r.simulationId === record.simulationId)) {
      throw new Error("Duplicate sensor submission prevented for this reading.");
    }
    this.commit([record, ...existing]);
  }

  remove(recordId: string): void {
    this.commit(this.readAll().filter((r) => r.recordId !== recordId));
  }

  clear(source?: DataSourceType): void {
    if (!source) {
      this.commit([]);
      return;
    }
    this.commit(this.readAll().filter((r) => r.dataSource !== source));
  }
}

export const sensorRepository = new LocalSensorRecordRepository();

export function subscribeSensorStorage(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === SENSOR_STORAGE_KEY) {
      sensorRepository.invalidateCache();
      cb();
    }
  };
  window.addEventListener(SENSOR_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SENSOR_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

class LocalTravelRecordRepository implements TravelRecordRepository {
  async list(): Promise<TravelRecord[]> {
    const { items } = safeReadArray<TravelRecord>(TRAVEL_STORAGE_KEY);
    return items.filter(
      (r) =>
        r &&
        typeof r.id === "string" &&
        typeof r.distance_km === "number" &&
        Number.isFinite(r.distance_km),
    );
  }

  async upsert(record: TravelRecord): Promise<void> {
    const existing = await this.list();
    if (existing.some((r) => r.client_trip_id === record.client_trip_id)) return;
    safeWriteArray(TRAVEL_STORAGE_KEY, [record, ...existing].slice(0, 200));
  }
}

export const travelRepository: TravelRecordRepository = new LocalTravelRecordRepository();
