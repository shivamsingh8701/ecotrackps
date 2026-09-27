import { Check, Flame, Target } from "lucide-react";

import { ACHIEVEMENTS, dailyChallenge, stats, type ProgressState } from "@/lib/gamification";
import { cn } from "@/lib/utils";
import { AchievementIcon, ProfileCard, ProgressBar } from "./eco-ui";

export function GamificationPanel({ progress }: { progress: ProgressState }) {
  const daily = dailyChallenge(progress);
  const dailyDone = !!progress.challenges[daily.id];
  const streak = stats(progress).streak;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <ProfileCard progress={progress} />

      <section className="rounded-lg border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-soft sm:p-6" aria-label="Today's challenge">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
          <Target className="size-3.5" /> Today's challenge
        </p>
        <h3 className="mt-3 text-lg font-semibold">{daily.title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{daily.label}</p>
        <div className="mt-4">
          <ProgressBar value={daily.current / daily.target} label="Challenge progress" />
        </div>
        <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
          <span>Progress: {daily.current}/{daily.target}</span>
          <span className={cn("font-semibold", dailyDone ? "text-primary" : "text-foreground")}>
            {dailyDone ? <span className="inline-flex items-center gap-1"><Check className="size-3.5" /> Completed · +{daily.xp} XP</span> : `Reward: +${daily.xp} XP`}
          </span>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-soft sm:p-6" aria-label="Tracking streak">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
          <Flame className="size-3.5" /> Tracking streak
        </p>
        <p className="mt-3 text-3xl font-semibold tabular-nums">
          {streak.current} <span className="text-base font-medium text-muted-foreground">day{streak.current === 1 ? "" : "s"}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {streak.current > 0 ? `${streak.current} day tracking streak` : "Calculate today to start a streak."} · Longest {streak.longest}
        </p>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Counts consecutive calendar days you used EcoTrack — not a measure of environmental performance.
        </p>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 lg:col-span-3" aria-label="Achievements">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold">Achievements</h3>
          <p className="text-xs tabular-nums text-muted-foreground">
            {Object.keys(progress.achievements).length} / {ACHIEVEMENTS.length} unlocked
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ACHIEVEMENTS.map((a) => {
            const date = progress.achievements[a.id];
            const p = a.progress(progress);
            return (
              <div
                key={a.id}
                className={cn(
                  "rounded-md border p-4 transition-all duration-300 hover:-translate-y-0.5",
                  date ? "border-primary/25 bg-secondary/50" : "border-border bg-surface-soft/40",
                )}
              >
                <span className={cn("grid size-9 place-items-center rounded-full", date ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  <AchievementIcon icon={a.icon} locked={!date} className="size-4" />
                </span>
                <p className="mt-3 text-sm font-semibold">{a.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{date ? a.description : a.requirement}</p>
                {date ? (
                  <p className="mt-3 text-xs font-medium text-primary">Unlocked {new Date(date).toLocaleDateString()} · +{a.xp} XP</p>
                ) : (
                  <div className="mt-3">
                    <ProgressBar value={p.current / p.target} label={`${a.title} progress`} />
                    <p className="mt-1 text-xs tabular-nums text-muted-foreground">{p.current} / {p.target} · +{a.xp} XP</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
