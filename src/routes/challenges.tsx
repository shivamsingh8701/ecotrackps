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
            <GamificationPanel progress={progress} />
            <Button className="w-fit" asChild><Link to="/" hash="calculator">Go to calculator</Link></Button>
          </div>
        )}
      </div>
    </main>
  );
}
