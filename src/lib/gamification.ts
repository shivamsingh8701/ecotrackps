/**
 * EcoTrack Challenges — engagement engine.
 *
 * XP ("EcoPoints") measures activity and learning inside EcoTrack only.
 * It is NOT a measure of real environmental impact. Simulations are scenarios,
 * never real reductions. All state is derived from real user actions stored
 * locally on this device.
 */
import { useSyncExternalStore } from "react";
import type { CarbonResult, LifestyleInputs } from "./carbon-calculator";

export const PROGRESS_KEY = "ecotrack-progress-v1";
const EVENT = "ecotrack-progress";

export type SimKind = "whatif-car" | "battle" | "quest";
export type Category = "transport" | "electricity" | "food" | "waste";

export type ProgressState = {
  version: 1;
  xpLog: { key: string; xp: number; label: string; date: string }[];
  achievements: Record<string, string>;
  calculations: (CarbonResult & { date: string })[];
  simulations: { sig: string; date: string; kind: SimKind; current: number; after: number }[];
  energyAnalyses: { date: string; kwh: number; top: string }[];
  breakdownViewed: string | null;
  challenges: Record<string, { date: string; label: string }>;
  baseline: LifestyleInputs | null;
  pendingUnlocks: string[];
};

export const emptyProgress = (): ProgressState => ({
  version: 1,
  xpLog: [],
  achievements: {},
  calculations: [],
  simulations: [],
  energyAnalyses: [],
  breakdownViewed: null,
  challenges: {},
  baseline: null,
  pendingUnlocks: [],
});

