import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight, BarChart3, Bike, Bus, Car, Check, ChevronRight, CircleHelp,
  Info, Leaf, Lightbulb, Menu, Recycle, RotateCcw, Sparkles, Trash2, X, Zap,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  calculateFootprint, CATEGORY_LABELS, EMISSION_FACTORS, lifestyleSchema,
  RECOMMENDATIONS, simulateCarReduction,
  type CarbonResult, type FoodType, type LifestyleInputs, type WasteType,
} from "@/lib/carbon-calculator";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoTrack — Digital Carbon Footprint Calculator" },
      { name: "description", content: "Estimate your daily carbon footprint, understand its sources, and explore practical reductions." },
      { property: "og:title", content: "EcoTrack — Digital Carbon Footprint Calculator" },
      { property: "og:description", content: "Track daily habits, understand estimated emissions, and explore practical reductions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EcoTrack,
});

type HistoryEntry = CarbonResult & { id: string; date: string };
type FieldName = "car" | "twoWheeler" | "bus" | "electricity" | "waste";

const DEFAULT_INPUTS: LifestyleInputs = {
  car: 0, twoWheeler: 0, bus: 0, electricity: 0, food: "mixed", waste: 0, wasteType: "mixed",
};
const STORAGE_KEY = "ecotrack-history-v1";
const numberFormat = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatKg = (value: number) => `${numberFormat.format(value)} kg CO₂e`;

