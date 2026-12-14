/**
 * Centralized Sensor Registry & Calibration Store (Sections 6 & 18).
 *
 * Strictly enforces honest metadata: unknown manufacturer specs, ranges, or
 * calibration certificates are recorded as "NOT CONFIGURED" / "NOT AVAILABLE"
 * — never fabricated.
 */
import { useSyncExternalStore } from "react";

export type SensorDataMode =
  | "SIMULATED"
  | "LIVE HARDWARE"
  | "MANUAL INPUT"
  | "IMPORTED DATA"
  | "DISCONNECTED"
  | "SENSOR ERROR";

export type CalibrationLifecycleStatus =
  | "CALIBRATED"
  | "CALIBRATION OVERDUE"
  | "NOT CALIBRATED"
  | "CALIBRATION UNAVAILABLE";

export type SensorVerificationState = "VERIFIED" | "NOT VERIFIED" | "NOT CONFIGURED";

export interface RegisteredSensor {
  sensorId: string;
  sensorName: string;
  scope: "personal" | "industrial";
  measurementPurpose: string;
  parameterMeasured: string;
  unit: string;
  configuredRange: string;
  manufacturerModel: string;
  location: string;
  associatedAsset: string;
  protocol: string;
  installationStatus: "VIRTUAL_DEMO" | "NOT_INSTALLED" | "CONFIGURED";
  dataMode: SensorDataMode;
  lastCommunication: string;
  verificationStatus: SensorVerificationState;
  calibration: {
    status: CalibrationLifecycleStatus;
    calibrationDate: string;
    method: string;
    referenceInstrument: string;
    certificateRef: string;
    nextDueDate: string;
    slope: number;
    offset: number;
    approved: boolean;
    notes: string;
  };
}

const REGISTRY_STORAGE_KEY = "ecotrack-sensor-registry-v1";
const REGISTRY_EVENT = "ecotrack-sensor-registry";

