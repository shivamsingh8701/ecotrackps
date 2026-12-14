import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Car,
  Check,
  ChevronRight,
  CircleHelp,
  Cpu,
  Factory,
  Gauge,
  Info,
  Leaf,
  Lightbulb,
  Menu,
  MoreVertical,
  Plus,
  Recycle,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { GamificationPanel } from "@/components/eco/gamification-panel";
import { IoTDashboardPanel } from "@/components/eco/iot-dashboard-panel";
import { FACTOR_VARIATION, FactorDetails, SCIENTIFIC_DISCLAIMER, VerificationTable } from "@/components/eco/methodology";
import {
  applianceEstimate,
  calculateFootprint,
  calculationLines,
  CATEGORY_GAS,
  CATEGORY_LABELS,
  CATEGORY_SOURCE,
  coachAdvice,
  ELECTRICITY_FACTOR_ID,
  FOOD_FACTORS,
  gasUnit,
  getFactor,
  hasActivity,
  lifestyleSchema,
  quantifiedTripKm,
  simulateScenario,
  TRANSPORT_MODES,
  vehiclesForMode,
  WASTE_NOT_QUANTIFIED,
  WASTE_PATHWAYS,
  type CarbonResult,
  type Category,
  type LifestyleInputs,
  type Scenario,
  type TransportMode,
  type WastePathway,
} from "@/lib/carbon-calculator";
import { recordCalculation, recordEnergyAnalysis, recordSimulation, updateProgress, useProgress } from "@/lib/gamification";
import { buildCalculatorInputsFromSimulated, useSensorRecords } from "@/lib/sensor-integration";
import { cn } from "@/lib/utils";

type HistoryEntry = CarbonResult & { id: string; date: string };
type TripDraft = { mode: TransportMode; vehicleId: string | null; km: string };
type FoodDraft = { itemId: string; grams: string };
type Errors = { [key: string]: string | undefined; form?: string; electricity?: string; waste?: string };

const emptyTrip = (): TripDraft => ({ mode: "motorcycle", vehicleId: "tw-moto-125", km: "" });

const STORAGE_KEY = "ecotrack-history-v2";
const numberFormat = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactNumberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const formatKg = (value: number) => `${numberFormat.format(value)} kg`;
const formatCategory = (value: number, key: Category) => `${numberFormat.format(value)} ${gasUnit(CATEGORY_GAS[key])}`;

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

