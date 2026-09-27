import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import {
  ArrowRight,
  BarChart3,
  Bike,
  BookOpen,
  Bus,
  Car,
  Check,
  ChevronRight,
  CircleHelp,
  Gauge,
  Info,
  Leaf,
  Lightbulb,
  Menu,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { GamificationPanel } from "@/components/eco/gamification-panel";
import { recordCalculation, recordEnergyAnalysis, recordSimulation, updateProgress, useProgress } from "@/lib/gamification";
import {
  calculateFootprint,
  CATEGORY_LABELS,
  EMISSION_FACTORS,
  lifestyleSchema,
  RECOMMENDATIONS,
  simulateCarReduction,
  type CarbonResult,
  type FoodType,
  type LifestyleInputs,
  type WasteType,
} from "@/lib/carbon-calculator";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoTrack — Digital Carbon Footprint Calculator" },
      {
        name: "description",
        content:
          "Estimate your daily carbon footprint, understand its sources, and explore practical reductions.",
      },
      { property: "og:title", content: "EcoTrack — Digital Carbon Footprint Calculator" },
      {
        property: "og:description",
        content: "Track daily habits, understand estimated emissions, and explore practical reductions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EcoTrack,
});

type HistoryEntry = CarbonResult & { id: string; date: string };
type FieldName = "car" | "twoWheeler" | "bus" | "electricity" | "waste";
type NumberInputs = Record<FieldName, string>;

const EMPTY_NUMBER_INPUTS: NumberInputs = {
  car: "",
  twoWheeler: "",
  bus: "",
  electricity: "",
  waste: "",
};

const STORAGE_KEY = "ecotrack-history-v1";
const numberFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compactNumberFormat = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});
const formatKg = (value: number) => `${numberFormat.format(value)} kg CO₂e`;

