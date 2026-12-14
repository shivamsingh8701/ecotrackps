import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Play, Radio, RotateCcw, Save, Square, Wifi, WifiOff, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ELECTRICITY_FACTOR_ID, getFactor } from "@/lib/carbon-calculator";
import { submitSensorReading } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

type Appliance = {
  id: string;
  name: string;
  watts: number;
  powerFactor: number;
};

const APPLIANCES: Appliance[] = [
  { id: "led", name: "LED Bulb", watts: 9, powerFactor: 0.95 },
  { id: "fan", name: "Ceiling Fan", watts: 75, powerFactor: 0.90 },
  { id: "laptop", name: "Laptop", watts: 65, powerFactor: 0.92 },
  { id: "ac", name: "Air Conditioner", watts: 1500, powerFactor: 0.96 },
  { id: "fridge", name: "Refrigerator", watts: 180, powerFactor: 0.85 },
];

export function SmartElectricitySim() {
  const [active, setActive] = useState<Record<string, boolean>>({
    led: true,
    fan: true,
    laptop: true,
    ac: false,
    fridge: true,
  });
  const [running, setRunning] = useState(false);
  const [sensorOnline, setSensorOnline] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState("600");
  const [voltageV, setVoltageV] = useState(230.0);
  const [energyKwh, setEnergyKwh] = useState(0);
  const [elapsedSimHours, setElapsedSimHours] = useState(0);
  const [simId, setSimId] = useState(() => `elec-${Date.now()}`);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txActive, setTxActive] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const factor = getFactor(ELECTRICITY_FACTOR_ID);

  const loadMetrics = useMemo(() => {
    const onList = APPLIANCES.filter((a) => active[a.id]);
    const totalWatts = onList.reduce((sum, a) => sum + a.watts, 0);
    if (totalWatts === 0) {
      return { onList, activePowerW: 0, powerFactor: 1, currentA: 0 };
    }
    const weightedPf = onList.reduce((sum, a) => sum + a.watts * a.powerFactor, 0) / totalWatts;
    const currentA = totalWatts / (voltageV * weightedPf);
    // Recompute P = V * I * PF so displayed meter formula stays mathematically exact.
    const activePowerW = voltageV * currentA * weightedPf;
    return { onList, activePowerW, powerFactor: weightedPf, currentA };
  }, [active, voltageV]);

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
    if (!running || !sensorOnline) return;

    const mult = Number(speedMultiplier) || 600;
    const tickSec = 0.5;
    timerRef.current = setInterval(() => {
      // Deterministic tiny grid fluctuation around 230V
      setVoltageV(229.4 + ((Date.now() % 13) * 0.1));
      const deltaHours = (tickSec * mult) / 3600;
      setElapsedSimHours((h) => h + deltaHours);
      setEnergyKwh((k) => k + (loadMetrics.activePowerW * deltaHours) / 1000);
    }, 500);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running, sensorOnline, speedMultiplier, loadMetrics.activePowerW]);

  const estimatedCo2 = energyKwh * factor.factor;

  const startMeter = () => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!sensorOnline) {
      setErrorMsg("PZEM-004T module is offline. Reconnect sensor before monitoring.");
      return;
    }
    setSimId(`elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    setRunning(true);
  };

  const stopAndSave = (alsoSave: boolean) => {
    setRunning(false);
    if (!alsoSave) return;
    setErrorMsg(null);
    setTxActive(true);
    window.setTimeout(() => setTxActive(false), 700);

    const res = submitSensorReading({
      deviceId: "ESP32-PZEM004T-01",
      deviceType: "smart-electricity",
      simulationId: simId,
      dataSource: "SIMULATED",
      payload: {
        kind: "electricity",
        energyKwh,
        voltageV,
        currentA: loadMetrics.currentA,
        powerFactor: loadMetrics.powerFactor,
        activePowerW: loadMetrics.activePowerW,
        durationHours: elapsedSimHours,
        activeAppliances: loadMetrics.onList.map((a) => a.name),
      },
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setSavedNotice(
      `Saved ${res.record.measurementValue} kWh (${res.record.calculatedCo2?.toFixed(3)} kgCO₂) to EcoTrack Electricity engine.`,
    );
  };

  const resetMeter = () => {
    setRunning(false);
    setEnergyKwh(0);
    setElapsedSimHours(0);
    setErrorMsg(null);
    setSavedNotice(null);
    setSimId(`elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  };

  const applyPreset = (preset: "study" | "summer" | "standby") => {
    setSavedNotice(null);
    if (preset === "study") setActive({ led: true, fan: true, laptop: true, ac: false, fridge: true });
    if (preset === "summer") setActive({ led: true, fan: true, laptop: true, ac: true, fridge: true });
    if (preset === "standby") setActive({ led: false, fan: false, laptop: false, ac: false, fridge: true });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Module 02 · Smart Electricity Monitoring</p>
            <h2 className="mt-1 text-xl font-semibold">ESP32 + PZEM-004T Energy Meter</h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-surface-soft px-2 py-0.5 font-semibold text-primary">
              {sensorOnline ? "SIMULATED" : "DISCONNECTED"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", sensorOnline ? "bg-surface-soft text-primary" : "bg-destructive/10 text-destructive")}>
              {sensorOnline ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {sensorOnline ? "PZEM-004T Online" : "Sensor Disconnected"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", txActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              <Radio className="size-3.5" /> {txActive ? "TX Saving…" : running ? "SAMPLING" : "STANDBY"}
            </span>
          </div>
        </div>

        {/* Digital Energy Meter Readout */}
        <div className="mt-5 rounded-md border border-border bg-foreground p-5 text-background">
          <div className="flex items-center justify-between text-xs text-background/70">
            <span>DIGITAL ENERGY METER · VIRTUAL LOAD · {sensorOnline ? "50.00 Hz" : "-- Hz"}</span>
            <span>Simulated Window: {elapsedSimHours.toFixed(2)} h</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-background/65">Voltage (V)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{sensorOnline ? voltageV.toFixed(1) : "--"} V</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Current (I)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{sensorOnline ? loadMetrics.currentA.toFixed(2) : "--"} A</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Power Factor (PF)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{sensorOnline ? loadMetrics.powerFactor.toFixed(2) : "--"}</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Active Power (V×I×PF)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{sensorOnline ? loadMetrics.activePowerW.toFixed(0) : "--"} W</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Energy Consumed</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{energyKwh.toFixed(4)} kWh</p>
            </div>
            <div>
              <p className="text-xs text-background/65">Est. CO₂ ({factor.factor} kgCO₂/kWh)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{estimatedCo2.toFixed(4)} kg</p>
            </div>
          </div>
          <p className="mt-4 border-t border-background/15 pt-3 font-mono text-[11px] text-background/75">
            P = {voltageV.toFixed(1)} V × {loadMetrics.currentA.toFixed(2)} A × {loadMetrics.powerFactor.toFixed(2)} = {loadMetrics.activePowerW.toFixed(1)} W · E = P × t / 1000
          </p>
        </div>

        {errorMsg && <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{errorMsg}</p>}
        {savedNotice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-primary/30 bg-surface-soft px-3 py-2 text-sm text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" /> {savedNotice}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {!running ? (
            <Button type="button" onClick={startMeter}>
              <Play /> Start monitoring
            </Button>
          ) : (
            <Button type="button" variant="destructive" onClick={() => stopAndSave(true)}>
              <Square /> Stop &amp; save reading
            </Button>
          )}
          {!running && energyKwh > 0 && (
            <Button type="button" variant="outline" onClick={() => stopAndSave(true)}>
              <Save /> Save reading
            </Button>
          )}
          <Button type="button" variant="outline" onClick={resetMeter}>
            <RotateCcw /> Reset meter
          </Button>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold">
              <Zap className="size-4 text-primary" /> Virtual appliance loads
            </h3>
            <Select value={speedMultiplier} onValueChange={setSpeedMultiplier}>
              <SelectTrigger className="h-8 w-36 text-xs" aria-label="Time acceleration">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1× Real-time</SelectItem>
                <SelectItem value="60">60× (1m/s)</SelectItem>
                <SelectItem value="600">600× (10m/s)</SelectItem>
                <SelectItem value="3600">3600× (1h/s)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4 divide-y divide-border rounded-md border border-border">
            {APPLIANCES.map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.watts} W · PF {a.powerFactor}
                  </p>
                </div>
                <Switch
                  checked={Boolean(active[a.id])}
                  onCheckedChange={(checked) => setActive((prev) => ({ ...prev, [a.id]: checked }))}
                  aria-label={`Toggle ${a.name}`}
                />
              </label>
            ))}
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase text-primary">Test scenarios</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("study")}>Study Load</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("summer")}>Summer AC</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("standby")}>Standby</Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = !sensorOnline;
                  setSensorOnline(next);
                  if (!next) {
                    setRunning(false);
                    setErrorMsg("PZEM-004T UART timeout — sensor disconnected.");
                  } else {
                    setErrorMsg(null);
                  }
                }}
              >
                {sensorOnline ? "Disconnect Sensor" : "Reconnect Sensor"}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">Hardware bill of materials (Simulated)</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><strong className="text-foreground">MCU:</strong> ESP32-WROOM-32 (Wi-Fi Telemetry)</li>
            <li><strong className="text-foreground">Energy IC:</strong> PZEM-004T v3.0 (AC 80–260V)</li>
            <li><strong className="text-foreground">Current Sensor:</strong> 100A Split-Core Current Transformer</li>
            <li><strong className="text-foreground">Note:</strong> Purely virtual load model — no mains connection.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