export default function HomePage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [trips, setTrips] = useState<TripDraft[]>([emptyTrip()]);
  const [electricity, setElectricity] = useState("");
  const [foods, setFoods] = useState<FoodDraft[]>([
    { itemId: "food-rice", grams: "" },
    { itemId: "food-wheat", grams: "" },
  ]);
  const [waste, setWaste] = useState("");
  const [wastePathway, setWastePathway] = useState<WastePathway>("other");
  const [errors, setErrors] = useState<Errors>({});
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [iotAppliedNotice, setIotAppliedNotice] = useState<string | null>(null);
  const [result, setResult] = useState<CarbonResult | null>(null);
  const [calculatedInputs, setCalculatedInputs] = useState<LifestyleInputs | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [scenario, setScenario] = useState<Scenario>({ travelKmLess: 0, kwhLess: 0 });
  const [showElectricityHelp, setShowElectricityHelp] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const calculatorRef = useRef<HTMLElement>(null);
  const sensorRecords = useSensorRecords();
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setHistory(parsed as HistoryEntry[]);
        return;
      }
      setHistoryWarning("Saved history could not be read, so EcoTrack started with a clean history.");
    } catch {
      setHistoryWarning("Saved history could not be read, so EcoTrack started with a clean history.");
      setHistory([]);
    }
  }, []);

  const clearError = (key: string) =>
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      delete next.form;
      return next;
    });

  const resetInputs = () => {
    setTrips([emptyTrip()]);
    setElectricity("");
    setFoods([
      { itemId: "food-rice", grams: "" },
      { itemId: "food-wheat", grams: "" },
    ]);
    setWaste("");
    setWastePathway("other");
    setErrors({});
    setIotAppliedNotice(null);
  };

  const applySimulatedToCalculator = () => {
    const patch = buildCalculatorInputsFromSimulated(sensorRecords);
    if (patch.trips.length > 0) setTrips(patch.trips);
    if (patch.electricity !== "") setElectricity(patch.electricity);
    if (patch.foods.length > 0) setFoods(patch.foods);
    if (patch.waste !== "") {
      setWaste(patch.waste);
      setWastePathway(patch.wastePathway);
    }
    setErrors({});
    setIotAppliedNotice(
      "Simulated readings from Virtual IoT Lab were loaded into the calculator below. Review values and click 'Calculate my footprint' to compute.",
    );
    window.setTimeout(() => calculatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const bad = (v: number) => !Number.isFinite(v) || v < 0;
    const inputs: LifestyleInputs = {
      trips: trips.map((t, i) => {
        const km = parseNumberInput(t.km);
        if (bad(km)) next[`trip-${i}`] = "Please enter a value of 0 or more.";
        return { mode: t.mode, vehicleId: t.vehicleId, km };
      }),
      electricity: parseNumberInput(electricity),
      foods: foods.map((f, i) => {
        const grams = parseNumberInput(f.grams);
        if (bad(grams)) next[`food-${i}`] = "Please enter a value of 0 or more.";
        return { itemId: f.itemId, grams };
      }),
      waste: parseNumberInput(waste),
      wastePathway,
    };
    if (bad(inputs.electricity)) next.electricity = "Please enter a value of 0 or more.";
    if (bad(inputs.waste)) next.waste = "Please enter a value of 0 or more.";
    if (Object.keys(next).length || !lifestyleSchema.safeParse(inputs).success) {
      setErrors(next);
      return;
    }
    if (!hasActivity(inputs)) {
      setErrors({ form: "Add at least one lifestyle activity to calculate your footprint." });
      return;
    }

    const nextResult = calculateFootprint(inputs);
    const entry: HistoryEntry = { ...nextResult, id: crypto.randomUUID(), date: new Date().toISOString() };
    const nextHistory = [entry, ...history].slice(0, 20);

    setResult(nextResult);
    setCalculatedInputs(inputs);
    setScenario({ travelKmLess: 0, kwhLess: 0 });
    updateProgress((s) => recordCalculation(s, inputs, nextResult));
    setHistory(nextHistory);
    setErrors({});

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHistory));
      setHistoryWarning(null);
    } catch {
      setHistoryWarning("This result is shown, but history could not be saved on this device.");
    }

    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const clearHistory = () => {
    setHistory([]);
    setHistoryWarning(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      setHistoryWarning("History was cleared from the screen, but browser storage could not be updated.");
    }
  };

  const breakdown = useMemo<BreakdownItem[]>(
    () =>
      result
        ? (Object.keys(CATEGORY_LABELS) as Category[]).map((key, index) => {
            const raw = result[key];
            const quantified = typeof raw === "number";
            return {
              name: CATEGORY_LABELS[key],
              value: quantified ? Number(raw.toFixed(3)) : 0,
              displayValue: quantified ? formatCategory(raw, key) : "Not quantified",
              key,
              color: CHART_COLORS[index] ?? "var(--primary)",
              quantified,
              source: CATEGORY_SOURCE[key],
            };
          })
        : [],
    [result],
  );

  const biggest = breakdown
    .filter((b) => b.quantified && b.value > 0)
    .reduce<BreakdownItem | null>((max, item) => (!max || item.value > max.value ? item : max), null);
  const simulation = calculatedInputs ? simulateScenario(calculatedInputs, scenario) : null;
  const commitSimulation = (s: Scenario) => {
    if (!calculatedInputs) return;
    const sim = simulateScenario(calculatedInputs, s);
    updateProgress((p) => recordSimulation(p, "whatif-car", `${s.travelKmLess}-${s.kwhLess}`, sim.current, sim.after));
  };

  return (
    <main id="top" className="min-h-screen overflow-hidden bg-background text-foreground">
      <Header mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.02fr_.98fr] lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary shadow-sm">
            <Leaf className="size-3.5" /> Digital Green Challenge 2026
          </div>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl lg:text-7xl">
            EcoTrack carbon footprint calculator.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Track daily habits, inspect the calculation, and turn your largest contributor into practical action.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" className="h-12 px-6" asChild>
              <a href="#calculator">
                Calculate my footprint <ArrowRight />
              </a>
            </Button>
            <Button variant="ghost" size="lg" className="h-12" asChild>
              <Link to="/methodology">
                View methodology <ChevronRight />
              </Link>
            </Button>
          </div>
          <div className="mt-8 grid max-w-xl gap-3 sm:grid-cols-3">
            <TrustMarker icon={<Gauge />} label="Fast estimate" />
            <TrustMarker icon={<ShieldCheck />} label="No sign-up" />
            <TrustMarker icon={<BookOpen />} label="Open method" />
          </div>
          <p className="mt-7 text-sm font-medium text-muted-foreground">Track. Reflect. Reduce.</p>
        </div>
        <HeroPreview />
      </section>

      <section ref={calculatorRef} id="calculator" className="scroll-mt-20 border-y border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <SectionHeading
              eyebrow="Daily calculator"
              title="Enter a typical day"
              description="Use simple daily values. Empty fields count as zero, and the estimate updates after you calculate."
            />
            <div className="flex flex-col gap-2 sm:flex-row lg:justify-self-end">
              <Button type="button" variant="outline" asChild>
                <Link to="/iot-lab">
                  <Cpu /> Virtual IoT Lab
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={resetInputs}>
                <RotateCcw /> Clear inputs
              </Button>
            </div>
          </div>

          {iotAppliedNotice && (
            <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-surface-soft px-4 py-3 text-sm text-foreground">
              <span className="flex items-center gap-2">
                <Cpu className="size-4 text-primary" /> {iotAppliedNotice}
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setIotAppliedNotice(null)}>
                Dismiss
              </Button>
            </div>
          )}

          <form onSubmit={handleCalculate} noValidate className="mt-9 grid gap-5 lg:grid-cols-2">
            <InputCard icon={<Car />} title="Transportation" description="Add each vehicle you use on a typical day.">
              <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Transport input method">
                <Button type="button" variant="secondary" className="h-11" aria-pressed="true">
                  Enter Manually
                </Button>
                <Button type="button" variant="outline" className="h-11" asChild>
                  <Link to="/track">Track with GPS</Link>
                </Button>
              </div>
              <div className="grid gap-4">
                {trips.map((trip, i) => (
                  <TripRow
                    key={i}
                    index={i}
                    trip={trip}
                    error={errors[`trip-${i}`]}
                    onChange={(next) => {
                      setTrips((t) => t.map((x, idx) => (idx === i ? next : x)));
                      clearError(`trip-${i}`);
                    }}
                    onRemove={trips.length > 1 ? () => setTrips((t) => t.filter((_, idx) => idx !== i)) : undefined}
                  />
                ))}
                <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setTrips((t) => [...t, emptyTrip()])}>
                  <Plus /> Add vehicle
                </Button>
              </div>
            </InputCard>

            <InputCard icon={<Zap />} title="Electricity" description="Your approximate daily electricity consumption (India grid).">
              <NumberField
                id="electricity"
                label="Daily electricity consumption"
                unit="kWh/day"
                value={electricity}
                error={errors.electricity}
                placeholder="0"
                onChange={(value) => {
                  setElectricity(value);
                  clearError("electricity");
                }}
              />
              <Button
                type="button"
                variant="ghost"
                className="mt-3 h-10 px-0 text-primary hover:bg-transparent"
                onClick={() => setShowElectricityHelp((v) => !v)}
                aria-expanded={showElectricityHelp}
              >
                <CircleHelp /> I don’t know my daily use
              </Button>
              {showElectricityHelp && (
                <p className="rounded-md border border-border bg-surface-soft p-3 text-sm leading-6 text-muted-foreground">
                  Check a recent electricity bill and divide total kWh by billing days. If shared, divide again by household members. You can also use the appliance check in the dashboard.
                </p>
              )}
              <FactorNote factorId={ELECTRICITY_FACTOR_ID} />
            </InputCard>

            <InputCard icon={<Leaf />} title="Food" description="Add what you eat on a typical day, in grams.">
              <div className="grid gap-3">
                {foods.map((food, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-start gap-2">
                    <Select value={food.itemId} onValueChange={(v) => setFoods((f) => f.map((x, idx) => (idx === i ? { ...x, itemId: v } : x)))}>
                      <SelectTrigger className="h-11" aria-label={`Food item ${i + 1}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FOOD_FACTORS.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div>
                      <div className="relative">
                        <Input
                          aria-label={`Food item ${i + 1} quantity in grams`}
                          type="number"
                          min="0"
                          inputMode="decimal"
                          placeholder="0"
                          value={food.grams}
                          aria-invalid={Boolean(errors[`food-${i}`])}
                          onChange={(e) => {
                            const v = e.target.value;
                            setFoods((f) => f.map((x, idx) => (idx === i ? { ...x, grams: v } : x)));
                            clearError(`food-${i}`);
                          }}
                          className="h-11 pr-8"
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">g</span>
                      </div>
                      {errors[`food-${i}`] && (
                        <p role="alert" className="mt-1 text-xs text-destructive">
                          {errors[`food-${i}`]}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11"
                      aria-label={`Remove food item ${i + 1}`}
                      onClick={() => setFoods((f) => f.filter((_, idx) => idx !== i))}
                    >
                      <X />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setFoods((f) => [...f, { itemId: "food-rice", grams: "" }])}>
                  <Plus /> Add food item
                </Button>
              </div>
              <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" /> Source-specific lifecycle estimates from Pathak et al. (2010), Table 5. Enter grams for all items, including milk and eggs, to avoid assumed conversions.
              </p>
            </InputCard>

            <InputCard icon={<Recycle />} title="Daily waste" description="Waste mass and how it is treated.">
              <NumberField
                id="waste"
                label="Waste generated"
                unit="kg/day"
                value={waste}
                error={errors.waste}
                placeholder="0"
                onChange={(v) => {
                  setWaste(v);
                  clearError("waste");
                }}
              />
              <label htmlFor="wastePathway" className="mb-2 mt-4 block text-sm font-medium">
                Treatment pathway
              </label>
              <Select value={wastePathway} onValueChange={(v: WastePathway) => setWastePathway(v)}>
                <SelectTrigger id="wastePathway" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WASTE_PATHWAYS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" /> {WASTE_NOT_QUANTIFIED}
              </p>
            </InputCard>

            <div className="lg:col-span-2">
              {errors.form && (
                <p role="alert" className="mb-4 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {errors.form}
                </p>
              )}
              {historyWarning && (
                <p role="status" className="mb-4 rounded-md border border-border bg-surface-soft px-4 py-3 text-sm text-muted-foreground">
                  {historyWarning}
                </p>
              )}
              <div className="flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
                <p className="max-w-xl text-xs leading-5 text-muted-foreground">
                  Estimated using selected emission factors. Actual emissions vary by location, vehicle, electricity source, food choices and methodology.
                </p>
                <Button type="submit" size="lg" className="h-12 w-full px-7 sm:w-auto">
                  Calculate my footprint <ArrowRight />
                </Button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {result && calculatedInputs && (
        <ResultsDashboard
          sectionRef={resultRef}
          result={result}
          breakdown={breakdown}
          biggest={biggest}
          history={history}
          clearHistory={clearHistory}
          historyWarning={historyWarning}
          scenario={scenario}
          setScenario={setScenario}
          simulation={simulation}
          calculatedInputs={calculatedInputs}
          commitSimulation={commitSimulation}
          onApplySimulated={applySimulatedToCalculator}
        />
      )}

      {!result && (
        <EmptyDashboard
          history={history}
          clearHistory={clearHistory}
          historyWarning={historyWarning}
          onApplySimulated={applySimulatedToCalculator}
        />
      )}
      <ProgressSection />
      <HowItWorks />
      <Footer />
    </main>
  );
}

function Header({ mobileOpen, setMobileOpen }: { mobileOpen: boolean; setMobileOpen: (value: boolean) => void }) {
  const links = [
    { label: "Calculator", href: "#calculator" },
    { label: "Dashboard", href: "#dashboard" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-5 sm:px-8 lg:flex lg:px-10">
        <a href="#top" className="flex min-w-0 items-center gap-2 text-lg font-semibold" aria-label="EcoTrack home">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="size-4" />
          </span>
          <span>EcoTrack</span>
        </a>
        <nav className="ml-auto hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {links.map((link) => (
            <a key={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground" href={link.href}>
              {link.label}
            </a>
          ))}
          <Link to="/iot-lab" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <Cpu className="size-3.5 text-primary" /> Virtual IoT Lab
          </Link>
          <Link to="/industrial" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <Factory className="size-3.5 text-primary" /> Industrial
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label="More options">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link to="/methodology">Methodology &amp; Data Framework</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/reports">Reports (PDF / CSV)</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/calibration">Sensor Registry &amp; Calibration</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/challenges">Challenges</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/track">GPS Travel Tracker</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button asChild>
            <a href="#calculator">Start calculation</a>
          </Button>
        </nav>
        <Button
          variant="ghost"
          size="icon"
          className="min-h-11 min-w-11 lg:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X /> : <Menu />}
        </Button>
      </div>
      {mobileOpen && (
        <nav className="border-t border-border bg-background px-5 py-4 lg:hidden" aria-label="Mobile navigation">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted"
                href={link.href}
              >
                {link.label}
              </a>
            ))}
            <Link to="/iot-lab" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Virtual IoT Lab
            </Link>
            <Link to="/industrial" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Industrial Intelligence
            </Link>
            <Link to="/methodology" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Methodology &amp; Data Framework
            </Link>
            <Link to="/reports" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Reports (PDF / CSV)
            </Link>
            <Link to="/calibration" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Sensor Registry &amp; Calibration
            </Link>
            <Link to="/challenges" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Challenges
            </Link>
            <Button className="mt-3 h-11" asChild>
              <a href="#calculator" onClick={() => setMobileOpen(false)}>
                Start calculation
              </a>
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}

function HeroPreview() {
  const steps = [
    { icon: <Car />, label: "Activity data" },
    { icon: <BookOpen />, label: "Emission factors" },
    { icon: <BarChart3 />, label: "Clear result" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-lg" aria-label="EcoTrack calculation workflow preview">
      <div className="rounded-lg border border-border bg-card p-5 shadow-soft sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Transparent calculator</p>
            <p className="mt-2 max-w-sm text-2xl font-semibold leading-tight">Daily choices become inspectable CO₂e estimates.</p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-secondary text-primary">
            <Gauge />
          </span>
        </div>

        <div className="mt-6 grid gap-3">
          <WorkflowRow label="Travel, electricity, food, waste" value="Your inputs" />
          <WorkflowRow label="Activity × emission factor" value="Formula" />
          <WorkflowRow label="Daily, weekly, monthly estimate" value="Result" />
        </div>

        <div className="mt-7 grid grid-cols-3 gap-2 border-t border-border pt-5">
          {steps.map((step, index) => (
            <div key={step.label} className="min-w-0 rounded-md bg-surface-soft p-3 text-center">
              <span className="mx-auto grid size-8 place-items-center rounded-full bg-card text-primary [&_svg]:size-4">{step.icon}</span>
              <p className="mt-2 text-xs font-medium leading-4 text-foreground">{step.label}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Step {index + 1}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TrustMarker({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium shadow-sm">
      <span className="text-primary [&_svg]:size-4">{icon}</span>
      {label}
    </div>
  );
}

function WorkflowRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-background px-4 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="shrink-0 text-sm font-semibold text-primary">{value}</span>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold uppercase text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 leading-7 text-muted-foreground">{description}</p>
    </div>
  );
}

function InputCard({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-background p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-primary [&_svg]:size-5">{icon}</span>
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function NumberField({
  id,
  label,
  unit,
  icon,
  value,
  error,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  icon?: ReactNode;
  value: string;
  error: string | undefined;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="mb-2 flex min-h-10 items-end gap-2 text-sm font-medium">
        {icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          min="0"
          step="0.1"
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn("h-11 pr-20", error && "border-destructive focus-visible:ring-destructive")}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{unit}</span>
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

type BreakdownItem = { name: string; value: number; displayValue: string; key: Category; color: string; quantified: boolean; source: string };

function ResultsDashboard({
  sectionRef,
  result,
  breakdown,
  biggest,
  history,
  clearHistory,
  historyWarning,
  scenario,
  setScenario,
  simulation,
  calculatedInputs,
  commitSimulation,
  onApplySimulated,
}: {
  sectionRef: RefObject<HTMLElement | null>;
  result: CarbonResult;
  breakdown: BreakdownItem[];
  biggest: BreakdownItem | null;
  history: HistoryEntry[];
  clearHistory: () => void;
  historyWarning: string | null;
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  simulation: ReturnType<typeof simulateScenario> | null;
  calculatedInputs: LifestyleInputs;
  commitSimulation: (s: Scenario) => void;
  onApplySimulated: () => void;
}) {
  const [research, setResearch] = useState(false);
  const lines = useMemo(() => calculationLines(calculatedInputs), [calculatedInputs]);

  return (
    <section ref={sectionRef} id="dashboard" className="scroll-mt-20 py-16 sm:py-20" aria-live="polite">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Your dashboard"
            title="Estimated daily footprint"
            description="Estimated carbon footprint from your activity data and source-traceable emission factors."
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Switch checked={research} onCheckedChange={setResearch} aria-label="Research mode" /> Research mode
            </label>
            <Button variant="outline" className="w-full sm:w-fit" asChild>
              <a href="#calculator">
                <RotateCcw /> Update inputs
              </a>
            </Button>
          </div>
        </div>

        {historyWarning && (
          <p role="status" className="mt-6 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
            {historyWarning}
          </p>
        )}

        <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {breakdown.map((item) => (
            <div key={item.key} className="rounded-lg border border-border bg-card p-5 shadow-sm">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} /> {item.name}
              </p>
              <p className="mt-3 text-2xl font-semibold">{item.displayValue}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.source}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <div className="rounded-lg bg-primary p-6 text-primary-foreground shadow-soft sm:p-8 lg:col-span-2">
            <p className="text-sm font-medium text-primary-foreground/75">Combined indicative estimate (CO₂ + CO₂e)</p>
            <p className="mt-3 text-5xl font-semibold leading-none sm:text-6xl">
              {numberFormat.format(result.total)} <span className="text-lg font-medium">kg/day</span>
            </p>
            <div className="mt-6 grid gap-4 border-t border-primary-foreground/20 pt-6 sm:grid-cols-2">
              <Metric label="Weekly projection (× 7)" value={formatKg(result.total * 7)} inverse />
              <Metric label="Monthly projection (× 30)" value={formatKg(result.total * 30)} inverse />
            </div>
            <p className="mt-6 text-xs leading-5 text-primary-foreground/75">
              Category totals are reported separately because their source boundaries and gas metrics differ. This sum is indicative only
              {result.waste === null ? "; waste is not included" : ""}.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
            <p className="text-sm text-muted-foreground">Largest quantified category</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-md bg-secondary text-primary">
                <BarChart3 />
              </span>
              <p className="text-2xl font-semibold">{biggest?.name ?? "—"}</p>
            </div>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">
              {biggest ? `${biggest.displayValue} of your estimate comes from ${biggest.name.toLowerCase()}.` : "No quantified category yet."}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_.55fr]">
          <CarbonChart breakdown={breakdown.filter((b) => b.quantified)} />
          <CoachPanel advice={coachAdvice(calculatedInputs, result, biggest?.key ?? null)} biggest={biggest} />
        </div>

        {research && (
          <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm" aria-label="Calculation verification">
            <p className="text-xs font-semibold uppercase text-primary">Research mode</p>
            <h3 className="mt-2 text-xl font-semibold">Calculation verification</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Each row shows the input, activity data, factor, formula, result and source. Factor details, boundaries and pages are in the Methodology factor registry.
            </p>
            <div className="mt-4">
              <VerificationTable lines={lines} />
            </div>
          </section>
        )}

        <WhatIfPanel inputs={calculatedInputs} scenario={scenario} setScenario={setScenario} simulation={simulation} commitSimulation={commitSimulation} />

        <EnergyCheck />

        <IoTDashboardPanel onApplyToCalculator={onApplySimulated} />

        <HistoryList history={history} clearHistory={clearHistory} />
        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-5 text-muted-foreground">
          {SCIENTIFIC_DISCLAIMER} {FACTOR_VARIATION}
        </p>
      </div>
    </section>
  );
}

function CarbonChart({ breakdown }: { breakdown: BreakdownItem[] }) {
  const isMobile = useIsMobile();
  const chartHeight = isMobile ? 300 : 260;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <div>
        <h3 className="text-lg font-semibold">Category breakdown</h3>
        <p className="mt-1 text-sm text-muted-foreground">Estimated kg per day. Transport and electricity are kgCO₂; food is kgCO₂e.</p>
      </div>
      <div className="mt-6 w-full" style={{ height: chartHeight }} role="img" aria-label={`Bar chart: ${breakdown.map((b) => `${b.name} ${b.displayValue}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={breakdown} layout="vertical" margin={{ top: 8, right: isMobile ? 12 : 42, bottom: 8, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
            <XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => compactNumberFormat.format(Number(v))} />
            <YAxis dataKey="name" type="category" width={isMobile ? 98 : 118} tick={{ fill: "var(--foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(_v, _n, item) => [(item.payload as BreakdownItem).displayValue, "Estimate"]}
              cursor={{ fill: "var(--muted)" }}
              contentStyle={{ border: "1px solid var(--border)", borderRadius: 8, boxShadow: "var(--shadow-soft)" }}
            />
            <Bar dataKey="value" radius={[0, 5, 5, 0]} animationDuration={450}>
              {breakdown.map((entry) => (
                <Cell key={entry.key} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function CoachPanel({ advice, biggest }: { advice: string[]; biggest: BreakdownItem | null }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
      <span className="grid size-10 place-items-center rounded-md bg-accent text-accent-foreground">
        <Lightbulb />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase text-primary">Sustainability coach</p>
      <h3 className="mt-2 text-xl font-semibold">Start with {biggest?.name ?? "your largest category"}.</h3>
      <ul className="mt-5 space-y-4">
        {advice.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground">
            <Check className="mt-1 size-4 shrink-0 text-primary" /> {item}
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        Rules-based suggestions generated only from your calculated categories and inputs.
      </p>
    </section>
  );
}

function WhatIfPanel({
  inputs,
  scenario,
  setScenario,
  simulation,
  commitSimulation,
}: {
  inputs: LifestyleInputs;
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  simulation: ReturnType<typeof simulateScenario> | null;
  commitSimulation: (s: Scenario) => void;
}) {
  const maxKm = Math.ceil(quantifiedTripKm(inputs));
  const maxKwh = Math.ceil(inputs.electricity);
  const reduction = simulation?.reduction ?? 0;
  return (
    <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">What-if simulator</p>
          <h3 className="mt-3 text-2xl font-semibold leading-tight">Change one habit and compare.</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Uses the same factor registry and engine as your result. Km are removed from your highest-factor vehicle first.
          </p>
          <div className="mt-7 space-y-7">
            <div>
              <div className="mb-4 flex justify-between gap-4 text-sm font-medium">
                <span>Travel less</span>
                <span>{scenario.travelKmLess} km/day</span>
              </div>
              <Slider
                min={0}
                max={Math.max(maxKm, 1)}
                step={1}
                value={[scenario.travelKmLess]}
                disabled={maxKm === 0}
                onValueChange={(v) => setScenario({ ...scenario, travelKmLess: v[0] ?? 0 })}
                onValueCommit={(v) => commitSimulation({ ...scenario, travelKmLess: v[0] ?? 0 })}
                aria-label="Kilometres of travel less per day"
              />
              {maxKm === 0 && <p className="mt-3 text-xs text-muted-foreground">No quantified travel was entered.</p>}
            </div>
            <div>
              <div className="mb-4 flex justify-between gap-4 text-sm font-medium">
                <span>Use less electricity</span>
                <span>{scenario.kwhLess} kWh/day</span>
              </div>
              <Slider
                min={0}
                max={Math.max(maxKwh, 1)}
                step={0.5}
                value={[scenario.kwhLess]}
                disabled={maxKwh === 0}
                onValueChange={(v) => setScenario({ ...scenario, kwhLess: v[0] ?? 0 })}
                onValueCommit={(v) => commitSimulation({ ...scenario, kwhLess: v[0] ?? 0 })}
                aria-label="kWh less electricity per day"
              />
              {maxKwh === 0 && <p className="mt-3 text-xs text-muted-foreground">No electricity use was entered.</p>}
            </div>
          </div>
        </div>
        <div>
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricBox label="Baseline estimate" value={formatKg(simulation?.current ?? 0)} />
            <MetricBox label="Scenario estimate" value={formatKg(simulation?.after ?? 0)} />
            <MetricBox label="Estimated potential change" value={`−${formatKg(reduction)}/day`} highlight />
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            {reduction > 0
              ? `This scenario corresponds to an estimated potential reduction of ${numberFormat.format(reduction)} kg CO₂ per day under the selected assumptions.`
              : "Move a slider to calculate a scenario."}
          </p>
        </div>
      </div>
    </section>
  );
}

function ProgressSection() {
  const progress = useProgress();
  if (!progress) return null;
  return (
    <section id="progress" className="scroll-mt-20 border-t border-border py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Eco XP"
          title="Your EcoTrack progress"
          description="Earn Eco XP for calculating, exploring scenarios and completing challenges. Scenarios are simulated estimates, not real reductions."
        />
        <div className="mt-9">
          <GamificationPanel progress={progress} />
        </div>
      </div>
    </section>
  );
}

type ApplianceRow = { name: string; watts: string; hours: string; days: string };

function EnergyCheck() {
  const blank = (): ApplianceRow => ({ name: "", watts: "", hours: "", days: "30" });
  const [rows, setRows] = useState<ApplianceRow[]>([blank(), blank(), blank()]);
  const [results, setResults] = useState<Array<{ name: string; days: number; est: ReturnType<typeof applianceEstimate> }> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const update = (i: number, key: keyof ApplianceRow, value: string) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));

  const analyse = () => {
    if (rows.some((r) => parseNumberInput(r.watts) < 0 || parseNumberInput(r.hours) < 0 || parseNumberInput(r.hours) > 24 || parseNumberInput(r.days) < 0)) {
      setError("Use watts and days of 0 or more, and hours between 0 and 24.");
      return;
    }
    const items = rows
      .map((r, i) => ({
        name: r.name.trim() || `Appliance ${i + 1}`,
        days: parseNumberInput(r.days),
        est: applianceEstimate(parseNumberInput(r.watts), parseNumberInput(r.hours), parseNumberInput(r.days)),
      }))
      .filter((x) => Number.isFinite(x.est.dailyKwh) && x.est.dailyKwh > 0);
    if (!items.length) {
      setError("Enter the power (watts) and daily hours for at least one appliance.");
      return;
    }
    setError(null);
    setResults(items);
    const top = items.reduce((a, b) => (b.est.dailyKwh > a.est.dailyKwh ? b : a));
    updateProgress((s) => recordEnergyAnalysis(s, items.reduce((t, x) => t + x.est.dailyKwh, 0), top.name));
  };

  const f = getFactor(ELECTRICITY_FACTOR_ID);
  return (
    <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8" aria-label="Appliance energy check">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
        <Zap className="size-3.5" /> Appliance energy check
      </p>
      <h3 className="mt-3 text-2xl font-semibold leading-tight">Estimate each appliance's electricity and CO₂.</h3>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Energy (kWh) = Power (W) × Hours ÷ 1000. Appliance CO₂ = kWh × {f.factor} {f.unit} (CEA FY2025–26).
      </p>
      <div className="mt-6 grid gap-3">
        <div className="hidden grid-cols-[1fr_7rem_7rem_7rem] gap-2 text-xs text-muted-foreground sm:grid">
          <span>Appliance</span>
          <span>Power (W)</span>
          <span>Hours/day</span>
          <span>Days</span>
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_7rem_7rem_7rem]">
            <Input className="col-span-2 sm:col-span-1" aria-label={`Appliance ${i + 1} name`} placeholder={`Appliance ${i + 1}`} value={r.name} onChange={(e) => update(i, "name", e.target.value)} />
            <Input aria-label={`Appliance ${i + 1} watts`} placeholder="Watts" inputMode="decimal" type="number" min={0} value={r.watts} onChange={(e) => update(i, "watts", e.target.value)} />
            <Input aria-label={`Appliance ${i + 1} hours per day`} placeholder="Hours" inputMode="decimal" type="number" min={0} max={24} value={r.hours} onChange={(e) => update(i, "hours", e.target.value)} />
            <Input aria-label={`Appliance ${i + 1} number of days`} placeholder="Days" inputMode="numeric" type="number" min={0} value={r.days} onChange={(e) => update(i, "days", e.target.value)} />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button onClick={analyse} className="mt-5 w-full sm:w-fit">
        <Zap /> Estimate appliance use
      </Button>
      {results && (
        <div role="status" className="mt-5 overflow-x-auto rounded-md border border-border animate-in fade-in duration-500">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr>
                {["Appliance", "Daily kWh", "Daily kgCO₂", "Monthly kWh (30 d)", "Monthly kgCO₂", "Selected days"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((x) => (
                <tr key={x.name} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{x.name}</td>
                  <td className="px-3 py-2">{numberFormat.format(x.est.dailyKwh)}</td>
                  <td className="px-3 py-2">{numberFormat.format(x.est.dailyCo2)}</td>
                  <td className="px-3 py-2">{numberFormat.format(x.est.monthlyKwh)}</td>
                  <td className="px-3 py-2">{numberFormat.format(x.est.monthlyCo2)}</td>
                  <td className="px-3 py-2">
                    {x.days} d: {numberFormat.format(x.est.periodKwh)} kWh · {numberFormat.format(x.est.periodCo2)} kgCO₂
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-muted-foreground">Estimates based on rated power; actual use varies.</p>
        </div>
      )}
    </section>
  );
}

function EmptyDashboard({
  history,
  clearHistory,
  historyWarning,
  onApplySimulated,
}: {
  history: HistoryEntry[];
  clearHistory: () => void;
  historyWarning: string | null;
  onApplySimulated: () => void;
}) {
  return (
    <section id="dashboard" className="scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Your dashboard"
          title="A clearer view starts here"
          description="Complete the calculator to see your estimate, category breakdown, coach priorities and habit simulation."
        />
        {historyWarning && (
          <p role="status" className="mt-6 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
            {historyWarning}
          </p>
        )}
        <div className="mt-9 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center sm:py-14">
          <span className="mx-auto grid size-12 place-items-center rounded-md bg-secondary text-primary">
            <BarChart3 />
          </span>
          <h3 className="mt-5 font-semibold">Your first result will appear here.</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            No sample records or placeholder charts are shown. Only calculations you complete are displayed.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <a href="#calculator">Start calculation</a>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/iot-lab">
                <Cpu /> Explore Virtual IoT Lab
              </Link>
            </Button>
          </div>
        </div>
        <IoTDashboardPanel onApplyToCalculator={onApplySimulated} />
        {history.length > 0 && <HistoryList history={history} clearHistory={clearHistory} />}
      </div>
    </section>
  );
}

function Metric({ label, value, inverse = false }: { label: string; value: string; inverse?: boolean }) {
  return (
    <div>
      <p className={inverse ? "text-xs text-primary-foreground/70" : "text-xs text-muted-foreground"}>{label}</p>
      <p className="mt-1 font-semibold">{value}</p>
    </div>
  );
}

function MetricBox({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-md border p-4", highlight ? "border-primary/30 bg-surface-soft" : "border-border bg-background")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-semibold leading-snug">{value}</p>
    </div>
  );
}

function HistoryList({ history, clearHistory }: { history: HistoryEntry[]; clearHistory: () => void }) {
  const dateLabel = (date: string) => {
    const value = new Date(date);
    const today = new Date();
    return value.toDateString() === today.toDateString()
      ? `Today, ${value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      : value.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <section className="mt-14">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold">Calculation history</h3>
          <p className="mt-1 text-sm text-muted-foreground">Only your completed calculations are stored on this device.</p>
        </div>
        {history.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" aria-label="Clear calculation history">
                <Trash2 /> <span className="hidden sm:inline">Clear history</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear calculation history?</AlertDialogTitle>
                <AlertDialogDescription>This permanently removes all locally saved EcoTrack calculations from this device.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={clearHistory}>Clear history</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {history.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Start tracking your footprint to build your history.
        </p>
      ) : (
        <div className="mt-6 grid gap-3">
          {history.map((entry) => (
            <article key={entry.id} className="rounded-lg border border-border bg-card p-4 shadow-sm sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{dateLabel(entry.date)}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <HistoryPill label="Transport (kgCO₂)" value={entry.transport} />
                  <HistoryPill label="Electricity (kgCO₂)" value={entry.electricity} />
                  <HistoryPill label="Food (kgCO₂e)" value={entry.food} />
                  <HistoryPill label="Waste" value={entry.waste} />
                </div>
              </div>
              <p className="mt-4 shrink-0 text-lg font-semibold sm:mt-0">
                {formatKg(entry.total)} <span className="text-xs font-normal text-muted-foreground">indicative</span>
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function HistoryPill({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <span className="rounded-full bg-surface-soft px-2.5 py-1">
      {label} {typeof value === "number" ? numberFormat.format(value) : "not quantified"}
    </span>
  );
}

function HowItWorks() {
  const steps = [
    { icon: "01", title: "Enter", text: "Add daily travel, electricity, food and waste values." },
    { icon: "02", title: "Calculate", text: "EcoTrack multiplies each activity by its selected emission factor." },
    { icon: "03", title: "Understand", text: "The dashboard shows the category contributing the most." },
    { icon: "04", title: "Reduce", text: "Suggestions and the simulator focus on practical next steps." },
  ];

  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-card py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading eyebrow="Simple by design" title="How it works" description="From everyday activity to an understandable estimate in four clear steps." />
        <div className="mt-9 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <article key={step.icon} className="bg-background p-6">
              <span className="text-sm font-semibold text-primary">{step.icon}</span>
              <h3 className="mt-8 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-foreground py-12 text-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-10">
        <div>
          <div className="flex items-center gap-2 text-lg font-semibold">
            <Leaf className="size-5" /> EcoTrack
          </div>
          <p className="mt-3 text-sm text-background/70">Track. Reflect. Reduce.</p>
          <p className="mt-5 text-xs text-background/60">A student-led sustainability project for the Digital Green Challenge 2026.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-background/70" aria-label="Footer navigation">
          <a className="hover:text-background" href="#calculator">
            Calculator
          </a>
          <a className="hover:text-background" href="#how-it-works">
            How it works
          </a>
          <Link className="hover:text-background" to="/methodology">
            Methodology
          </Link>
          <Link className="hover:text-background" to="/iot-lab">
            Virtual IoT Lab
          </Link>
          <Link className="hover:text-background" to="/industrial">
            Industrial Intelligence
          </Link>
        </nav>
      </div>
    </footer>
  );
}

function parseNumberInput(value: string) {
  if (value.trim() === "") return 0;
  return Number(value);
}

function FactorNote({ factorId }: { factorId: string }) {
  const f = getFactor(factorId);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="link" size="sm" className="mt-2 h-auto px-0 text-xs">
          <Info /> Why this factor? ({f.factor} {f.unit})
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[90vw]">
        <FactorDetails factor={f} />
      </PopoverContent>
    </Popover>
  );
}

function TripRow({
  index,
  trip,
  error,
  onChange,
  onRemove,
}: {
  index: number;
  trip: TripDraft;
  error?: string | undefined;
  onChange: (t: TripDraft) => void;
  onRemove?: (() => void) | undefined;
}) {
  const vehicles = vehiclesForMode(trip.mode);
  const km = parseNumberInput(trip.km);
  const f = trip.vehicleId && trip.mode !== "other" ? getFactor(trip.vehicleId) : null;
  return (
    <div className="rounded-md border border-border p-3">
      <div className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_7rem_auto]">
        <Select value={trip.mode} onValueChange={(m: TransportMode) => onChange({ ...trip, mode: m, vehicleId: vehiclesForMode(m)[0]?.id ?? null })}>
          <SelectTrigger className="h-11" aria-label={`Vehicle ${index + 1} mode`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TRANSPORT_MODES.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {vehicles.length > 0 ? (
          <Select value={trip.vehicleId ?? ""} onValueChange={(v) => onChange({ ...trip, vehicleId: v })}>
            <SelectTrigger className="h-11" aria-label={`Vehicle ${index + 1} category and fuel`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {vehicles.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="flex items-center text-xs text-muted-foreground">No verified factor for this mode — distance is recorded but not quantified.</p>
        )}
        <div className="relative">
          <Input
            aria-label={`Vehicle ${index + 1} distance per day`}
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="0"
            value={trip.km}
            aria-invalid={Boolean(error)}
            onChange={(e) => onChange({ ...trip, km: e.target.value })}
            className="h-11 pr-14"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">km/day</span>
        </div>
        {onRemove && (
          <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={`Remove vehicle ${index + 1}`} onClick={onRemove}>
            <X />
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
      {f && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span>
            {Number.isFinite(km) ? km : 0} {f.activityUnit} × {f.factor} {f.unit} = {numberFormat.format((Number.isFinite(km) ? km : 0) * f.factor)} kgCO₂ (estimate)
          </span>
          <FactorNote factorId={f.id} />
        </div>
      )}
      {trip.mode === "bus" && <p className="mt-1 text-xs text-muted-foreground">City bus only; the source factor does not apply to BRTS or intercity buses.</p>}
    </div>
  );
}
