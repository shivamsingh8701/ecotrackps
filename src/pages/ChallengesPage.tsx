import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/eco/site-header";
import { GamificationPanel } from "@/components/eco/gamification-panel";
import { useProgress } from "@/lib/gamification";

export default function ChallengesPage() {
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
          <div className="mt-8 grid gap-5">
            <GamificationPanel progress={progress} />
            <Button className="w-fit" asChild>
              <Link to="/#calculator">Go to calculator</Link>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
