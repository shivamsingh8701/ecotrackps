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
  { level: 5, name: "Eco Strategist", min: 1400 },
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
    challengesDone: Object.keys(s.challenges).length,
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
  { id: "first-step", title: "First Step", icon: "sprout", xp: 100, description: "You completed your first EcoTrack calculation.", requirement: "Complete your first footprint calculation.", progress: (s) => P(s.calculations.length, 1) },
  { id: "energy-explorer", title: "Energy Explorer", icon: "zap", xp: 50, description: "You completed an appliance energy analysis.", requirement: "Complete the appliance energy analysis.", progress: (s) => P(s.energyAnalyses.length, 1) },
  { id: "whatif-explorer", title: "What-If Explorer", icon: "flask", xp: 75, description: "You ran 3 different What-If simulations.", requirement: "Run 3 different What-If simulations.", progress: (s) => P(s.simulations.length, 3) },
  { id: "first-reduction", title: "First Reduction Scenario", icon: "trending-down", xp: 100, description: "You created a simulated scenario with a lower estimated footprint.", requirement: "Create a What-If scenario with a lower estimate than your baseline.", progress: (s) => P(stats(s).reductionSims, 1) },
  { id: "tracker-3", title: "3-Day Tracker", icon: "flame", xp: 150, description: "You completed calculations on 3 different days.", requirement: "Complete calculations on 3 different calendar days.", progress: (s) => P(trackedDays(s).length, 3) },
];

/* ---------- daily challenge ---------- */
export type DailyChallenge = { id: string; title: string; label: string; xp: number; current: number; target: number };

const isToday = (iso: string, today: string) => dayKey(iso) === today;

/** Today's challenge — chosen from the user's actual data, rotating by date. */
export function dailyChallenge(s: ProgressState, today = dayKey()): DailyChallenge {
  const xp = 100;
  if (!s.baseline) {
    const done = s.calculations.some((c) => isToday(c.date, today)) ? 1 : 0;
    return { id: `daily-calc-${today}`, title: "Build your baseline", label: "Complete a footprint calculation today.", xp, current: done, target: 1 };
  }
  const simsToday = s.simulations.filter((x) => isToday(x.date, today));
  const options: DailyChallenge[] = [
    { id: `daily-whatif3-${today}`, title: "Compare 3 scenarios", label: "Run 3 What-If scenarios and compare the results.", xp, current: Math.min(simsToday.length, 3), target: 3 },
    { id: `daily-energy-${today}`, title: "Find your top appliance", label: "Run the appliance energy check to find your highest-consuming appliance.", xp, current: s.energyAnalyses.some((e) => isToday(e.date, today)) ? 1 : 0, target: 1 },
  ];
  if (Array.isArray(s.baseline.trips) || s.baseline.electricity > 0) {
    options.push({ id: `daily-lower-${today}`, title: "Create a lower-footprint scenario", label: "Use the What-If slider to create a scenario with a lower estimated footprint.", xp, current: simsToday.some((x) => x.after < x.current - 1e-6) ? 1 : 0, target: 1 });
  }
  const seed = today.split("-").reduce((t, n) => t + Number(n), 0);
  return options[seed % options.length] ?? options[0]!;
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
  days.slice(1).forEach((d) => award(s, `day-${d}`, 50, "Tracked a new day"));

  const daily = dailyChallenge(s);
  if (daily.current >= daily.target) completeChallenge(s, daily.id, daily.title, daily.xp);

  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id]) continue;
    const p = a.progress(s);
    if (p.current >= p.target) {
      s.achievements[a.id] = new Date().toISOString();
      award(s, `ach-${a.id}`, a.xp, a.title);
      s.pendingUnlocks.push(a.id);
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
