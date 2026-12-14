import { useState } from "react";
import { CheckCircle2, Info, Minus, Plus, Radio, RotateCcw, Save, Scale, SlidersHorizontal, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FOOD_FACTORS } from "@/lib/carbon-calculator";
import { submitSensorReading } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

type FoodScaleOption = {
  id: string;
  label: string;
  factorId: string | null;
  factorValue: number | null;
};

const FOOD_OPTIONS: FoodScaleOption[] = [
  ...FOOD_FACTORS.map((f) => ({
    id: f.id,
    label: f.id === "food-pulse" ? "Pulses / Dal" : f.label,
    factorId: f.id,
    factorValue: f.factor,
  })),
  { id: "unverified-potato", label: "Potato (unquantified — no verified factor)", factorId: null, factorValue: null },
  { id: "unverified-paneer", label: "Paneer (unquantified — no verified factor)", factorId: null, factorValue: null },
  { id: "unverified-other", label: "Other food item (unquantified)", factorId: null, factorValue: null },
];

export function SmartFoodScaleSim() {
  const [selectedId, setSelectedId] = useState<string>("food-rice");
  const [grossGrams, setGrossGrams] = useState(0);
  const [tareOffset, setTareOffset] = useState(0);
  const [calibrated, setCalibrated] = useState(true);
  const [sensorOnline, setSensorOnline] = useState(true);
  const [simId, setSimId] = useState(() => `food-${Date.now()}`);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txActive, setTxActive] = useState(false);
  const [trayItems, setTrayItems] = useState<{ id: string; factorId: string | null; label: string; grams: number; co2e: number | null }[]>([]);

  const selected = FOOD_OPTIONS.find((x) => x.id === selectedId) ?? FOOD_OPTIONS[0]!;
  const netGrams = Math.max(0, grossGrams - tareOffset);
  const estimatedCo2e = selected.factorValue !== null ? (netGrams / 1000) * selected.factorValue : null;

  const bumpSim = () => setSimId(`food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  const adjustWeight = (delta: number) => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!sensorOnline) {
      setErrorMsg("HX711 amplifier is disconnected.");
      return;
    }
    setGrossGrams((prev) => Math.max(tareOffset, Math.min(5000, prev + delta)));
    bumpSim();
  };

  const handleTare = () => {
    setErrorMsg(null);
    setSavedNotice(null);
    setTareOffset(grossGrams);
    bumpSim();
  };

  const handleCalibrate = () => {
    setErrorMsg(null);
    setCalibrated(true);
    bumpSim();
  };

  const handleReset = () => {
    setGrossGrams(0);
    setTareOffset(0);
    setCalibrated(true);
    setErrorMsg(null);
    setSavedNotice(null);
    bumpSim();
  };

  const handleSave = () => {
    setErrorMsg(null);
    setSavedNotice(null);
    if (!sensorOnline) {
      setErrorMsg("HX711 load cell amplifier is offline.");
      return;
    }
    setTxActive(true);
    window.setTimeout(() => setTxActive(false), 700);

    const res = submitSensorReading({
      deviceId: "ESP32-HX711-SCALE-01",
      deviceType: "smart-food-scale",
      simulationId: simId,
      dataSource: "SIMULATED",
      payload: {
        kind: "food",
        foodItemId: selected.factorId,
        foodLabel: selected.label,
        grams: netGrams,
        calibrated,
        tared: tareOffset > 0,
      },
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const co2Str =
      res.record.calculatedCo2 === null
        ? "weight recorded (not quantified — no verified factor)"
        : `${res.record.calculatedCo2.toFixed(4)} kgCO₂e`;
    setSavedNotice(`Saved ${res.record.measurementValue} g of ${selected.label}: ${co2Str}.`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Module 03 · Smart Food Weighing</p>
            <h2 className="mt-1 text-xl font-semibold">ESP32 + 5 kg Load Cell + HX711</h2>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-surface-soft px-2 py-0.5 font-semibold text-primary">
              {sensorOnline ? "SIMULATED" : "DISCONNECTED"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", sensorOnline ? "bg-surface-soft text-primary" : "bg-destructive/10 text-destructive")}>
              {sensorOnline ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {sensorOnline ? "HX711 Ready" : "Load Cell Offline"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", calibrated ? "bg-muted text-foreground" : "bg-destructive/10 text-destructive")}>
              {calibrated ? "Calibrated" : "Uncalibrated"}
            </span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium", txActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              <Radio className="size-3.5" /> {txActive ? "TX Saving…" : "LIVE"}
            </span>
          </div>
        </div>

        {/* SVG Scale & Plate + OLED */}
        <div className="mt-5 rounded-md border border-border bg-surface-soft/50 p-5">
          <svg viewBox="0 0 420 175" className="mx-auto w-full max-w-md" role="img" aria-label="Digital food weighing scale simulation">
            {/* Plate & Food Portion */}
            <ellipse cx="210" cy="82" rx="115" ry="18" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
            {netGrams > 0 && (
              <ellipse
                cx="210"
                cy="76"
                rx={Math.min(88, 22 + netGrams / 10)}
                ry={Math.min(13, 5 + netGrams / 60)}
                fill="var(--chart-2)"
                fillOpacity="0.85"
              />
            )}
            {/* Scale Platter */}
            <rect x="75" y="92" width="270" height="10" rx="5" fill="var(--border)" />
            <rect x="195" y="102" width="30" height="12" fill="var(--muted-foreground)" fillOpacity="0.4" />
            {/* Scale Base & OLED Screen */}
            <rect x="65" y="114" width="290" height="52" rx="8" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
            <rect x="125" y="124" width="170" height="32" rx="4" fill="var(--foreground)" />
            <text x="210" y="144" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--accent)" fontFamily="monospace">
              {sensorOnline ? `${netGrams.toFixed(1)} g` : "ERR_HX711"}
            </text>
          </svg>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <MetricCell label="Net Weight" value={`${netGrams.toFixed(1)} g`} />
            <MetricCell label="Tare Offset" value={`${tareOffset.toFixed(1)} g`} />
            <MetricCell label="Selected Food" value={selected.label.split(" (")[0]!} />
            <MetricCell
              label="Est. Emissions"
              value={estimatedCo2e === null ? "Not quantified" : `${estimatedCo2e.toFixed(4)} kgCO₂e`}
            />
          </div>
        </div>

        <p className="mt-4 flex gap-2 rounded-md border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
          A 5 kg load cell measures mass (grams) only — it does not identify food type. Select the food item manually below (AI visual recognition is a future enhancement).
        </p>

        {errorMsg && <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{errorMsg}</p>}
        {savedNotice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-primary/30 bg-surface-soft px-3 py-2 text-sm text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-primary" /> {savedNotice}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button type="button" onClick={handleSave}>
            <Save /> Save reading
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={netGrams <= 0 || !calibrated || !sensorOnline}
            onClick={() => {
              setTrayItems((prev) => [
                ...prev,
                { id: `${Date.now()}`, factorId: selected.factorId, label: selected.label, grams: netGrams, co2e: estimatedCo2e },
              ]);
              setTareOffset(grossGrams);
              bumpSim();
            }}
          >
            <Plus /> Add to meal tray &amp; tare
          </Button>
          <Button type="button" variant="outline" onClick={handleTare}>
            Tare scale
          </Button>
          <Button type="button" variant="outline" onClick={handleCalibrate}>
            <SlidersHorizontal /> Calibrate
          </Button>
          <Button type="button" variant="outline" onClick={handleReset}>
            <RotateCcw /> Reset
          </Button>
        </div>

        {trayItems.length > 0 && (
          <div className="mt-5 rounded-md border border-border bg-background p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase text-primary">Multi-item meal tray ({trayItems.length})</p>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  let count = 0;
                  trayItems.forEach((item, idx) => {
                    const res = submitSensorReading({
                      deviceId: "ESP32-HX711-SCALE-01",
                      deviceType: "smart-food-scale",
                      simulationId: `tray-${item.id}-${idx}`,
                      dataSource: "SIMULATED",
                      payload: {
                        kind: "food",
                        foodItemId: item.factorId,
                        foodLabel: item.label,
                        grams: item.grams,
                        calibrated,
                        tared: true,
                      },
                    });
                    if (res.ok) count++;
                  });
                  setTrayItems([]);
                  setSavedNotice(`Saved ${count} food tray item(s) to EcoTrack Food engine.`);
                }}
              >
                Save all tray items
              </Button>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {trayItems.map((t) => (
                <li key={t.id} className="flex justify-between">
                  <span>{t.label}</span>
                  <span className="font-mono">{t.grams.toFixed(1)} g · {t.co2e === null ? "Not quantified" : `${t.co2e.toFixed(4)} kgCO₂e`}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 font-semibold">
            <Scale className="size-4 text-primary" /> Food portion controls
          </h3>
          <div className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="iot-food-select">Food item (selected manually)</Label>
              <Select value={selectedId} onValueChange={(v) => { setSelectedId(v); bumpSim(); }}>
                <SelectTrigger id="iot-food-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FOOD_OPTIONS.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-2 block">Add / remove mass on scale</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => adjustWeight(50)}><Plus /> 50 g</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => adjustWeight(100)}><Plus /> 100 g</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => adjustWeight(250)}><Plus /> 250 g</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => adjustWeight(-50)}><Minus /> 50 g</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => adjustWeight(-100)}><Minus /> 100 g</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setGrossGrams(tareOffset)}>Clear plate</Button>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase text-primary">Test scenarios &amp; faults</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => { setSelectedId("food-rice"); setTareOffset(0); setGrossGrams(220); setCalibrated(true); bumpSim(); }}>
                Rice Portion (220 g)
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => { setCalibrated(false); setErrorMsg("Scale marked uncalibrated — calibrate before saving."); }}>
                Simulate Uncalibrated
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setSensorOnline((v) => !v)}>
                {sensorOnline ? "Disconnect HX711" : "Reconnect HX711"}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">Hardware bill of materials (Simulated)</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li><strong className="text-foreground">MCU:</strong> ESP32-WROOM-32</li>
            <li><strong className="text-foreground">Load Cell:</strong> 5 kg straight-bar strain gauge</li>
            <li><strong className="text-foreground">ADC Amplifier:</strong> HX711 24-bit precision ADC</li>
            <li><strong className="text-foreground">Display:</strong> 0.96" I²C OLED status readout</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-border bg-background px-2.5 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}
