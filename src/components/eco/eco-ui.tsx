import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Brain,
  Flame,
  FlaskConical,
  Info,
  Leaf,
  Lock,
  Search,
  Sprout,
  Target,
  TrendingDown,
  Trophy,
  Zap,
} from "lucide-react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { levelInfo, stats, totalXp, type ProgressState } from "@/lib/gamification";
import { cn } from "@/lib/utils";

const ICONS = {
  sprout: Sprout,
  zap: Zap,
  search: Search,
  flask: FlaskConical,
  "trending-down": TrendingDown,
  flame: Flame,
  chart: BarChart3,
  target: Target,
  leaf: Leaf,
  brain: Brain,
} as const;

export function AchievementIcon({ icon, locked, className }: { icon: string; locked?: boolean; className?: string }) {
  const Icon = locked ? Lock : (ICONS[icon as keyof typeof ICONS] ?? Trophy);
  return <Icon className={className} aria-hidden="true" />;
}

export function ProgressRing({ value, size = 64, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function XpInfo() {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger className="inline-grid size-5 place-items-center rounded-full text-muted-foreground hover:text-foreground" aria-label="What are EcoPoints?">
          <Info className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent className="max-w-64 text-xs leading-5">
          EcoPoints represent your EcoTrack activity and learning progress. They are not a scientific measure of environmental impact.
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ProfileCard({ progress, compact = false }: { progress: ProgressState; compact?: boolean }) {
  const xp = totalXp(progress);
  const lvl = levelInfo(xp);
  const st = stats(progress);
  const unlocked = Object.keys(progress.achievements).length;

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6" aria-label="Your EcoTrack profile">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase text-primary">Your EcoTrack profile</p>
        {compact && (
          <Link to="/challenges" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Open challenges →
          </Link>
        )}
      </div>
      <div className="mt-4 flex items-center gap-5">
        <ProgressRing value={lvl.progress} size={76} stroke={6}>
          <span className="text-center leading-none">
            <span className="block text-[10px] font-semibold uppercase text-muted-foreground">Level</span>
            <span className="text-xl font-semibold tabular-nums">{String(lvl.level).padStart(2, "0")}</span>
          </span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{lvl.name}</p>
          <p className="mt-1 flex items-center gap-1 text-sm tabular-nums text-muted-foreground">
            {xp.toLocaleString()} {lvl.next ? `/ ${lvl.next.min.toLocaleString()}` : ""} EcoPoints <XpInfo />
          </p>
          <div className="mt-2">
            <ProgressBar value={lvl.progress} label="Progress to next level" />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {lvl.next ? `${lvl.toNext.toLocaleString()} XP to Level ${lvl.next.level}` : "Highest level reached"}
          </p>
        </div>
      </div>
      <dl className={cn("mt-5 grid gap-2 border-t border-border pt-4", compact ? "grid-cols-3" : "grid-cols-3")}>
        <Stat label="Tracking streak" value={`${st.streak.current} day${st.streak.current === 1 ? "" : "s"}`} icon={<Flame className={cn("size-3.5", st.streak.current > 0 ? "text-chart-3" : "text-muted-foreground")} />} />
        <Stat label="Achievements" value={`${unlocked}`} />
        <Stat label="Challenges" value={`${st.challengesDone}`} />
      </dl>
      <p className="mt-3 text-[11px] leading-4 text-muted-foreground">Streak = consecutive days of EcoTrack tracking, not a measure of environmental performance.</p>
    </section>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd key={value} className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums animate-in fade-in zoom-in-95 duration-500">
        {icon}
        {value}
      </dd>
    </div>
  );
}
