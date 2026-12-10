import { useState, type FormEvent } from "react";
import { AlertTriangle, Cpu, Plus, Power } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INDUSTRIAL_FUEL_FACTORS, type IndustrialFuelId } from "@/lib/carbon-calculator";
import {
  MACHINE_CATEGORIES,
  type IndustrialFactoryState,
  type IndustrialMachine,
  type IndustrialMetricsSummary,
  type MachineCategory,
} from "@/lib/industrial-simulation";

export function IndustrialMachineTracker({
  state,
  metrics,
  onToggleMachine,
  onUpdateLoad,
  onAddMachine,
}: {
  state: IndustrialFactoryState;
  metrics: IndustrialMetricsSummary;
  onToggleMachine: (id: string) => void;
  onUpdateLoad: (id: string, loadPct: number) => void;
  onAddMachine: (machine: IndustrialMachine) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<MachineCategory>("motor");
  const [unitId, setUnitId] = useState("UNIT-B");
  const [ratedKw, setRatedKw] = useState("30");
  const [fuelType, setFuelType] = useState<IndustrialFuelId>("none");
  const [fuelRate, setFuelRate] = useState("0");
  const [hours, setHours] = useState("10");
  const [outputPerHr, setOutputPerHr] = useState("100");
  const [outputUnit, setOutputUnit] = useState("units");

  const sortedByCo2 = state.machines
    .map((m, idx) => ({ m, t: metrics.machineTelemetry[idx]! }))
    .sort((a, b) => b.t.totalCo2eDaily - a.t.totalCo2eDaily);

  const topEmitter = sortedByCo2[0];

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const kw = Number(ratedKw);
    const hr = Number(hours);
    const fr = Number(fuelRate);
    const out = Number(outputPerHr);
    if (!name.trim() || !Number.isFinite(kw) || kw < 0 || !Number.isFinite(hr) || hr <= 0) return;

    onAddMachine({
      id: `MCH-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      productionUnitId: unitId,
      category,
      running: true,
      loadPct: 75,
      operatingHoursPerDay: Math.min(24, hr),
      idleHoursPerDay: 1,
      ratedPowerKw: kw,
      powerFactor: 0.88,
      fuelType,
      ratedFuelPerHr: fuelType === "none" ? 0 : Math.max(0, fr),
      fuelMultiplier: 1.0,
      productionOutputPerHr: Math.max(0, out),
      outputUnit: outputUnit.trim() || "units",
      chimneyId: fuelType === "none" ? null : "CHIM-01",
      energySensorStatus: "ONLINE",
    });
    setName("");
  };

  return (
    <div className="space-y-6">
      {/* Top Comparison Summary */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Machine-to-machine emission comparison</h2>
              <p className="text-xs text-muted-foreground">
                Each machine uses its own rated power, fuel factor, and load curve. Top contributor:{" "}
                <strong className="text-foreground">{topEmitter?.m.name ?? "—"}</strong>
              </p>
            </div>
          </div>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sortedByCo2.map(({ m, t }) => ({
                  name: m.name,
                  total: Number(t.totalCo2eDaily.toFixed(1)),
                }))}
                layout="vertical"
                margin={{ top: 4, right: 20, bottom: 4, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v} kgCO₂e/day`, "Estimated emissions"]} />
                <Bar dataKey="total" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Add Machine Form */}
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Plus className="size-4 text-primary" /> Add industrial machine
          </h3>
          <form onSubmit={handleAdd} className="mt-4 grid gap-3">
            <div className="grid gap-1">
              <Label htmlFor="mch-name">Machine name</Label>
              <Input id="mch-name" placeholder="e.g. Induction Furnace #2" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label htmlFor="mch-cat">Machine type</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as MachineCategory)}>
                  <SelectTrigger id="mch-cat"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MACHINE_CATEGORIES.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mch-unit">Production unit</Label>
                <Select value={unitId} onValueChange={setUnitId}>
                  <SelectTrigger id="mch-unit"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UNIT-A">Unit A (Thermal)</SelectItem>
                    <SelectItem value="UNIT-B">Unit B (Machining)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="grid gap-1">
                <Label htmlFor="mch-kw">Power (kW)</Label>
                <Input id="mch-kw" type="number" min="0" value={ratedKw} onChange={(e) => setRatedKw(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mch-hr">Hours/day</Label>
                <Input id="mch-hr" type="number" min="1" max="24" value={hours} onChange={(e) => setHours(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mch-out">Output/hr</Label>
                <Input id="mch-out" type="number" min="0" value={outputPerHr} onChange={(e) => setOutputPerHr(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="grid gap-1">
                <Label htmlFor="mch-fuel">Fuel type</Label>
                <Select value={fuelType} onValueChange={(v) => setFuelType(v as IndustrialFuelId)}>
                  <SelectTrigger id="mch-fuel"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Electric only</SelectItem>
                    {Object.values(INDUSTRIAL_FUEL_FACTORS).map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mch-fr">Fuel/hr</Label>
                <Input id="mch-fr" type="number" min="0" value={fuelRate} onChange={(e) => setFuelRate(e.target.value)} disabled={fuelType === "none"} />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mch-ou">Output unit</Label>
                <Input id="mch-ou" value={outputUnit} onChange={(e) => setOutputUnit(e.target.value)} />
              </div>
            </div>
            <Button type="submit" className="mt-1">Add machine to tracker</Button>
          </form>
        </section>
      </div>

      {/* Individual Machine Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {state.machines.map((m, idx) => {
          const t = metrics.machineTelemetry[idx]!;
          const catLabel = MACHINE_CATEGORIES.find((c) => c.id === m.category)?.label ?? m.category;
          return (
            <article key={m.id} className="rounded-lg border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">{m.id} · {m.productionUnitId} · {catLabel}</p>
                  <h3 className="mt-1 flex items-center gap-2 text-lg font-semibold">
                    <Cpu className="size-4 text-primary" /> {m.name}
                  </h3>
                </div>
                <Button type="button" size="sm" variant={m.running ? "default" : "outline"} onClick={() => onToggleMachine(m.id)}>
                  <Power className="size-3.5" /> {m.running ? "RUNNING" : "STOPPED"}
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <InfoCell label="Operating / Idle" value={`${m.operatingHoursPerDay} h / ${m.idleHoursPerDay} h`} />
                <InfoCell label="Production load" value={`${m.loadPct}%`} />
                <InfoCell label="Electricity (daily)" value={t.dailyKwh !== null ? `${t.dailyKwh.toFixed(1)} kWh` : "UNAVAILABLE"} />
                <InfoCell label="Fuel consumption" value={m.fuelType === "none" ? "Electric only" : `${t.dailyFuel.toFixed(1)} ${INDUSTRIAL_FUEL_FACTORS[m.fuelType].unit}/d`} />
                <InfoCell label="Direct emissions" value={`${t.directCo2eDaily.toFixed(1)} kgCO₂e/d`} />
                <InfoCell label="Electricity CO₂" value={t.electricityCo2Daily !== null ? `${t.electricityCo2Daily.toFixed(1)} kgCO₂/d` : "UNAVAILABLE"} />
                <InfoCell
                  label="Emission intensity"
                  value={t.intensityPerUnit !== null ? `${t.intensityPerUnit.toFixed(3)} kg/${m.outputUnit}` : "N/A (stopped)"}
                />
                <InfoCell label="Exhaust sensor" value={m.chimneyId ? `${m.chimneyId} (CEMS)` : "No stack exhaust"} />
                <InfoCell label="Total daily est." value={`${t.totalCo2eDaily.toFixed(1)} kgCO₂e`} />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Load control:</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => onUpdateLoad(m.id, Math.max(20, m.loadPct - 15))}>-15%</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => onUpdateLoad(m.id, Math.min(115, m.loadPct + 15))}>+15%</Button>
                </div>
              </div>

              {t.alerts.length > 0 && (
                <div className="mt-3 space-y-1">
                  {t.alerts.map((al, i) => (
                    <p key={i} className="flex items-center gap-1.5 text-xs text-destructive">
                      <AlertTriangle className="size-3.5 shrink-0" /> {al}
                    </p>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  const unavail = value === "UNAVAILABLE";
  return (
    <div className="rounded border border-border bg-background px-2.5 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={unavail ? "mt-0.5 font-semibold text-destructive" : "mt-0.5 font-semibold tabular-nums"}>{value}</p>
    </div>
  );
}