export function defaultRegisteredSensors(): RegisteredSensor[] {
  const now = new Date().toISOString();
  return [
    {
      sensorId: "ESP32-NEO6M-01",
      sensorName: "NEO-6M GPS + ESP32 Telemetry Node",
      scope: "personal",
      measurementPurpose: "Collect GPS coordinates and derive route distance via Haversine formula (does not measure fuel).",
      parameterMeasured: "Latitude, Longitude, Speed",
      unit: "deg / km",
      configuredRange: "WGS84 Global",
      manufacturerModel: "NOT CONFIGURED (Virtual u-blox NEO-6M model)",
      location: "Personal Transport Lab",
      associatedAsset: "Personal Vehicle",
      protocol: "SIMULATED_UART_9600",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "GNSS satellite lock check",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Virtual simulation model only.",
      },
    },
    {
      sensorId: "ESP32-PZEM004T-01",
      sensorName: "PZEM-004T + CT Smart Energy Meter",
      scope: "personal",
      measurementPurpose: "Monitor virtual AC voltage, current, active power, power factor, frequency, and energy.",
      parameterMeasured: "V, I, Active Power, PF, Hz, kWh",
      unit: "V / A / W / kWh",
      configuredRange: "UI config: 80–260 V AC (illustrative)",
      manufacturerModel: "NOT CONFIGURED (Virtual PZEM-004T v3.0 model)",
      location: "Personal Electricity Lab",
      associatedAsset: "Household Appliances",
      protocol: "SIMULATED_MODBUS_TTL",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Virtual load test",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "No physical mains connection.",
      },
    },
    {
      sensorId: "ESP32-HX711-SCALE-01",
      sensorName: "5 kg Load Cell + HX711 Food Scale",
      scope: "personal",
      measurementPurpose: "Measure food portion mass in grams (user selects food category manually).",
      parameterMeasured: "Mass",
      unit: "g",
      configuredRange: "UI config: 0–5000 g",
      manufacturerModel: "NOT CONFIGURED (Virtual 5 kg strain gauge)",
      location: "Personal Food Lab",
      associatedAsset: "Kitchen Scale",
      protocol: "SIMULATED_HX711_SPI",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATED",
        calibrationDate: "Simulated session zero/span",
        method: "User tare & span check (simulated)",
        referenceInstrument: "NOT AVAILABLE (virtual reference)",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: true,
        notes: "Load cell measures weight only, not food identity.",
      },
    },
    {
      sensorId: "ESP32-BIN-HCSR04-01",
      sensorName: "HC-SR04 Ultrasonic + Load Cell Smart Bin",
      scope: "personal",
      measurementPurpose: "Measure ultrasonic fill distance and waste mass independently (SG90 lid is an actuator).",
      parameterMeasured: "Distance (cm), Mass (kg)",
      unit: "cm / kg",
      configuredRange: "UI config: 2–400 cm",
      manufacturerModel: "NOT CONFIGURED (Virtual HC-SR04 + HX711)",
      location: "Personal Waste Lab",
      associatedAsset: "Smart Waste Bin",
      protocol: "SIMULATED_GPIO",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATED",
        calibrationDate: "Simulated zero-depth check",
        method: "Empty-bin depth baseline (simulated)",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: true,
        notes: "Fill % does not compute treatment CO₂e.",
      },
    },
    {
      sensorId: "CEMS-PRB-01",
      sensorName: "Heated Gas Sampling Probe & PTFE Line",
      scope: "industrial",
      measurementPurpose: "Collect and transport representative stack gas sample (sampling hardware only, not an analyzer).",
      parameterMeasured: "Sample Transport",
      unit: "N/A",
      configuredRange: "N/A",
      manufacturerModel: "NOT CONFIGURED (SS316L heated probe assembly)",
      location: "Stack CHIM-01 Sampling Port",
      associatedAsset: "CHIM-01",
      protocol: "HARDWIRED_TEMP_LOOP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Leak & heat-trace check",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Sampling probe does not independently measure gas concentrations.",
      },
    },
    {
      sensorId: "CEMS-NDIR-CO2",
      sensorName: "NDIR CO₂ Stack Analyzer",
      scope: "industrial",
      measurementPurpose: "Measure stack CO₂ volume concentration (does not measure all GHGs).",
      parameterMeasured: "CO₂ concentration",
      unit: "% vol",
      configuredRange: "UI config: 0–25% vol (illustrative)",
      manufacturerModel: "NOT CONFIGURED",
      location: "CEMS Rack — CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "NOT CALIBRATED",
        calibrationDate: "NOT AVAILABLE",
        method: "Zero/Span N₂ & certified CO₂ gas",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Illustrative simulation range only.",
      },
    },
    {
      sensorId: "CEMS-EC-CO",
      sensorName: "Electrochemical CO Analyzer",
      scope: "industrial",
      measurementPurpose: "Measure stack carbon monoxide concentration for combustion & safety monitoring.",
      parameterMeasured: "CO",
      unit: "ppm",
      configuredRange: "UI config: 0–2000 ppm (illustrative)",
      manufacturerModel: "NOT CONFIGURED",
      location: "CEMS Rack — CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "NOT CALIBRATED",
        calibrationDate: "NOT AVAILABLE",
        method: "Zero/Span CO gas",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Requires periodic span check in physical deployments.",
      },
    },
    {
      sensorId: "CEMS-EC-NOX",
      sensorName: "NOx Stack Analyzer (NO / NO₂ / Total NOx)",
      scope: "industrial",
      measurementPurpose: "Measure nitrogen oxides (explicitly distinguishes NO, NO₂, and Total NOx as NO₂).",
      parameterMeasured: "NO, NO₂, Total NOx",
      unit: "ppm / mg/Nm³",
      configuredRange: "UI config: 0–1000 ppm (illustrative)",
      manufacturerModel: "NOT CONFIGURED",
      location: "CEMS Rack — CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "NOT CALIBRATED",
        calibrationDate: "NOT AVAILABLE",
        method: "NO/NO₂ converter efficiency & span check",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "NO₂-only cells cannot report Total NOx without NO measurement or converter.",
      },
    },
    {
      sensorId: "CEMS-EC-SO2",
      sensorName: "Electrochemical SO₂ Analyzer",
      scope: "industrial",
      measurementPurpose: "Measure stack sulfur dioxide concentration.",
      parameterMeasured: "SO₂",
      unit: "ppm / mg/Nm³",
      configuredRange: "UI config: 0–1000 ppm (illustrative)",
      manufacturerModel: "NOT CONFIGURED",
      location: "CEMS Rack — CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "NOT CALIBRATED",
        calibrationDate: "NOT AVAILABLE",
        method: "Zero/Span SO₂ gas",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Simulated stack SO₂ node.",
      },
    },
    {
      sensorId: "CEMS-OPT-PM",
      sensorName: "Optical Particulate Monitor (Stack)",
      scope: "industrial",
      measurementPurpose: "Measure stack PM2.5 / PM10 concentrations (optical monitor requires gravimetric calibration for stack compliance).",
      parameterMeasured: "PM2.5, PM10",
      unit: "µg/m³",
      configuredRange: "UI config: 0–1000 µg/m³ (illustrative)",
      manufacturerModel: "NOT CONFIGURED",
      location: "Stack CHIM-01 Optical Port",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION OVERDUE",
        calibrationDate: "NOT AVAILABLE",
        method: "Isokinetic gravimetric correlation required",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "Review required before physical use",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Low-cost optical dust sensors are NOT equivalent to certified stack particulate monitors.",
      },
    },
    {
      sensorId: "CEMS-RTD-T",
      sensorName: "Stack Exhaust Temperature Sensor (RTD / K-Type)",
      scope: "industrial",
      measurementPurpose: "Measure stack temperature for ideal-gas flow normalization (does not measure emissions directly).",
      parameterMeasured: "Temperature",
      unit: "°C",
      configuredRange: "UI config: 0–650 °C",
      manufacturerModel: "NOT CONFIGURED",
      location: "Stack CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "4_20MA_MODBUS",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Dry-well temperature bath comparison",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Required input for Q_actual → Q_normal conversion.",
      },
    },
    {
      sensorId: "CEMS-PITOT-F",
      sensorName: "Stack Gas Velocity & Flow Monitor",
      scope: "industrial",
      measurementPurpose: "Measure actual stack volumetric flow rate (m³/h); normalized Nm³/h requires temperature, pressure, and moisture.",
      parameterMeasured: "Actual Volumetric Flow",
      unit: "m³/h",
      configuredRange: "UI config: 0–25,000 m³/h",
      manufacturerModel: "NOT CONFIGURED",
      location: "Stack CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "4_20MA_MODBUS",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Pitot traverse velocity calibration",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Uncorrected actual flow is never treated as Nm³/h.",
      },
    },
    {
      sensorId: "CEMS-PT-ABS",
      sensorName: "Stack Absolute Pressure Transmitter",
      scope: "industrial",
      measurementPurpose: "Provide absolute stack pressure (kPa) for gas flow normalization.",
      parameterMeasured: "Absolute Pressure",
      unit: "kPa",
      configuredRange: "UI config: 80–120 kPa",
      manufacturerModel: "NOT CONFIGURED",
      location: "Stack CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "4_20MA_MODBUS",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Deadweight / reference manometer",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Optional/configurable; missing pressure marks dry flow INCOMPLETE.",
      },
    },
    {
      sensorId: "CEMS-H2O-M",
      sensorName: "Stack Moisture Analyzer",
      scope: "industrial",
      measurementPurpose: "Provide flue-gas water vapor fraction (B_ws) for wet-to-dry flow conversion.",
      parameterMeasured: "Moisture Fraction",
      unit: "fraction (0–1)",
      configuredRange: "UI config: 0–0.30",
      manufacturerModel: "NOT CONFIGURED",
      location: "Stack CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Condenser / wet-bulb reference",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Missing moisture marks wet-to-dry normalization INCOMPLETE.",
      },
    },
    {
      sensorId: "CEMS-O2-ANL",
      sensorName: "Zirconia / Paramagnetic O₂ Analyzer",
      scope: "industrial",
      measurementPurpose: "Measure dry-basis stack O₂% for reference-oxygen dilution correction.",
      parameterMeasured: "Oxygen (O₂)",
      unit: "% vol",
      configuredRange: "UI config: 0–21%",
      manufacturerModel: "NOT CONFIGURED",
      location: "CEMS Rack — CHIM-01",
      associatedAsset: "CHIM-01",
      protocol: "MODBUS_TCP",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "Ambient air (20.9%) + N₂ zero check",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Applied only when dry-basis O₂ correction is enabled.",
      },
    },
    {
      sensorId: "IND-3PH-MTR-01",
      sensorName: "Plant 3-Phase Industrial Energy Meter",
      scope: "industrial",
      measurementPurpose: "Measure industrial three-phase voltage, current, power factor, active power, and kWh.",
      parameterMeasured: "3φ V_L, I_L, PF, kW, kWh",
      unit: "V / A / kW / kWh",
      configuredRange: "UI config: 415 V AC 3φ",
      manufacturerModel: "NOT CONFIGURED",
      location: "Main LT Electrical Panel",
      associatedAsset: "UNIT-A / UNIT-B",
      protocol: "MODBUS_RTU_RS485",
      installationStatus: "VIRTUAL_DEMO",
      dataMode: "SIMULATED",
      lastCommunication: now,
      verificationStatus: "NOT VERIFIED",
      calibration: {
        status: "CALIBRATION UNAVAILABLE",
        calibrationDate: "NOT AVAILABLE",
        method: "CT/PT ratio & reference clamp check",
        referenceInstrument: "NOT AVAILABLE",
        certificateRef: "NOT AVAILABLE",
        nextDueDate: "NOT AVAILABLE",
        slope: 1,
        offset: 0,
        approved: false,
        notes: "Electrical power cannot measure machine fuel consumption.",
      },
    },
  ];
}