const FIELD_NAMES: FieldName[] = ["car", "twoWheeler", "bus", "electricity", "waste"];
const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function EcoTrack() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [numberInputs, setNumberInputs] = useState<NumberInputs>(EMPTY_NUMBER_INPUTS);
  const [food, setFood] = useState<FoodType>("mixed");
  const [wasteType, setWasteType] = useState<WasteType>("mixed");
  const [errors, setErrors] = useState<Partial<Record<FieldName | "form", string>>>({});
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [result, setResult] = useState<CarbonResult | null>(null);
  const [calculatedInputs, setCalculatedInputs] = useState<LifestyleInputs | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [carReduction, setCarReduction] = useState(20);
  const [showElectricityHelp, setShowElectricityHelp] = useState(false);
  const resultRef = useRef<HTMLElement>(null);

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

  const currentInputs = useMemo<LifestyleInputs>(
    () => ({
      car: parseNumberInput(numberInputs.car),
      twoWheeler: parseNumberInput(numberInputs.twoWheeler),
      bus: parseNumberInput(numberInputs.bus),
      electricity: parseNumberInput(numberInputs.electricity),
      food,
      waste: parseNumberInput(numberInputs.waste),
      wasteType,
    }),
    [food, numberInputs, wasteType],
  );

  const updateNumber = (field: FieldName, raw: string) => {
    setNumberInputs((current) => ({ ...current, [field]: raw }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const resetInputs = () => {
    setNumberInputs(EMPTY_NUMBER_INPUTS);
    setFood("mixed");
    setWasteType("mixed");
    setErrors({});
  };

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault();
    const parsed = lifestyleSchema.safeParse(currentInputs);
    if (!parsed.success) {
      const nextErrors: Partial<Record<FieldName | "form", string>> = {};
      parsed.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (typeof field === "string" && isFieldName(field)) nextErrors[field] = issue.message;
      });
      setErrors(nextErrors);
      return;
    }

    const activityTotal = FIELD_NAMES.reduce((total, field) => total + parsed.data[field], 0);
    if (activityTotal === 0) {
      setErrors({ form: "Enter at least one daily activity value to calculate your footprint." });
      return;
    }

    const nextResult = calculateFootprint(parsed.data);
    const entry: HistoryEntry = {
      ...nextResult,
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
    };
    const nextHistory = [entry, ...history].slice(0, 20);

    setResult(nextResult);
    setCalculatedInputs(parsed.data);
    updateProgress((s) => recordCalculation(s, parsed.data, nextResult));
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

  const breakdown = useMemo(
    () =>
      result
        ? (Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map((key, index) => ({
            name: CATEGORY_LABELS[key],
            value: Number(result[key].toFixed(3)),
            displayValue: formatKg(result[key]),
            key,
            color: CHART_COLORS[index] ?? "var(--primary)",
          }))
        : [],
    [result],
  );

  const biggest = breakdown.reduce<(typeof breakdown)[number] | null>(
    (max, item) => (!max || item.value > max.value ? item : max),
    null,
  );
  const simulation = calculatedInputs ? simulateCarReduction(calculatedInputs, carReduction) : null;
  const commitSimulation = (value: number) => {
    if (!calculatedInputs) return;
    const sim = simulateCarReduction(calculatedInputs, value);
    updateProgress((s) => recordSimulation(s, "whatif-car", String(value), sim.current, sim.after));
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
              <a href="#methodology">
                View methodology <ChevronRight />
              </a>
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

      <section id="calculator" className="scroll-mt-20 border-y border-border bg-card py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <SectionHeading
              eyebrow="Daily calculator"
              title="Enter a typical day"
              description="Use simple daily values. Empty fields count as zero, and the estimate updates after you calculate."
            />
            <Button type="button" variant="outline" className="w-full sm:w-fit lg:justify-self-end" onClick={resetInputs}>
              <RotateCcw /> Clear inputs
            </Button>
          </div>

          <form onSubmit={handleCalculate} noValidate className="mt-9 grid gap-5 lg:grid-cols-2">
            <InputCard icon={<Car />} title="Transportation" description="Enter the distance you usually travel each day.">
              <div className="grid gap-4 sm:grid-cols-3">
                <NumberField
                  id="car"
                  label="Car distance"
                  unit="km/day"
                  icon={<Car />}
                  value={numberInputs.car}
                  error={errors.car}
                  placeholder="0"
                  onChange={(value) => updateNumber("car", value)}
                />
                <NumberField
                  id="twoWheeler"
                  label="Bike / scooter"
                  unit="km/day"
                  icon={<Bike />}
                  value={numberInputs.twoWheeler}
                  error={errors.twoWheeler}
                  placeholder="0"
                  onChange={(value) => updateNumber("twoWheeler", value)}
                />
                <NumberField
                  id="bus"
                  label="Bus / public transport"
                  unit="km/day"
                  icon={<Bus />}
                  value={numberInputs.bus}
                  error={errors.bus}
                  placeholder="0"
                  onChange={(value) => updateNumber("bus", value)}
                />
              </div>
            </InputCard>

            <InputCard icon={<Zap />} title="Electricity" description="Use your approximate daily household electricity consumption.">
              <NumberField
                id="electricity"
                label="Daily electricity consumption"
                unit="kWh/day"
                value={numberInputs.electricity}
                error={errors.electricity}
                placeholder="0"
                onChange={(value) => updateNumber("electricity", value)}
              />
              <Button
                type="button"
                variant="ghost"
                className="mt-3 h-10 px-0 text-primary hover:bg-transparent"
                onClick={() => setShowElectricityHelp((value) => !value)}
                aria-expanded={showElectricityHelp}
              >
                <CircleHelp /> I don’t know my daily use
              </Button>
              {showElectricityHelp && (
                <p className="rounded-md border border-border bg-surface-soft p-3 text-sm leading-6 text-muted-foreground">
                  Check a recent electricity bill and divide total kWh by billing days. If shared, divide again by household members.
                </p>
              )}
            </InputCard>

            <InputCard icon={<Leaf />} title="Food habits" description="Choose the category closest to a typical day.">
              <label htmlFor="food" className="mb-2 block text-sm font-medium">
                Typical diet
              </label>
              <Select value={food} onValueChange={(value: FoodType) => setFood(value)}>
                <SelectTrigger id="food" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plantBased">Mostly plant-based</SelectItem>
                  <SelectItem value="vegetarian">Vegetarian</SelectItem>
                  <SelectItem value="mixed">Mixed diet</SelectItem>
                  <SelectItem value="meatHeavy">Meat-heavy diet</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" /> Food estimates vary by food type, quantity, production method and location.
              </p>
            </InputCard>

            <InputCard icon={<Recycle />} title="Daily waste" description="Estimate the waste you generate in a day.">
              <NumberField
                id="waste"
                label="Waste generated"
                unit="kg/day"
                value={numberInputs.waste}
                error={errors.waste}
                placeholder="0"
                onChange={(value) => updateNumber("waste", value)}
              />
              <label htmlFor="wasteType" className="mb-2 mt-4 block text-sm font-medium">
                Waste type <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Select value={wasteType} onValueChange={(value: WasteType) => setWasteType(value)}>
                <SelectTrigger id="wasteType" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recyclable">Mostly recyclable</SelectItem>
                  <SelectItem value="mixed">Mixed waste</SelectItem>
                  <SelectItem value="organic">Mostly organic</SelectItem>
                </SelectContent>
              </Select>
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
          carReduction={carReduction}
          setCarReduction={setCarReduction}
          simulation={simulation}
          calculatedInputs={calculatedInputs}
          commitSimulation={commitSimulation}
        />
      )}

      {!result && <EmptyDashboard history={history} clearHistory={clearHistory} historyWarning={historyWarning} />}
      <ProgressSection />
      <HowItWorks />
      <Methodology />
      <Footer />
    </main>
  );
}

