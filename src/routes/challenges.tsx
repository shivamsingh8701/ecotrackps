import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/eco/site-header";
import { AchievementIcon, ProfileCard, ProgressBar } from "@/components/eco/eco-ui";
import { ACHIEVEMENTS, dailyChallenge, useProgress, weeklyChallenges } from "@/lib/gamification";

export const Route = createFileRoute("/challenges")({
  head: () => ({
    meta: [
      { title: "EcoTrack Challenges — Achievements and streaks" },
      { name: "description", content: "Track your EcoTrack streak, challenges and achievements based on your real activity." },
      { property: "og:title", content: "EcoTrack Challenges" },
      { property: "og:description", content: "Challenges and achievements that reward tracking, learning and experimentation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChallengesPage,
});

function ChallengesPage() {
  const progress = useProgress();
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
        <p className="text-xs font-semibold uppercase text-primary">EcoTrack Challenges</p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Track. Explore. Challenge. Improve.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Progress here rewards tracking and experimenting in EcoTrack. Simulations are scenarios, not real reductions.
        </p>
        {!progress ? null : (
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            <ProfileCard progress={progress} />
            <section className="rounded-lg border border-border bg-card p-6 shadow-sm lg:col-span-2">
              <p className="text-xs font-semibold uppercase text-primary">Today's challenge</p>
              {(() => {
                const d = dailyChallenge(progress);
                return (
                  <>
                    <h2 className="mt-3 text-xl font-semibold">{d.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{d.label}</p>
                    <p className="mt-3 text-sm font-medium">{progress.challenges[d.id] ? "Complete" : "In progress"} · +{d.xp} XP</p>
                    <Button className="mt-4" asChild><Link to="/" hash="calculator">Go to calculator</Link></Button>
                  </>
                );
              })()}
              <h3 className="mt-8 font-semibold">Weekly challenges</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {weeklyChallenges(progress).map((w) => (
                  <div key={w.id} className="rounded-md border border-border p-4">
                    <p className="font-medium">{w.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{w.label}</p>
                    <div className="mt-3"><ProgressBar value={w.current / w.target} label={w.title} /></div>
                    <p className="mt-1 text-xs text-muted-foreground">{w.current} / {w.target} · +{w.xp} XP</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="lg:col-span-3">
              <h2 className="text-xl font-semibold">Achievements</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ACHIEVEMENTS.map((a) => {
                  const date = progress.achievements[a.id];
                  const p = a.progress(progress);
                  return (
                    <div key={a.id} className={`rounded-lg border border-border bg-card p-4 ${date ? "" : "opacity-70"}`}>
                      <AchievementIcon icon={a.icon} locked={!date} className="size-5 text-primary" />
                      <p className="mt-2 font-medium">{!date && a.mystery ? "Mystery achievement" : a.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{date ? a.description : a.requirement}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {date ? `Unlocked ${new Date(date).toLocaleDateString()} · +${a.xp} XP` : `${p.current} / ${p.target}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
