import { useEffect, useMemo, useRef, useState } from "react";
import { Car, CheckCircle2, Pause, Play, Radio, RotateCcw, Save, Square, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getFactor,
  TRANSPORT_MODES,
  vehiclesForMode,
  type TransportMode,
} from "@/lib/carbon-calculator";
import { haversineMeters } from "@/lib/gps-tracker";
import { submitSensorReading } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

type RoutePreset = {
  id: string;
  label: string;
  origin: string;
  destination: string;
  defaultKm: number;
  waypoints: [number, number][];
};

const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: "campus-commute",
    label: "Hostel → Engineering Campus (8.5 km)",
    origin: "North Gate Campus",
    destination: "Academic Block C",
    defaultKm: 8.5,
    waypoints: [
      [28.5450, 77.1926],
      [28.5512, 77.1984],
      [28.5590, 77.2055],
      [28.5675, 77.2130],
    ],
  },
  {
    id: "city-loop",
    label: "City Transit Loop (15.0 km)",
    origin: "Sector 14",
    destination: "Central Hub",
    defaultKm: 15,
    waypoints: [
      [28.6139, 77.2090],
      [28.6215, 77.2185],
      [28.6305, 77.2240],
      [28.6380, 77.2325],
    ],
  },
];

type DeviceState = "IDLE" | "RUNNING" | "PAUSED" | "SIGNAL_LOST" | "STOPPED";