function Header({ mobileOpen, setMobileOpen }: { mobileOpen: boolean; setMobileOpen: (value: boolean) => void }) {
  const links = [
    { label: "Calculator", href: "#calculator" },
    { label: "Dashboard", href: "#dashboard" },
    { label: "Methodology", href: "#methodology" },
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
  id: FieldName;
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

function ResultsDashboard({
  sectionRef,
  result,
  breakdown,
  biggest,
  history,
  clearHistory,
  historyWarning,
  carReduction,
  setCarReduction,
  simulation,
  calculatedInputs,
  commitSimulation,
}: {
  sectionRef: RefObject<HTMLElement | null>;
  result: CarbonResult;
  breakdown: Array<{ name: string; value: number; displayValue: string; key: keyof typeof CATEGORY_LABELS; color: string }>;
  biggest: { name: string; value: number; key: keyof typeof CATEGORY_LABELS } | null;
  history: HistoryEntry[];
  clearHistory: () => void;
  historyWarning: string | null;
  carReduction: number;
  setCarReduction: (value: number) => void;
  simulation: ReturnType<typeof simulateCarReduction> | null;
  calculatedInputs: LifestyleInputs;
  commitSimulation: (value: number) => void;
}) {
  const hasCarTravel = calculatedInputs.car > 0;
  const weekly = result.total * 7;
  const monthly = result.total * 30;

  return (
    <section ref={sectionRef} id="dashboard" className="scroll-mt-20 py-16 sm:py-20" aria-live="polite">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Your dashboard"
            title="Your estimated daily footprint"
            description="A clear view of your estimated impact, based only on the information you entered."
          />
          <Button variant="outline" className="w-full sm:w-fit" asChild>
            <a href="#calculator">
              <RotateCcw /> Update inputs
            </a>
          </Button>
        </div>

        {historyWarning && (
          <p role="status" className="mt-6 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
            {historyWarning}
          </p>
        )}

        <div className="mt-9 grid gap-5 lg:grid-cols-3">
          <div className="rounded-lg bg-primary p-6 text-primary-foreground shadow-soft sm:p-8 lg:col-span-2">
            <p className="text-sm font-medium text-primary-foreground/75">Daily footprint</p>
            <p className="mt-3 text-5xl font-semibold leading-none sm:text-6xl">
              {numberFormat.format(result.total)} <span className="text-lg font-medium">kg CO₂e</span>
            </p>
            <div className="mt-8 grid gap-4 border-t border-primary-foreground/20 pt-6 sm:grid-cols-2">
              <Metric label="Weekly projection" value={formatKg(weekly)} inverse />
              <Metric label="Monthly projection" value={formatKg(monthly)} inverse />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
            <p className="text-sm text-muted-foreground">Largest contributor</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-md bg-secondary text-primary">
                <BarChart3 />
              </span>
              <p className="text-2xl font-semibold">{biggest?.name}</p>
            </div>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">
              {biggest?.name} contributes the largest share of this estimate. Focus here first for the clearest reduction path.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_.55fr]">
          <CarbonChart breakdown={breakdown} />
          <CoachPanel biggest={biggest} />
        </div>

        <WhatIfPanel
          hasCarTravel={hasCarTravel}
          carReduction={carReduction}
          setCarReduction={setCarReduction}
          simulation={simulation}
          commitSimulation={commitSimulation}
        />

        <EnergyCheck />

        <HistoryList history={history} clearHistory={clearHistory} />
        <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
          Estimated using selected emission factors. Actual emissions vary by location, vehicle, electricity source, food choices and methodology.
        </p>
      </div>
    </section>
  );
}

function CarbonChart({
  breakdown,
}: {
  breakdown: Array<{ name: string; value: number; displayValue: string; key: keyof typeof CATEGORY_LABELS; color: string }>;
}) {
  const isMobile = useIsMobile();
  const chartHeight = isMobile ? 330 : 300;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold">Carbon breakdown</h3>
          <p className="mt-1 text-sm text-muted-foreground">Estimated kg CO₂e per day by category</p>
        </div>
        <p className="text-xs text-muted-foreground">Higher bar = larger contribution</p>
      </div>
      <div className="mt-6 w-full" style={{ height: chartHeight }} aria-label="Bar chart of estimated daily emissions by category">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={breakdown} layout="vertical" margin={{ top: 8, right: isMobile ? 12 : 42, bottom: 8, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
            <XAxis
              type="number"
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => compactNumberFormat.format(Number(value))}
            />
            <YAxis
              dataKey="name"
              type="category"
              width={isMobile ? 98 : 118}
              tick={{ fill: "var(--foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [`${numberFormat.format(Number(value))} kg CO₂e`, "Estimate"]}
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
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {breakdown.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-3 rounded-md bg-background px-3 py-2 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="font-medium">{item.displayValue}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function CoachPanel({ biggest }: { biggest: { name: string; value: number; key: keyof typeof CATEGORY_LABELS } | null }) {
  const recommendations = biggest ? RECOMMENDATIONS[biggest.key] : [];

  return (
    <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
      <span className="grid size-10 place-items-center rounded-md bg-accent text-accent-foreground">
        <Lightbulb />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase text-primary">Coach priorities</p>
      <h3 className="mt-2 text-xl font-semibold">Start with {biggest?.name ?? "your largest category"}.</h3>
      <ul className="mt-5 space-y-4">
        {recommendations.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground">
            <Check className="mt-1 size-4 shrink-0 text-primary" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        These suggestions are selected from the category with the highest estimate, not from external claims.
      </p>
    </section>
  );
}

function WhatIfPanel({
  hasCarTravel,
  carReduction,
  setCarReduction,
  simulation,
  commitSimulation,
}: {
  commitSimulation: (value: number) => void;
  hasCarTravel: boolean;
  carReduction: number;
  setCarReduction: (value: number) => void;
  simulation: ReturnType<typeof simulateCarReduction> | null;
}) {
  return (
    <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">What-if simulator</p>
          <h3 className="mt-3 text-2xl font-semibold leading-tight">Reduce car travel and compare the result.</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The slider changes only the car distance from your last calculation and keeps every other input unchanged.
          </p>
          <div className="mt-7">
            <div className="mb-4 flex justify-between gap-4 text-sm font-medium">
              <span>Reduce car travel</span>
              <span>{carReduction}%</span>
            </div>
            <Slider
              min={0}
              max={100}
              step={5}
              value={[carReduction]}
              onValueChange={(value) => setCarReduction(value[0] ?? 0)}
              onValueCommit={(value) => commitSimulation(value[0] ?? 0)}
              aria-label="Car travel reduction percentage"
              disabled={!hasCarTravel}
            />
            {!hasCarTravel && (
              <p className="mt-3 text-xs leading-5 text-muted-foreground">No car travel was entered, so this scenario has no visible reduction.</p>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <MetricBox label="Current" value={formatKg(simulation?.current ?? 0)} />
          <MetricBox label="After change" value={formatKg(simulation?.after ?? 0)} />
          <MetricBox label="Potential reduction" value={`${formatKg(simulation?.reduction ?? 0)}/day`} highlight />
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

type ApplianceRow = { name: string; watts: string; hours: string };

function EnergyCheck() {
  const [rows, setRows] = useState<ApplianceRow[]>([
    { name: "", watts: "", hours: "" },
    { name: "", watts: "", hours: "" },
    { name: "", watts: "", hours: "" },
  ]);
  const [result, setResultState] = useState<{ kwh: number; top: string; topKwh: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const update = (i: number, key: keyof ApplianceRow, value: string) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));

  const analyse = () => {
    const items = rows
      .map((r, i) => ({ name: r.name.trim() || `Appliance ${i + 1}`, kwh: (parseNumberInput(r.watts) * parseNumberInput(r.hours)) / 1000 }))
      .filter((x) => Number.isFinite(x.kwh) && x.kwh > 0);
    if (rows.some((r) => parseNumberInput(r.watts) < 0 || parseNumberInput(r.hours) < 0 || parseNumberInput(r.hours) > 24)) {
      setError("Use watts of 0 or more and hours between 0 and 24.");
      return;
    }
    if (!items.length) {
      setError("Enter the power (watts) and daily hours for at least one appliance.");
      return;
    }
    setError(null);
    const top = items.reduce((a, b) => (b.kwh > a.kwh ? b : a));
    const kwh = items.reduce((t, x) => t + x.kwh, 0);
    setResultState({ kwh, top: top.name, topKwh: top.kwh });
    updateProgress((s) => recordEnergyAnalysis(s, kwh, top.name));
  };

  return (
    <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8" aria-label="Appliance energy check">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary"><Zap className="size-3.5" /> Appliance energy check</p>
      <h3 className="mt-3 text-2xl font-semibold leading-tight">Find your highest-consuming appliance.</h3>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Enter the rated power from the appliance label and how many hours you use it per day. Energy = watts × hours ÷ 1000.
      </p>
      <div className="mt-6 grid gap-3">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_5.5rem_5rem] gap-2 sm:grid-cols-[1fr_8rem_8rem]">
            <Input aria-label={`Appliance ${i + 1} name`} placeholder={`Appliance ${i + 1}`} value={r.name} onChange={(e) => update(i, "name", e.target.value)} />
            <Input aria-label={`Appliance ${i + 1} watts`} placeholder="Watts" inputMode="decimal" type="number" min={0} value={r.watts} onChange={(e) => update(i, "watts", e.target.value)} />
            <Input aria-label={`Appliance ${i + 1} hours per day`} placeholder="Hours" inputMode="decimal" type="number" min={0} max={24} value={r.hours} onChange={(e) => update(i, "hours", e.target.value)} />
          </div>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Button onClick={analyse} className="w-full sm:w-fit"><Zap /> Analyse energy use</Button>
        {result && (
          <p role="status" className="text-sm animate-in fade-in duration-500">
            Total {numberFormat.format(result.kwh)} kWh/day · Highest: <span className="font-semibold">{result.top}</span> ({numberFormat.format(result.topKwh)} kWh/day)
          </p>
        )}
      </div>
    </section>
  );
}

function EmptyDashboard({ history, clearHistory, historyWarning }: { history: HistoryEntry[]; clearHistory: () => void; historyWarning: string | null }) {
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
          <Button className="mt-6" asChild>
            <a href="#calculator">Start calculation</a>
          </Button>
        </div>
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
                  <HistoryPill label="Transport" value={entry.transport} />
                  <HistoryPill label="Electricity" value={entry.electricity} />
                  <HistoryPill label="Food" value={entry.food} />
                  <HistoryPill label="Waste" value={entry.waste} />
                </div>
              </div>
              <p className="mt-4 shrink-0 text-lg font-semibold sm:mt-0">{formatKg(entry.total)}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function HistoryPill({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-full bg-surface-soft px-2.5 py-1">
      {label} {numberFormat.format(value)}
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

function Methodology() {
  return (
    <section id="methodology" className="scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[.75fr_1.25fr] lg:px-10">
        <SectionHeading
          eyebrow="Transparent by default"
          title="How we calculate"
          description="Carbon emissions are estimated by multiplying activity data by a selected emission factor, then adding category totals."
        />
        <div>
          <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
            <p className="text-sm text-muted-foreground">Formula</p>
            <p className="mt-3 text-xl font-semibold leading-snug sm:text-2xl">Estimated CO₂e = Activity × Emission Factor</p>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              For example, distance travelled is multiplied by a transport factor. Category estimates are added to produce the daily total.
            </p>
          </div>
          <div className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm">
            <h3 className="font-semibold">Current factor set</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">These values are kept visible so judges can inspect and replace them if a verified local source is provided.</p>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <Factor label="Car" value={`${EMISSION_FACTORS.transport.car} kg/km`} />
              <Factor label="Two-wheeler" value={`${EMISSION_FACTORS.transport.twoWheeler} kg/km`} />
              <Factor label="Bus" value={`${EMISSION_FACTORS.transport.bus} kg/km`} />
              <Factor label="Electricity" value={`${EMISSION_FACTORS.electricity} kg/kWh`} />
              <Factor label="Food" value="1.70–5.00 kg/day" />
              <Factor label="Waste" value="0.12–0.45 kg/kg" />
            </div>
          </div>
          <div className="mt-5 border-l-2 border-primary pl-5">
            <h3 className="font-semibold">Important limitation</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Verified sources have not yet been attached. Results are approximate estimates, not precise measurements; factors vary by location, methodology, vehicle type, electricity source and daily choices.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Factor({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 rounded-md bg-muted px-3 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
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
          <a className="hover:text-background" href="#methodology">
            Methodology
          </a>
        </nav>
      </div>
    </footer>
  );
}

function parseNumberInput(value: string) {
  if (value.trim() === "") return 0;
  return Number(value);
}

function isFieldName(value: string): value is FieldName {
  return FIELD_NAMES.includes(value as FieldName);
}
