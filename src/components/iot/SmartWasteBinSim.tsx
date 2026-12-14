import { useState } from "react";
import { CheckCircle2, Info, Minus, Plus, Radio, Recycle, RotateCcw, Save, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WASTE_NOT_QUANTIFIED, WASTE_PATHWAYS, type WastePathway } from "@/lib/carbon-calculator";
import { submitSensorReading } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

export function SmartWasteBinSim() {
  const [lidOpen, setLidOpen] = useState(false);
  const [binHeightCm, setBinHeightCm] = useState(60);
  const [weightKg, setWeightKg] = useState(0);
  const [wasteHeightCm, setWasteHeightCm] = useState(0);
  const [pathway, setPathway] = useState<WastePathway>("composting");
  const [sensorOnline, setSensorOnline] = useState(true);
  const [simId, setSimId] = useState(() => `waste-${Date.now()}`);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txActive, setTxActive] = useState(false);

  // Independent ultrasonic reading: distance from top-mounted HC-SR04 to waste surface.
  const ultrasonicDistanceCm = Math.max(2, binHeightCm - wasteHeightCm);
  const fillLevelPct = Math.max(0, Math.min(100, ((binHeightCm - ultrasonicDistanceCm) / binHeightCm) * 100));

  const bumpSim = () => setSimId(`waste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  const addWaste = (kgDelta: number, cmDelta: number) => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!sensorOnline) {
      setErrorMsg("HC-SR04 / HX711 sensors are disconnected.");
      return;
    }
    setLidOpen(true);
    setWeightKg((w) => Math.max(0, Number((w + kgDelta).toFixed(2))));
    setWasteHeightCm((h) => Math.max(0, Math.min(binHeightCm - 2, Number((h + cmDelta).toFixed(1)))));
    bumpSim();
  };

  const handleReset = () => {
    setWeightKg(0);
    setWasteHeightCm(0);
    setLidOpen(false);
    setErrorMsg(null);
    setSavedNotice(null);
    bumpSim();
  };

  const handleSave = () => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!sensorOnline) {
      setErrorMsg("Smart bin sensors are offline.");
      return;
    }
    setTxActive(true);
    window.setTimeout(() => setTxActive(false), 700);

    const pathwayLabel = WASTE_PATHWAYS.find((p) => p.id === pathway)?.label ?? pathway;
    const res = submitSensorReading({
      deviceId: "ESP32-BIN-HCSR04-01",
      deviceType: "smart-waste-bin",
      simulationId: simId,
      dataSource: "SIMULATED",
      payload: {
        kind: "waste",
        weightKg,
        fillLevelPct,
        ultrasonicDistanceCm,
        binHeightCm,
        wastePathway: pathway,
        wasteCategoryLabel: pathwayLabel,
      },
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setSavedNotice(
      `Saved ${res.record.measurementValue} kg (${fillLevelPct.toFixed(0)}% fill, ${pathwayLabel}). CO₂e not quantified (no verified waste factor).`,
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Module 04 · Smart Waste Management</p>
            <h2 className="mt-1 text-xl font-semibold">ESP32 + HC-SR04 + Load Cell + Servo Lid</h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-surface-soft px-2 py-0.5 font-semibold text-primary">
              {sensorOnline ? "SIMULATED" : "DISCONNECTED"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", sensorOnline ? "bg-surface-soft text-primary" : "bg-destructive/10 text-destructive")}>
              {sensorOnline ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {sensorOnline ? "Sensors Online" : "Sensor Fault"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", txActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              <Radio className="size-3.5" /> {txActive ? "TX Saving…" : lidOpen ? "LID OPEN" : "LID CLOSED"}
            </span>
          </div>
        </div>

        {/* Smart Bin SVG */}
        <div className="mt-5 rounded-md border border-border bg-surface-soft/50 p-5">
          <svg viewBox="0 0 380 210" className="mx-auto w-full max-w-sm" role="img" aria-label="Smart waste bin simulation">
            {/* Servo Lid */}
            <g
              transform={lidOpen ? "translate(105, 42) rotate(-32)" : "translate(105, 42) rotate(0)"}
              style={{ transition: "transform 280ms ease" }}
            >
              <rect x="0" y="-10" width="170" height="12" rx="4" fill="var(--primary)" />
              <rect x="68" y="-17" width="34" height="7" rx="3" fill="var(--primary)" />
            </g>
            {/* HC-SR04 ultrasonic sensor mounted inside top rim */}
            <rect x="172" y="48" width="36" height="10" rx="2" fill="var(--foreground)" />
            {sensorOnline && (
              <line
                x1="190"
                y1="58"
                x2="190"
                y2={176 - (fillLevelPct / 100) * 116}
                stroke="var(--primary)"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            )}
            {/* Bin Body */}
            <rect x="112" y="46" width="156" height="132" rx="8" fill="var(--card)" stroke="var(--border)" strokeWidth="2.5" />
            {/* Fill Level */}
            {fillLevelPct > 0 && (
              <rect
                x="116"
                y={176 - (fillLevelPct / 100) * 118}
                width="148"
                height={(fillLevelPct / 100) * 118}
                rx="4"
                fill={fillLevelPct > 80 ? "var(--chart-5)" : "var(--chart-2)"}
                fillOpacity="0.7"
              />
            )}
            {/* Load cell base */}
            <rect x="102" y="182" width="176" height="14" rx="4" fill="var(--muted-foreground)" fillOpacity="0.35" />
            <text x="190" y="193" textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--foreground)">
              LOAD CELL + HX711 BASE
            </text>
          </svg>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Cell label="Load Cell Mass" value={sensorOnline ? `${weightKg.toFixed(2)} kg` : "ERR"} />
            <Cell label="HC-SR04 Distance" value={sensorOnline ? `${ultrasonicDistanceCm.toFixed(1)} cm` : "ERR"} />
            <Cell label="Fill Level" value={sensorOnline ? `${fillLevelPct.toFixed(0)} %` : "ERR"} />
            <Cell label="Est. CO₂e" value="Not quantified" />
          </div>
        </div>

        <p className="mt-4 flex gap-2 rounded-md border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
          Ultrasonic distance (HC-SR04) and waste mass (Load Cell) are measured independently; SG90 servo is a lid actuator only. Fill % never calculates treatment emissions. {WASTE_NOT_QUANTIFIED}
        </p>

        {errorMsg && <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{errorMsg}</p>}
        {savedNotice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-primary/30 bg-surface-soft px-3 py-2 text-sm text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" /> {savedNotice}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setLidOpen((v) => !v)}>
            {lidOpen ? "Close lid (Servo)" : "Open lid (Servo)"}
          </Button>
          <Button type="button" onClick={handleSave}>
            <Save /> Save reading
          </Button>
          <Button type="button" variant="outline" onClick={handleReset}>
            <RotateCcw /> Reset bin
          </Button>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-semibold">
            <Recycle className="size-4 text-primary" /> Bin &amp; pathway controls
          </h3>
          <div className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="iot-waste-pathway">Waste treatment pathway</Label>
              <Select value={pathway} onValueChange={(v) => { setPathway(v as WastePathway); bumpSim(); }}>
                <SelectTrigger id="iot-waste-pathway"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WASTE_PATHWAYS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="iot-bin-height">Configured bin height (cm)</Label>
              <Select value={String(binHeightCm)} onValueChange={(v) => setBinHeightCm(Number(v))}>
                <SelectTrigger id="iot-bin-height"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="40">40 cm (Desk bin)</SelectItem>
                  <SelectItem value="60">60 cm (Standard kitchen bin)</SelectItem>
                  <SelectItem value="80">80 cm (Hostel / Utility bin)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-2 block">Deposit / remove waste</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => addWaste(0.25, 6)}><Plus /> 0.25 kg (Light)</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => addWaste(0.5, 10)}><Plus /> 0.50 kg (Dense)</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => addWaste(-0.25, -6)}><Minus /> Remove 0.25 kg</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => addWaste(0.1, 14)}><Plus /> Bulky (+14 cm)</Button>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase text-primary">Test scenarios &amp; faults</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPathway("composting");
                  setWeightKg(1.25);
                  setWasteHeightCm(Math.round(binHeightCm * 0.5));
                  setLidOpen(false);
                  bumpSim();
                }}
              >
                50% Organic Load
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setWeightKg(2.8);
                  setWasteHeightCm(Math.round(binHeightCm * 0.85));
                  bumpSim();
                }}
              >
                85% Full Alert
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setSensorOnline((v) => !v)}>
                {sensorOnline ? "Simulate Sensor Fault" : "Restore Sensors"}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">Hardware bill of materials (Simulated)</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><strong className="text-foreground">MCU:</strong> ESP32-WROOM-32</li>
            <li><strong className="text-foreground">Fill Sensor:</strong> HC-SR04 Ultrasonic (2–400 cm)</li>
            <li><strong className="text-foreground">Mass Sensor:</strong> Load Cell + HX711 Amplifier</li>
            <li><strong className="text-foreground">Actuator:</strong> SG90 Micro Servo (automatic lid)</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-border bg-background px-2.5 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}