/* ---------- dates ---------- */
export const dayKey = (d: Date | string = new Date()) => {
  const date = typeof d === "string" ? new Date(d) : d;
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${day}`;
};
const dayToDate = (key: string) => {
  const [y = 0, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const diffDays = (a: string, b: string) => Math.round((dayToDate(b).getTime() - dayToDate(a).getTime()) / 86400000);
export const weekKey = (d: Date = new Date()) => {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return dayKey(monday);
};
const inWeek = (iso: string, week: string) => weekKey(new Date(iso)) === week;

export function trackedDays(state: ProgressState) {
  return [...new Set(state.calculations.map((c) => dayKey(c.date)))].sort();
}

/** Consecutive calendar days with at least one recorded calculation. */
export function computeStreaks(days: string[], today = dayKey()) {
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && diffDays(days[i - 1]!, days[i]!) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const last = days[days.length - 1];
  const alive = last && diffDays(last, today) <= 1;
  return { current: alive ? run : 0, longest };
}

/* ---------- levels ---------- */
export const LEVELS = [
  { level: 1, name: "Starter", min: 0 },
  { level: 2, name: "Explorer", min: 200 },
  { level: 3, name: "Tracker", min: 500 },
  { level: 4, name: "Analyzer", min: 900 },
  { level: 5, name: "Reducer", min: 1400 },
  { level: 6, name: "Eco Strategist", min: 2000 },
  { level: 7, name: "Sustainability Champion", min: 2800 },
] as const;

export function levelInfo(xp: number) {
  const index = LEVELS.reduce((acc, l, i) => (xp >= l.min ? i : acc), 0);
  const current = LEVELS[index] ?? LEVELS[0];
  const next = LEVELS[index + 1] ?? null;
  const progress = next ? (xp - current.min) / (next.min - current.min) : 1;
  return { ...current, next, progress, toNext: next ? next.min - xp : 0 };
}

export const totalXp = (s: ProgressState) => s.xpLog.reduce((t, e) => t + e.xp, 0);

/* ---------- derived stats ---------- */
export function stats(s: ProgressState) {
  const days = trackedDays(s);
  const streak = computeStreaks(days);
  const reductionSims = s.simulations.filter((x) => x.after < x.current - 1e-6);
  return {
    days,
    streak,
    sims: s.simulations.length,
    reductionSims: reductionSims.length,
    battleReductions: reductionSims.filter((x) => x.kind === "battle").length,
    challengesDone: Object.keys(s.challenges).length,
    lowestSimulated: s.simulations.length ? Math.min(...s.simulations.map((x) => x.after)) : null,
    lowestRecorded: s.calculations.length ? Math.min(...s.calculations.map((c) => c.total)) : null,
    completeCalc: s.calculations.some((c) => c.transport > 0 && c.electricity > 0 && c.food > 0 && c.waste > 0),
  };
}

/* ---------- achievements ---------- */
export type AchievementDef = {
  id: string;
  title: string;
  description: string;
  requirement: string;
  xp: number;
  icon: string;
  mystery?: boolean;
  progress: (s: ProgressState) => { current: number; target: number };
};

const P = (current: number, target: number) => ({ current: Math.min(current, target), target });

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-step", title: "First Step", icon: "sprout", xp: 100, description: "You completed your first footprint calculation.", requirement: "Complete your first carbon-footprint calculation.", progress: (s) => P(s.calculations.length, 1) },
  { id: "energy-explorer", title: "Energy Explorer", icon: "zap", xp: 75, description: "You analysed your appliance energy use.", requirement: "Complete the appliance energy analysis.", progress: (s) => P(s.energyAnalyses.length, 1) },
  { id: "detective", title: "Footprint Detective", icon: "search", xp: 50, description: "You reviewed your breakdown and its largest contributor.", requirement: "View the category breakdown of a calculation.", progress: (s) => P(s.breakdownViewed ? 1 : 0, 1) },
  { id: "whatif-explorer", title: "What-If Explorer", icon: "flask", xp: 75, description: "You ran 3 different What-If simulations.", requirement: "Run 3 different What-If simulations.", progress: (s) => P(s.simulations.length, 3) },
  { id: "first-reduction", title: "First Reduction Scenario", icon: "trending-down", xp: 100, description: "You created your first lower-footprint scenario.", requirement: "Create a simulated scenario with a lower estimate than your baseline.", progress: (s) => P(stats(s).reductionSims, 1) },
  { id: "tracker-3", title: "3-Day Tracker", icon: "flame", xp: 150, description: "You recorded calculations on 3 different days.", requirement: "Record calculations on 3 different calendar days.", progress: (s) => P(trackedDays(s).length, 3) },
  { id: "consistency-7", title: "7-Day Consistency", icon: "flame", xp: 300, description: "You tracked EcoTrack on 7 consecutive days.", requirement: "Track your footprint on 7 consecutive days.", progress: (s) => P(stats(s).streak.longest, 7) },
  { id: "data-analyst", title: "Data Analyst", icon: "chart", xp: 100, description: "You completed a calculation with all four categories.", requirement: "Enter transport, electricity, food and waste in one calculation.", progress: (s) => P(stats(s).completeCalc ? 1 : 0, 1) },
  { id: "challenge-accepted", title: "Challenge Accepted", icon: "target", xp: 100, description: "You completed your first EcoTrack challenge.", requirement: "Complete any EcoTrack challenge.", progress: (s) => P(Object.keys(s.challenges).length, 1) },
  { id: "impact-simulator", title: "Impact Simulator", icon: "leaf", xp: 150, mystery: true, description: "You ran 5 different lifestyle simulations.", requirement: "Keep experimenting with different scenarios.", progress: (s) => P(s.simulations.length, 5) },
  { id: "eco-strategist", title: "Eco Strategist", icon: "brain", xp: 200, mystery: true, description: "You compared 3 different reduction scenarios.", requirement: "Compare several lower-footprint scenarios side by side.", progress: (s) => P(stats(s).battleReductions, 3) },
];

/* ---------- challenges ---------- */
export const CATEGORY_QUEST: Record<Category, { title: string; label: string }> = {
  transport: { title: "Transport Experiment", label: "Reduce your simulated transport footprint by 10%" },
  electricity: { title: "Electricity Explorer", label: "Reduce your simulated electricity footprint by 10%" },
  food: { title: "Food Footprint Explorer", label: "Compare a food pattern with a 10% lower estimate" },
  waste: { title: "Waste Check", label: "Reduce your simulated waste footprint by 10%" },
};
export const QUEST_TARGET = 0.1;
export const questId = (cat: Category, day = dayKey()) => `quest-${cat}-${day}`;

/** Today's challenge — chosen from categories you actually entered, rotating by date. */
export function dailyChallenge(s: ProgressState, today = dayKey()) {
  if (!s.baseline) {
    return { kind: "calc" as const, id: `daily-calc-${today}`, title: "Build your baseline", label: "Complete a footprint calculation today.", xp: 100 };
  }
  const b = s.baseline;
  const cats: Category[] = [];
  if (b.car + b.twoWheeler + b.bus > 0) cats.push("transport");
  if (b.electricity > 0) cats.push("electricity");
  if (b.food !== "plantBased") cats.push("food");
  if (b.waste > 0) cats.push("waste");
  if (!cats.length) {
    return { kind: "energy" as const, id: `daily-energy-${today}`, title: "Energy Check", label: "Analyse your appliance energy consumption.", xp: 100 };
  }
  const seed = today.split("-").reduce((t, n) => t + Number(n), 0);
  const cat = cats[seed % cats.length] ?? cats[0]!;
  return { kind: "quest" as const, category: cat, id: `daily-${cat}-${today}`, title: CATEGORY_QUEST[cat].title, label: CATEGORY_QUEST[cat].label, xp: 100 };
}

export function weeklyChallenges(s: ProgressState, week = weekKey()) {
  const daysThisWeek = new Set(s.calculations.filter((c) => inWeek(c.date, week)).map((c) => dayKey(c.date))).size;
  const simsThisWeek = s.simulations.filter((x) => inWeek(x.date, week)).length;
  const energyThisWeek = s.energyAnalyses.some((e) => inWeek(e.date, week)) ? 1 : 0;
  const baselineThisWeek = s.calculations.some((c) => inWeek(c.date, week) && c.transport > 0 && c.electricity > 0 && c.food > 0 && c.waste > 0) ? 1 : 0;
  return [
    { id: `weekly-track5-${week}`, title: "Track 5 Days", label: "Record calculations on 5 different days this week.", xp: 250, current: Math.min(daysThisWeek, 5), target: 5 },
    { id: `weekly-scen3-${week}`, title: "Explore 3 Scenarios", label: "Run 3 What-If simulations this week.", xp: 150, current: Math.min(simsThisWeek, 3), target: 3 },
    { id: `weekly-energy-${week}`, title: "Know Your Energy", label: "Complete the appliance energy analysis.", xp: 150, current: energyThisWeek, target: 1 },
    { id: `weekly-base-${week}`, title: "Build Your Baseline", label: "Complete a calculation with all four categories.", xp: 200, current: baselineThisWeek, target: 1 },
  ];
}

/* ---------- mutations ---------- */
function award(s: ProgressState, key: string, xp: number, label: string) {
  if (s.xpLog.some((e) => e.key === key)) return;
  s.xpLog.push({ key, xp, label, date: new Date().toISOString() });
}

export function completeChallenge(s: ProgressState, id: string, label: string, xp: number) {
  if (s.challenges[id]) return;
  s.challenges[id] = { date: new Date().toISOString(), label };
  award(s, `challenge-${id}`, xp, label);
}

function evaluate(s: ProgressState) {
  const days = trackedDays(s);
  days.slice(1).forEach((d) => award(s, `day-${d}`, 50, "Recorded another day"));
  if (stats(s).streak.longest >= 7) award(s, "streak-7", 250, "7-day tracking streak");

  const daily = dailyChallenge(s);
  const today = dayKey();
  if (daily.kind === "calc" && s.calculations.some((c) => dayKey(c.date) === today)) completeChallenge(s, daily.id, daily.title, daily.xp);
  if (daily.kind === "energy" && s.energyAnalyses.some((e) => dayKey(e.date) === today)) completeChallenge(s, daily.id, daily.title, daily.xp);
  if (daily.kind === "quest" && s.challenges[questId(daily.category, today)]) completeChallenge(s, daily.id, daily.title, daily.xp);

  weeklyChallenges(s).forEach((w) => {
    if (w.current >= w.target) completeChallenge(s, w.id, w.title, w.xp);
  });

  // Loop so that unlocking "Challenge Accepted" etc. settles in one pass.
  let changed = true;
  while (changed) {
    changed = false;
    for (const a of ACHIEVEMENTS) {
      if (s.achievements[a.id]) continue;
      const p = a.progress(s);
      if (p.current >= p.target) {
        s.achievements[a.id] = new Date().toISOString();
        award(s, `ach-${a.id}`, a.xp, a.title);
        s.pendingUnlocks.push(a.id);
        changed = true;
      }
    }
  }
}

export function recordCalculation(s: ProgressState, inputs: LifestyleInputs, result: CarbonResult) {
  s.calculations.push({ ...result, date: new Date().toISOString() });
  s.calculations = s.calculations.slice(-120);
  s.baseline = inputs;
}

export function recordSimulation(s: ProgressState, kind: SimKind, sig: string, current: number, after: number) {
  if (Math.abs(current - after) < 1e-6) return;
  const fullSig = `${kind}:${sig}:${current.toFixed(3)}`;
  if (s.simulations.some((x) => x.sig === fullSig)) return;
  s.simulations.push({ sig: fullSig, kind, current, after, date: new Date().toISOString() });
  award(s, `sim-${fullSig}`, 25, "Ran a What-If simulation");
}

export function recordEnergyAnalysis(s: ProgressState, kwh: number, top: string) {
  s.energyAnalyses.push({ date: new Date().toISOString(), kwh, top });
  award(s, `energy-${dayKey()}`, 75, "Completed energy analysis");
}

export function markBreakdownViewed(s: ProgressState) {
  if (!s.breakdownViewed) s.breakdownViewed = new Date().toISOString();
}

/* ---------- store ---------- */
let cache: ProgressState | null = null;

function read(): ProgressState {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    const parsed = raw ? (JSON.parse(raw) as ProgressState) : null;
    cache = parsed && parsed.version === 1 ? { ...emptyProgress(), ...parsed } : emptyProgress();
  } catch {
    cache = emptyProgress();
  }
  return cache;
}

export function updateProgress(fn: (s: ProgressState) => void) {
  const next: ProgressState = structuredClone(read());
  fn(next);
  evaluate(next);
  cache = next;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — progress stays in memory for this session */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function resetProgress() {
  cache = emptyProgress();
  try {
    window.localStorage.removeItem(PROGRESS_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function dismissUnlock() {
  const s = read();
  if (!s.pendingUnlocks.length) return;
  const next = { ...s, pendingUnlocks: s.pendingUnlocks.slice(1) };
  cache = next;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROGRESS_KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
};

/** Returns null during SSR / before hydration. */
export function useProgress(): ProgressState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