function EcoTrack() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inputs, setInputs] = useState<LifestyleInputs>(DEFAULT_INPUTS);
  const [errors, setErrors] = useState<Partial<Record<FieldName | "form", string>>>({});
  const [result, setResult] = useState<CarbonResult | null>(null);
  const [calculatedInputs, setCalculatedInputs] = useState<LifestyleInputs | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [carReduction, setCarReduction] = useState(20);
  const [showElectricityHelp, setShowElectricityHelp] = useState(false);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setHistory(parsed as HistoryEntry[]);
      }
    } catch {
      setHistory([]);
    }
  }, []);

  const updateNumber = (field: FieldName, raw: string) => {
    const value = raw === "" ? 0 : Number(raw);
    setInputs((current) => ({ ...current, [field]: Number.isFinite(value) ? value : 0 }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const handleCalculate = (event: FormEvent) => {
    event.preventDefault();
    const parsed = lifestyleSchema.safeParse(inputs);
    if (!parsed.success) {
      const nextErrors: Partial<Record<FieldName | "form", string>> = {};
      parsed.error.issues.forEach((issue) => { nextErrors[issue.path[0] as FieldName] = issue.message; });
      setErrors(nextErrors);
      return;
    }
    const activityTotal = inputs.car + inputs.twoWheeler + inputs.bus + inputs.electricity + inputs.waste;
    if (activityTotal === 0) {
      setErrors({ form: "Add at least one lifestyle activity to calculate your footprint." });
      return;
    }
    const nextResult = calculateFootprint(parsed.data);
    const entry: HistoryEntry = { ...nextResult, id: crypto.randomUUID(), date: new Date().toISOString() };
    const nextHistory = [entry, ...history].slice(0, 20);
    setResult(nextResult);
    setCalculatedInputs(parsed.data);
    setHistory(nextHistory);
    setErrors({});
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHistory));
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const clearHistory = () => {
    setHistory([]);
    window.localStorage.removeItem(STORAGE_KEY);
  };

  const breakdown = useMemo(() => result ? (Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map((key) => ({
    name: CATEGORY_LABELS[key], value: Number(result[key].toFixed(3)), key,
  })) : [], [result]);
  const biggest = breakdown.reduce<(typeof breakdown)[number] | null>((max, item) => !max || item.value > max.value ? item : max, null);
  const simulation = calculatedInputs ? simulateCarReduction(calculatedInputs, carReduction) : null;
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <Header mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <section className="mx-auto grid min-h-[calc(100svh-72px)] max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:px-10 lg:py-20">
        <div className="max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-primary shadow-sm">
            <Leaf className="size-3.5" /> Digital Green Challenge 2026
          </div>
          <h1 className="text-5xl font-semibold leading-[1.04] sm:text-6xl lg:text-7xl">Understand your <span className="text-primary">carbon footprint.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">Track your daily habits, discover where your emissions come from, and find simple ways to reduce your impact.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" className="h-12 px-6" asChild><a href="#calculator">Calculate my footprint <ArrowRight /></a></Button>
            <Button variant="ghost" size="lg" className="h-12" asChild><a href="#how-it-works">How it works <ChevronRight /></a></Button>
          </div>
          <p className="mt-8 text-sm font-medium text-muted-foreground">Track. Reflect. Reduce.</p>
        </div>
        <HeroPreview />
      </section>

      <section id="calculator" className="scroll-mt-20 border-y border-border bg-card py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading eyebrow="Daily calculator" title="Your daily lifestyle" description="Tell us about a typical day. We’ll estimate your approximate carbon footprint." />
          <form onSubmit={handleCalculate} noValidate className="mt-10 grid gap-5 lg:grid-cols-2">
            <InputCard icon={<Car />} title="Transportation" description="Enter the distance you usually travel each day.">
              <div className="grid gap-4 sm:grid-cols-3">
                <NumberField id="car" label="Car distance" unit="km/day" icon={<Car />} value={inputs.car} error={errors.car} onChange={(v) => updateNumber("car", v)} />
                <NumberField id="twoWheeler" label="Bike / scooter" unit="km/day" icon={<Bike />} value={inputs.twoWheeler} error={errors.twoWheeler} onChange={(v) => updateNumber("twoWheeler", v)} />
                <NumberField id="bus" label="Bus / public transport" unit="km/day" icon={<Bus />} value={inputs.bus} error={errors.bus} onChange={(v) => updateNumber("bus", v)} />
              </div>
            </InputCard>

            <InputCard icon={<Zap />} title="Electricity" description="Use your approximate daily household electricity consumption.">
              <NumberField id="electricity" label="Daily electricity consumption" unit="kWh/day" value={inputs.electricity} error={errors.electricity} onChange={(v) => updateNumber("electricity", v)} />
              <button type="button" onClick={() => setShowElectricityHelp((v) => !v)} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <CircleHelp className="size-4" /> I don’t know my daily use
              </button>
              {showElectricityHelp && <p className="rounded-md bg-surface-soft p-3 text-sm leading-6 text-muted-foreground">Check a recent electricity bill and divide the total kWh by the number of billing days. If shared, divide again by the number of household members for a personal approximation.</p>}
            </InputCard>

            <InputCard icon={<Leaf />} title="Food habits" description="Choose the category closest to a typical day.">
              <label htmlFor="food" className="mb-2 block text-sm font-medium">Typical diet</label>
              <Select value={inputs.food} onValueChange={(value: FoodType) => setInputs((current) => ({ ...current, food: value }))}>
                <SelectTrigger id="food" className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="plantBased">Mostly plant-based</SelectItem><SelectItem value="vegetarian">Vegetarian</SelectItem><SelectItem value="mixed">Mixed diet</SelectItem><SelectItem value="meatHeavy">Meat-heavy diet</SelectItem></SelectContent>
              </Select>
              <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" /> Food estimates vary by food type, quantity, production method and location.</p>
            </InputCard>

            <InputCard icon={<Recycle />} title="Daily waste" description="Estimate the waste you generate in a day.">
              <NumberField id="waste" label="Waste generated" unit="kg/day" value={inputs.waste} error={errors.waste} onChange={(v) => updateNumber("waste", v)} />
              <label htmlFor="wasteType" className="mb-2 mt-4 block text-sm font-medium">Waste type <span className="font-normal text-muted-foreground">(optional)</span></label>
              <Select value={inputs.wasteType} onValueChange={(value: WasteType) => setInputs((current) => ({ ...current, wasteType: value }))}>
                <SelectTrigger id="wasteType" className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="recyclable">Mostly recyclable</SelectItem><SelectItem value="mixed">Mixed waste</SelectItem><SelectItem value="organic">Mostly organic</SelectItem></SelectContent>
              </Select>
            </InputCard>

            <div className="lg:col-span-2">
              {errors.form && <p role="alert" className="mb-4 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">{errors.form}</p>}
              <div className="flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
                <p className="max-w-xl text-xs leading-5 text-muted-foreground">Estimated using selected emission factors. Actual emissions vary by location, vehicle, electricity source, food choices and methodology.</p>
                <Button type="submit" size="lg" className="h-12 w-full px-7 sm:w-auto">Calculate my footprint <ArrowRight /></Button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {result && calculatedInputs && (
        <ResultsDashboard sectionRef={resultRef} result={result} breakdown={breakdown} biggest={biggest} history={history} clearHistory={clearHistory} carReduction={carReduction} setCarReduction={setCarReduction} simulation={simulation} />
      )}

      {!result && <EmptyDashboard history={history} clearHistory={clearHistory} />}
      <HowItWorks />
      <Methodology />
      <Footer />
    </main>
  );
}

function Header({ mobileOpen, setMobileOpen }: { mobileOpen: boolean; setMobileOpen: (value: boolean) => void }) {
  const links = [{ label: "Calculator", href: "#calculator" }, { label: "Dashboard", href: "#dashboard" }, { label: "How it works", href: "#how-it-works" }];
  return <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
    <div className="mx-auto grid h-[72px] max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-5 sm:px-8 lg:flex lg:px-10">
      <a href="#top" className="flex min-w-0 items-center gap-2 text-lg font-semibold"><span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground"><Leaf className="size-4" /></span> EcoTrack</a>
      <nav className="ml-auto hidden items-center gap-7 lg:flex" aria-label="Main navigation">{links.map((link) => <a key={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground" href={link.href}>{link.label}</a>)}<Button asChild><a href="#calculator">Start calculation</a></Button></nav>
      <Button variant="ghost" size="icon" className="min-h-11 min-w-11 lg:hidden" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</Button>
    </div>
    {mobileOpen && <nav className="border-t border-border bg-background px-5 py-4 lg:hidden" aria-label="Mobile navigation"><div className="mx-auto flex max-w-7xl flex-col gap-1">{links.map((link) => <a key={link.href} onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted" href={link.href}>{link.label}</a>)}<Button className="mt-3 h-11" asChild><a href="#calculator" onClick={() => setMobileOpen(false)}>Start calculation</a></Button></div></nav>}
  </header>;
}

function HeroPreview() {
  const steps = ["Lifestyle data", "CO₂e", "Insights", "Action"];
  return <div className="relative mx-auto w-full max-w-lg" aria-label="EcoTrack process preview">
    <div className="rounded-lg border border-border bg-card p-5 shadow-soft sm:p-7">
      <div className="flex items-start justify-between border-b border-border pb-5"><div><p className="text-xs font-medium uppercase text-muted-foreground">Daily estimate</p><p className="mt-2 text-4xl font-semibold">4.52 <span className="text-base font-medium text-muted-foreground">kg CO₂e</span></p></div><span className="grid size-10 place-items-center rounded-md bg-secondary text-primary"><BarChart3 /></span></div>
      <div className="mt-6 space-y-4">{[["Transportation", 78], ["Electricity", 52], ["Food", 37], ["Waste", 18]].map(([label, width]) => <div key={label as string}><div className="mb-1.5 flex justify-between text-xs"><span>{label}</span><span className="text-muted-foreground">estimate</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} /></div></div>)}</div>
      <div className="mt-7 grid grid-cols-4 gap-2 border-t border-border pt-5">{steps.map((step, index) => <div key={step} className="min-w-0 text-center"><span className="mx-auto grid size-7 place-items-center rounded-full bg-surface-soft text-xs font-semibold text-primary">{index + 1}</span><p className="mt-2 text-[10px] leading-4 text-muted-foreground sm:text-xs">{step}</p></div>)}</div>
    </div>
    <div className="absolute -bottom-5 -left-4 hidden rounded-md border border-border bg-card px-4 py-3 shadow-soft sm:flex sm:items-center sm:gap-3"><span className="grid size-8 place-items-center rounded-md bg-accent text-accent-foreground"><Sparkles className="size-4" /></span><div><p className="text-xs font-semibold">Practical insights</p><p className="text-[11px] text-muted-foreground">Built from your inputs</p></div></div>
  </div>;
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="max-w-2xl"><p className="text-xs font-semibold uppercase text-primary">{eyebrow}</p><h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{title}</h2><p className="mt-3 leading-7 text-muted-foreground">{description}</p></div>;
}

function InputCard({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return <section className="rounded-lg border border-border bg-background p-5 shadow-sm sm:p-6"><div className="mb-6 flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-primary [&_svg]:size-5">{icon}</span><div className="min-w-0"><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p></div></div>{children}</section>;
}

function NumberField({ id, label, unit, icon, value, error, onChange }: { id: string; label: string; unit: string; icon?: React.ReactNode; value: number; error: string | undefined; onChange: (value: string) => void }) {
  const errorId = `${id}-error`;
  return <div><label htmlFor={id} className="mb-2 flex min-h-10 items-end gap-2 text-sm font-medium">{icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}{label}</label><div className="relative"><Input id={id} type="number" min="0" step="0.1" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} className="h-11 pr-20" /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{unit}</span></div>{error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-destructive">{error}</p>}</div>;
}

function ResultsDashboard({ sectionRef, result, breakdown, biggest, history, clearHistory, carReduction, setCarReduction, simulation }: { sectionRef: React.RefObject<HTMLElement | null>; result: CarbonResult; breakdown: Array<{ name: string; value: number; key: keyof typeof CATEGORY_LABELS }>; biggest: { name: string; value: number; key: keyof typeof CATEGORY_LABELS } | null; history: HistoryEntry[]; clearHistory: () => void; carReduction: number; setCarReduction: (value: number) => void; simulation: ReturnType<typeof simulateCarReduction> | null }) {
  return <section ref={sectionRef} id="dashboard" className="scroll-mt-20 py-20">
    <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><SectionHeading eyebrow="Your dashboard" title="Your estimated daily footprint" description="A clear view of your estimated impact, based only on the information you entered." /><Button variant="outline" asChild><a href="#calculator"><RotateCcw /> Update inputs</a></Button></div>
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        <div className="rounded-lg bg-primary p-7 text-primary-foreground lg:col-span-2"><p className="text-sm text-primary-foreground/75">Daily footprint</p><p className="mt-3 text-5xl font-semibold sm:text-6xl">{numberFormat.format(result.total)} <span className="text-lg font-medium">kg CO₂e</span></p><div className="mt-8 grid gap-4 border-t border-primary-foreground/20 pt-6 sm:grid-cols-2"><Metric label="Weekly projection" value={formatKg(result.total * 7)} inverse /><Metric label="Monthly projection" value={formatKg(result.total * 30)} inverse /></div></div>
        <div className="rounded-lg border border-border bg-card p-6 shadow-sm"><p className="text-sm text-muted-foreground">Largest contributor</p><div className="mt-4 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-md bg-secondary text-primary"><BarChart3 /></span><p className="text-2xl font-semibold">{biggest?.name}</p></div><p className="mt-5 text-sm leading-6 text-muted-foreground">{biggest?.name} currently contributes the largest share of your estimated footprint.</p></div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_.6fr]">
        <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6"><h3 className="text-lg font-semibold">Carbon breakdown</h3><p className="mt-1 text-sm text-muted-foreground">Estimated kg CO₂e per day by category</p><div className="mt-6 h-[280px] w-full" aria-label="Horizontal bar chart of estimated daily emissions"><ResponsiveContainer width="100%" height="100%"><BarChart data={breakdown} layout="vertical" margin={{ left: 4, right: 24 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" /><XAxis type="number" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} /><YAxis dataKey="name" type="category" width={104} tick={{ fill: "var(--foreground)", fontSize: 12 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [`${numberFormat.format(Number(value))} kg CO₂e`, "Estimate"]} cursor={{ fill: "var(--muted)" }} contentStyle={{ border: "1px solid var(--border)", borderRadius: 8, boxShadow: "var(--shadow-soft)" }} /><Bar dataKey="value" fill="var(--primary)" radius={[0, 4, 4, 0]} animationDuration={600} /></BarChart></ResponsiveContainer></div></section>
        <section className="rounded-lg border border-border bg-card p-6 shadow-sm"><span className="grid size-10 place-items-center rounded-md bg-accent text-accent-foreground"><Lightbulb /></span><h3 className="mt-5 text-xl font-semibold">Small changes. Real impact.</h3><ul className="mt-5 space-y-4">{(biggest ? RECOMMENDATIONS[biggest.key] : []).map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground"><Check className="mt-1 size-4 shrink-0 text-primary" />{item}</li>)}</ul></section>
      </div>

      <section className="mt-5 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8"><div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]"><div><p className="text-xs font-semibold uppercase text-primary">Habit simulator</p><h3 className="mt-3 text-2xl font-semibold">What if you changed one habit?</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">Explore how reducing daily car travel could change your estimate. This uses the same calculation engine as your result.</p><div className="mt-7"><div className="mb-4 flex justify-between text-sm font-medium"><span>Reduce car travel</span><span>{carReduction}%</span></div><Slider min={0} max={100} step={5} value={[carReduction]} onValueChange={(value) => setCarReduction(value[0] ?? 0)} aria-label="Car travel reduction percentage" /></div></div><div className="grid gap-3 sm:grid-cols-3"><MetricBox label="Current" value={formatKg(simulation?.current ?? 0)} /><MetricBox label="After change" value={formatKg(simulation?.after ?? 0)} /><MetricBox label="Potential reduction" value={`${formatKg(simulation?.reduction ?? 0)}/day`} highlight /></div></div></section>

      <HistoryList history={history} clearHistory={clearHistory} />
      <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">Estimated using selected emission factors. Actual emissions vary by location, vehicle, electricity source, food choices and methodology.</p>
    </div>
  </section>;
}

function EmptyDashboard({ history, clearHistory }: { history: HistoryEntry[]; clearHistory: () => void }) {
  return <section id="dashboard" className="scroll-mt-20 py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10"><SectionHeading eyebrow="Your dashboard" title="A clearer view starts here" description="Complete the calculator to see your daily estimate, category breakdown, tailored suggestions and habit simulation." /><div className="mt-10 rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-md bg-secondary text-primary"><BarChart3 /></span><h3 className="mt-5 font-semibold">Start tracking your footprint to build your history.</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">No sample records are shown—only calculations you complete will appear here.</p><Button className="mt-6" asChild><a href="#calculator">Start calculation</a></Button></div>{history.length > 0 && <HistoryList history={history} clearHistory={clearHistory} />}</div></section>;
}

function Metric({ label, value, inverse = false }: { label: string; value: string; inverse?: boolean }) { return <div><p className={inverse ? "text-xs text-primary-foreground/70" : "text-xs text-muted-foreground"}>{label}</p><p className="mt-1 font-semibold">{value}</p></div>; }
function MetricBox({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) { return <div className={`rounded-md border p-4 ${highlight ? "border-primary/30 bg-surface-soft" : "border-border bg-background"}`}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-lg font-semibold">{value}</p></div>; }

function HistoryList({ history, clearHistory }: { history: HistoryEntry[]; clearHistory: () => void }) {
  const dateLabel = (date: string) => { const value = new Date(date); const today = new Date(); return value.toDateString() === today.toDateString() ? `Today, ${value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : value.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }); };
  return <section className="mt-14"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4"><div className="min-w-0"><h3 className="text-xl font-semibold">Calculation history</h3><p className="mt-1 text-sm text-muted-foreground">Only your completed calculations are stored on this device.</p></div>{history.length > 0 && <AlertDialog><AlertDialogTrigger asChild><Button variant="outline" size="sm"><Trash2 /> <span className="hidden sm:inline">Clear history</span></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Clear calculation history?</AlertDialogTitle><AlertDialogDescription>This permanently removes all locally saved EcoTrack calculations from this device.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={clearHistory}>Clear history</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}</div>{history.length === 0 ? <p className="mt-6 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Start tracking your footprint to build your history.</p> : <div className="mt-6 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">{history.map((entry) => <div key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate text-sm font-medium">{dateLabel(entry.date)}</p><p className="mt-1 text-xs text-muted-foreground">Transport {numberFormat.format(entry.transport)} · Electricity {numberFormat.format(entry.electricity)} · Food {numberFormat.format(entry.food)} · Waste {numberFormat.format(entry.waste)}</p></div><p className="shrink-0 font-semibold">{formatKg(entry.total)}</p></div>)}</div>}</section>;
}

function HowItWorks() {
  const steps = [{ icon: "01", title: "Enter", text: "Tell EcoTrack about your daily habits." }, { icon: "02", title: "Calculate", text: "Your activity data is multiplied by selected emission factors." }, { icon: "03", title: "Understand", text: "See which activities contribute most to your estimate." }, { icon: "04", title: "Reduce", text: "Get practical suggestions and simulate potential reductions." }];
  return <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-card py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10"><SectionHeading eyebrow="Simple by design" title="How it works" description="From everyday activity to an understandable estimate in four clear steps." /><div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">{steps.map((step) => <article key={step.icon} className="bg-background p-6"><span className="text-sm font-semibold text-primary">{step.icon}</span><h3 className="mt-8 text-lg font-semibold">{step.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p></article>)}</div></div></section>;
}

function Methodology() {
  return <section id="methodology" className="scroll-mt-20 py-20"><div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:px-10"><SectionHeading eyebrow="Transparent by default" title="How we calculate" description="Carbon emissions are estimated by multiplying activity data by a selected emission factor." /><div><div className="rounded-lg border border-border bg-card p-6 shadow-sm"><p className="text-sm text-muted-foreground">Formula</p><p className="mt-3 text-xl font-semibold sm:text-2xl">Estimated CO₂e = Activity × Emission Factor</p><p className="mt-4 text-sm leading-6 text-muted-foreground">For example: distance travelled × transport emission factor. Category estimates are added to produce the daily total.</p></div><div className="mt-5 rounded-lg border border-border bg-card p-6"><h3 className="font-semibold">Current editable factors</h3><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><Factor label="Car" value={`${EMISSION_FACTORS.transport.car} kg/km`} /><Factor label="Two-wheeler" value={`${EMISSION_FACTORS.transport.twoWheeler} kg/km`} /><Factor label="Bus" value={`${EMISSION_FACTORS.transport.bus} kg/km`} /><Factor label="Electricity" value={`${EMISSION_FACTORS.electricity} kg/kWh`} /><Factor label="Food" value="1.70–5.00 kg/day" /><Factor label="Waste" value="0.12–0.45 kg/kg" /></div></div><div className="mt-5 border-l-2 border-primary pl-5"><h3 className="font-semibold">Sources / references</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Verified sources have not yet been attached. The current factors are illustrative defaults kept in one configuration for review and replacement. Results are estimates, not precise measurements; factors vary by methodology, location, vehicle type, electricity source and other conditions.</p></div></div></div></section>;
}
function Factor({ label, value }: { label: string; value: string }) { return <div className="flex justify-between gap-4 rounded-md bg-muted px-3 py-2"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value}</span></div>; }

function Footer() { return <footer className="border-t border-border bg-foreground py-12 text-background"><div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-10"><div><div className="flex items-center gap-2 text-lg font-semibold"><Leaf className="size-5" /> EcoTrack</div><p className="mt-3 text-sm text-background/70">Track. Reflect. Reduce.</p><p className="mt-5 text-xs text-background/60">A student-led sustainability project for the Digital Green Challenge 2026.</p></div><nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-background/70" aria-label="Footer navigation"><a className="hover:text-background" href="#calculator">Calculator</a><a className="hover:text-background" href="#how-it-works">How it works</a><a className="hover:text-background" href="#methodology">Methodology</a></nav></div></footer>; }