let cache: RegisteredSensor[] | null = null;

function readRegistry(): RegisteredSensor[] {
  if (cache) return cache;
  if (typeof window === "undefined") return defaultRegisteredSensors();
  try {
    const raw = window.localStorage.getItem(REGISTRY_STORAGE_KEY);
    if (!raw) {
      cache = defaultRegisteredSensors();
      return cache;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      cache = parsed as RegisteredSensor[];
      return cache;
    }
  } catch {
    /* ignore */
  }
  cache = defaultRegisteredSensors();
  return cache;
}

function commitRegistry(next: RegisteredSensor[]) {
  cache = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(REGISTRY_EVENT));
  }
}

export function updateSensorCalibration(
  sensorId: string,
  patch: Partial<RegisteredSensor["calibration"]>,
  dataMode?: SensorDataMode,
) {
  const next = readRegistry().map((s) =>
    s.sensorId === sensorId
      ? {
          ...s,
          ...(dataMode ? { dataMode } : {}),
          lastCommunication: new Date().toISOString(),
          calibration: { ...s.calibration, ...patch },
        }
      : s,
  );
  commitRegistry(next);
}

export function resetSensorRegistry() {
  commitRegistry(defaultRegisteredSensors());
}

const SERVER_SNAPSHOT = defaultRegisteredSensors();

export function useSensorRegistry(): RegisteredSensor[] {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => {};
      const onStorage = (e: StorageEvent) => {
        if (e.key === REGISTRY_STORAGE_KEY) {
          cache = null;
          cb();
        }
      };
      window.addEventListener(REGISTRY_EVENT, cb);
      window.addEventListener("storage", onStorage);
      return () => {
        window.removeEventListener(REGISTRY_EVENT, cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    () => readRegistry(),
    () => SERVER_SNAPSHOT,
  );
}
