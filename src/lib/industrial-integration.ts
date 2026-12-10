/**
 * Industrial Data Integration Layer & Gateway Architecture.
 *
 * Pipeline:
 * Sensor -> Industrial Gateway (MQTT / HTTP / Modbus-ready) -> Validation
 * -> Industrial Repository (separate from Personal Data) -> Carbon Engine -> Dashboard.
 */
import { useSyncExternalStore } from "react";
import type { DataSourceType } from "@/lib/storage/repository";

export type SensorStatus = "ONLINE" | "DISCONNECTED" | "FAULT";
export type CalibrationStatus = "CALIBRATED" | "DUE" | "UNCALIBRATED";
export type GatewayProtocol = "SIMULATED_BUS" | "MQTT" | "HTTP_REST" | "MODBUS_TCP";
export type AccountScope = "organization" | "individual";

export interface IndustrialSensorRecord {
  recordId: string;
  factoryId: string;
  productionUnitId: string;
  machineId: string | null;
  chimneyId: string | null;
  sensorId: string;
  pollutantOrMeasurement: string;
  measurementValue: number | null;
  unit: string;
  timestamp: string;
  dataSource: DataSourceType;
  sensorStatus: SensorStatus;
  calibrationStatus: CalibrationStatus;
  mode: "SIMULATION" | "PHYSICAL";
  protocol: GatewayProtocol;
  notes?: string;
}

export interface IndustrialRecordRepository {
  list(): IndustrialSensorRecord[];
  saveBatch(records: IndustrialSensorRecord[]): void;
  clear(): void;
}

const INDUSTRIAL_STORAGE_KEY = "ecotrack-industrial-records-v1";
const INDUSTRIAL_EVENT = "ecotrack-industrial-records";

function safeReadIndustrial(): IndustrialSensorRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INDUSTRIAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is IndustrialSensorRecord =>
        Boolean(r) &&
        typeof r === "object" &&
        typeof (r as IndustrialSensorRecord).recordId === "string" &&
        typeof (r as IndustrialSensorRecord).factoryId === "string" &&
        typeof (r as IndustrialSensorRecord).sensorId === "string",
    );
  } catch {
    return [];
  }
}

class LocalIndustrialRepository implements IndustrialRecordRepository {
  private cache: IndustrialSensorRecord[] | null = null;

  private read(): IndustrialSensorRecord[] {
    if (this.cache) return this.cache;
    this.cache = safeReadIndustrial().slice(0, 200);
    return this.cache;
  }

  private commit(next: IndustrialSensorRecord[]) {
    this.cache = next.slice(0, 200);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(INDUSTRIAL_STORAGE_KEY, JSON.stringify(this.cache));
      } catch {
        /* stay in memory if storage quota exceeded */
      }
      window.dispatchEvent(new Event(INDUSTRIAL_EVENT));
    }
  }

  public invalidate() {
    this.cache = null;
  }

  list(): IndustrialSensorRecord[] {
    return this.read();
  }

  saveBatch(records: IndustrialSensorRecord[]): void {
    const valid = records.filter(
      (r) =>
        r.recordId &&
        r.factoryId &&
        r.sensorId &&
        (r.measurementValue === null || Number.isFinite(r.measurementValue)),
    );
    if (!valid.length) return;
    this.commit([...valid, ...this.read()]);
  }

  clear(): void {
    this.commit([]);
  }
}

export const industrialRepository = new LocalIndustrialRepository();

const EMPTY_IND: IndustrialSensorRecord[] = [];

export function useIndustrialRecords(): IndustrialSensorRecord[] {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => {};
      const onStorage = (e: StorageEvent) => {
        if (e.key === INDUSTRIAL_STORAGE_KEY) {
          industrialRepository.invalidate();
          cb();
        }
      };
      window.addEventListener(INDUSTRIAL_EVENT, cb);
      window.addEventListener("storage", onStorage);
      return () => {
        window.removeEventListener(INDUSTRIAL_EVENT, cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    () => industrialRepository.list(),
    () => EMPTY_IND,
  );
}