function interpolateCoords(waypoints: [number, number][], progress01: number): [number, number] {
  const clamped = Math.max(0, Math.min(1, progress01));
  if (waypoints.length < 2) return waypoints[0] ?? [28.545, 77.1926];
  const segments = waypoints.length - 1;
  const scaled = clamped * segments;
  const idx = Math.min(segments - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const [lat1, lng1] = waypoints[idx]!;
  const [lat2, lng2] = waypoints[idx + 1]!;
  return [lat1 + (lat2 - lat1) * localT, lng1 + (lng2 - lng1) * localT];
}

const clock = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

export function SmartVehicleSim() {
  const [mode, setMode] = useState<TransportMode>("motorcycle");
  const [vehicleId, setVehicleId] = useState<string | null>("tw-moto-125");
  const [routeId, setRouteId] = useState<string>(ROUTE_PRESETS[0]!.id);
  const [targetKmInput, setTargetKmInput] = useState("8.5");
  const [deviceState, setDeviceState] = useState<DeviceState>("IDLE");
  const [gpsConnected, setGpsConnected] = useState(true);
  const [obdConnected, setObdConnected] = useState(true);
  const [distanceKm, setDistanceKm] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [simId, setSimId] = useState(() => `veh-${Date.now()}`);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txActive, setTxActive] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const route = useMemo(() => ROUTE_PRESETS.find((r) => r.id === routeId) ?? ROUTE_PRESETS[0]!, [routeId]);
  const vehicles = vehiclesForMode(mode);
  const factor = vehicleId && mode !== "other" ? getFactor(vehicleId) : null;
  const parsedTargetKm = Number(targetKmInput);
  const targetKm = Number.isFinite(parsedTargetKm) && parsedTargetKm > 0 ? parsedTargetKm : 0;

  const progress = targetKm > 0 ? Math.min(1, distanceKm / targetKm) : 0;
  const [lat, lng] = interpolateCoords(route.waypoints, progress);
  const startPt = route.waypoints[0]!;
  const straightHaversineKm = haversineMeters({ lat: startPt[0], lng: startPt[1] }, { lat, lng }) / 1000;
  const estimatedCo2 = factor ? distanceKm * factor.factor : null;
  // GPS does NOT measure fuel; OBD-II estimate is derived solely when telematics is enabled.
  const estimatedFuelL =
    obdConnected && estimatedCo2 !== null && (mode === "car" || mode === "motorcycle" || mode === "scooter")
      ? estimatedCo2 / 2.31
      : null;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (deviceState !== "RUNNING") return;

    timerRef.current = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setDistanceKm((prevDist) => {
        if (!gpsConnected) return prevDist;
        const stepKm = Math.max(0.18, Math.min(0.45, targetKm / 24));
        const nextDist = Math.min(targetKm, prevDist + stepKm);
        const phaseSpeed = 28 + 16 * Math.sin((nextDist / Math.max(targetKm, 0.1)) * Math.PI);
        setSpeedKmh(nextDist >= targetKm ? 0 : Math.round(phaseSpeed));
        if (nextDist >= targetKm) {
          setDeviceState("STOPPED");
        }
        return nextDist;
      });
    }, 500);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [deviceState, gpsConnected, targetKm]);

  const handleModeChange = (nextMode: TransportMode) => {
    setMode(nextMode);
    const list = vehiclesForMode(nextMode);
    setVehicleId(list[0]?.id ?? null);
  };

  const handleRouteChange = (nextRouteId: string) => {
    const preset = ROUTE_PRESETS.find((r) => r.id === nextRouteId) ?? ROUTE_PRESETS[0]!;
    setRouteId(preset.id);
    setTargetKmInput(String(preset.defaultKm));
    handleReset();
  };

  const handleStart = () => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!Number.isFinite(parsedTargetKm) || parsedTargetKm <= 0) {
      setErrorMsg("Enter a valid route distance greater than 0 km.");
      return;
    }
    if (!gpsConnected) {
      setDeviceState("SIGNAL_LOST");
      setErrorMsg("NEO-6M GPS signal is disconnected. Restore GPS lock before starting.");
      return;
    }
    setDistanceKm(0);
    setElapsedSec(0);
    setSpeedKmh(26);
    setSimId(`veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setDeviceState("RUNNING");
  };

  const handlePause = () => {
    setSpeedKmh(0);
    setDeviceState("PAUSED");
  };

  const handleResume = () => {
    if (!gpsConnected) {
      setDeviceState("SIGNAL_LOST");
      setErrorMsg("GPS signal is unavailable. Restore connection to resume.");
      return;
    }
    setErrorMsg(null);
    setDeviceState("RUNNING");
  };

  const persistTrip = (finalDist: number, finalSec: number) => {
    setErrorMsg(null);
    const startPt = route.waypoints[0]!;
    const [endLat, endLng] = interpolateCoords(route.waypoints, targetKm > 0 ? finalDist / targetKm : 0);
    const avgSpeed = finalSec > 0 ? finalDist / (finalSec / 3600) : 0;

    setTxActive(true);
    window.setTimeout(() => setTxActive(false), 700);

    const res = submitSensorReading({
      deviceId: "ESP32-NEO6M-01",
      deviceType: "smart-vehicle",
      simulationId: simId,
      dataSource: "SIMULATED",
      payload: {
        kind: "transport",
        mode,
        vehicleId,
        distanceKm: finalDist,
        durationSec: finalSec,
        avgSpeedKmh: avgSpeed,
        estimatedFuelLiters: estimatedFuelL !== null ? Number(estimatedFuelL.toFixed(3)) : null,
        startCoords: `${startPt[0].toFixed(4)}, ${startPt[1].toFixed(4)}`,
        endCoords: `${endLat.toFixed(4)}, ${endLng.toFixed(4)}`,
      },
    });

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const co2Str =
      res.record.calculatedCo2 === null
        ? "distance recorded (not quantified)"
        : `${res.record.calculatedCo2.toFixed(3)} kgCO₂`;
    setSavedNotice(`Trip transferred to EcoTrack Transport engine: ${res.record.measurementValue} km (${co2Str}).`);
  };

  const handleStop = () => {
    setSpeedKmh(0);
    setDeviceState("STOPPED");
    if (distanceKm > 0) {
      persistTrip(distanceKm, elapsedSec);
    }
  };

  const handleReset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setDeviceState("IDLE");
    setDistanceKm(0);
    setSpeedKmh(0);
    setElapsedSec(0);
    setErrorMsg(null);
    setSavedNotice(null);
    setSimId(`veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  };

  const toggleGpsFault = () => {
    const next = !gpsConnected;
    setGpsConnected(next);
    if (!next && deviceState === "RUNNING") {
      setSpeedKmh(0);
      setDeviceState("SIGNAL_LOST");
      setErrorMsg("NEO-6M GPS satellite lock lost during journey. Distance tracking paused.");
    } else if (next && deviceState === "SIGNAL_LOST") {
      setErrorMsg(null);
      setDeviceState("PAUSED");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Module 01 · Smart Vehicle Tracking</p>
            <h2 className="mt-1 text-xl font-semibold">ESP32 + NEO-6M GPS + Telematics</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-surface-soft px-2 py-0.5 font-semibold text-primary">
              {gpsConnected ? "SIMULATED" : "DISCONNECTED"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", gpsConnected ? "bg-surface-soft text-primary" : "bg-destructive/10 text-destructive")}>
              {gpsConnected ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {gpsConnected ? "GPS Fix: 3D (8 sats · HDOP 1.1)" : "GPS Signal Lost"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", txActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              <Radio className="size-3.5" /> {txActive ? "TX Saving…" : deviceState}
            </span>
          </div>
        </div>

        {/* Virtual Route SVG */}
        <div className="mt-5 rounded-md border border-border bg-surface-soft/50 p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Origin: <strong className="text-foreground">{route.origin}</strong></span>
            <span>Destination: <strong className="text-foreground">{route.destination}</strong></span>
          </div>
          <svg viewBox="0 0 600 130" className="w-full" role="img" aria-label="Animated vehicle route simulation">
            <rect x="0" y="0" width="600" height="130" rx="8" fill="var(--background)" />
            <path d="M 45 90 Q 190 25, 310 68 T 555 45" fill="none" stroke="var(--border)" strokeWidth="14" strokeLinecap="round" />
            <path d="M 45 90 Q 190 25, 310 68 T 555 45" fill="none" stroke="var(--primary)" strokeWidth="4" strokeDasharray="8 6" strokeOpacity="0.65" />
            <circle cx="45" cy="90" r="7" fill="var(--primary)" />
            <circle cx="555" cy="45" r="7" fill="var(--chart-2)" />
            <g transform={`translate(${45 + progress * 510}, ${90 - progress * 45 - Math.sin(progress * Math.PI) * 18})`}>
              <circle r="15" fill="var(--primary)" fillOpacity="0.18" />
              <circle r="9" fill="var(--primary)" />
              <text y="3" textAnchor="middle" fontSize="9" fill="var(--primary-foreground)" fontWeight="700">
                GPS
              </text>
            </g>
          </svg>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Readout label="Speedometer" value={`${speedKmh} km/h`} />
            <Readout label="Route Distance" value={`${distanceKm.toFixed(2)} / ${targetKm.toFixed(1)} km`} />
            <Readout label="Haversine Δ" value={`${straightHaversineKm.toFixed(2)} km`} />
            <Readout label="GPS Coords" value={gpsConnected ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : "NO FIX"} />
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Duration: {clock(elapsedSec)} · NEO-6M GPS measures position &amp; distance only (never fuel or emissions directly).
          </p>
        </div>

        {/* Hardware & Estimation Telemetry */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Estimated CO₂ (Registry)</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {estimatedCo2 === null ? "Not quantified" : `${estimatedCo2.toFixed(3)} kgCO₂`}
            </p>
          </div>
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Est. Fuel (OBD-II {obdConnected ? "ON" : "OFF"})</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {estimatedFuelL === null ? "N/A" : `${estimatedFuelL.toFixed(2)} L`}
            </p>
          </div>
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xs text-muted-foreground">Emission Factor</p>
            <p className="mt-1 text-sm font-medium">
              {factor ? `${factor.factor} ${factor.unit}` : "No verified factor"}
            </p>
          </div>
        </div>

        {errorMsg && <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{errorMsg}</p>}
        {savedNotice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-primary/30 bg-surface-soft px-3 py-2 text-sm text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" /> {savedNotice}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {deviceState === "IDLE" || deviceState === "STOPPED" ? (
            <Button type="button" onClick={handleStart}>
              <Play /> Start journey
            </Button>
          ) : deviceState === "PAUSED" || deviceState === "SIGNAL_LOST" ? (
            <Button type="button" onClick={handleResume}>
              <Play /> Resume
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={handlePause}>
              <Pause /> Pause
            </Button>
          )}
          {(deviceState === "RUNNING" || deviceState === "PAUSED" || deviceState === "SIGNAL_LOST") && (
            <Button type="button" variant="destructive" onClick={handleStop}>
              <Square /> Stop &amp; transfer trip
            </Button>
          )}
          {deviceState === "STOPPED" && distanceKm > 0 && (
            <Button type="button" variant="outline" onClick={() => persistTrip(distanceKm, elapsedSec)}>
              <Save /> Save reading
            </Button>
          )}
          <Button type="button" variant="outline" onClick={handleReset}>
            <RotateCcw /> Reset
          </Button>
          {!gpsConnected && targetKm > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const res = submitSensorReading({
                  deviceId: "MANUAL-FALLBACK",
                  deviceType: "smart-vehicle",
                  simulationId: `manual-${Date.now()}`,
                  dataSource: "MANUAL",
                  payload: {
                    kind: "transport",
                    mode,
                    vehicleId,
                    distanceKm: targetKm,
                    durationSec: 0,
                    avgSpeedKmh: 0,
                    estimatedFuelLiters: null,
                    startCoords: "MANUAL",
                    endCoords: "MANUAL",
                  },
                });
                if (res.ok) setSavedNotice(`Manual fallback saved (${targetKm} km) because GPS was unavailable.`);
              }}
            >
              Use manual fallback ({targetKm} km)
            </Button>
          )}
        </div>
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-semibold">
            <Car className="size-4 text-primary" /> Route &amp; vehicle configuration
          </h3>
          <div className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="iot-route">Preset route</Label>
              <Select value={routeId} onValueChange={handleRouteChange} disabled={deviceState === "RUNNING"}>
                <SelectTrigger id="iot-route"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROUTE_PRESETS.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="iot-veh-mode">Vehicle type</Label>
              <Select value={mode} onValueChange={(v) => handleModeChange(v as TransportMode)} disabled={deviceState === "RUNNING"}>
                <SelectTrigger id="iot-veh-mode"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TRANSPORT_MODES.map((m) => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {vehicles.length > 0 && (
              <div className="grid gap-1.5">
                <Label htmlFor="iot-veh-model">Category &amp; fuel (from factor registry)</Label>
                <Select value={vehicleId ?? ""} onValueChange={setVehicleId} disabled={deviceState === "RUNNING"}>
                  <SelectTrigger id="iot-veh-model"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {vehicles.map((v) => <SelectItem key={v.id} value={v.id}>{v.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="iot-veh-km">Planned trip distance (km)</Label>
              <Input
                id="iot-veh-km"
                type="number"
                min="0.1"
                step="0.5"
                value={targetKmInput}
                disabled={deviceState === "RUNNING"}
                onChange={(e) => setTargetKmInput(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase text-primary">Test scenarios &amp; faults</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={toggleGpsFault}>
                {gpsConnected ? "Simulate GPS Signal Loss" : "Restore GPS Lock"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setObdConnected((v) => !v)}>
                OBD-II: {obdConnected ? "Connected" : "Off"}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">Hardware bill of materials (Simulated)</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><strong className="text-foreground">MCU:</strong> ESP32-WROOM-32 (Wi-Fi + UART)</li>
            <li><strong className="text-foreground">GPS Receiver:</strong> u-blox NEO-6M (9600 bps NMEA, ±2.5 m CEP)</li>
            <li><strong className="text-foreground">Telematics:</strong> Optional ELM327 OBD-II interface</li>
            <li><strong className="text-foreground">Device ID:</strong> <span className="font-mono">ESP32-NEO6M-01</span></li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-border bg-background px-2.5 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}
