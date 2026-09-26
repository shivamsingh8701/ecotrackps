import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ACHIEVEMENTS, dismissUnlock, useProgress } from "@/lib/gamification";
import { AchievementIcon } from "./eco-ui";

export function AchievementUnlockDialog() {
  const progress = useProgress();
  const id = progress?.pendingUnlocks[0];
  const a = id ? ACHIEVEMENTS.find((x) => x.id === id) : undefined;

  return (
    <Dialog open={!!a} onOpenChange={(open) => !open && dismissUnlock()}>
      <DialogContent className="max-w-sm text-center">
        {a && (
          <div className="flex flex-col items-center animate-in fade-in zoom-in-95 duration-500">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <Sparkles className="size-3.5" /> Achievement unlocked
            </p>
            <span className="mt-5 grid size-16 place-items-center rounded-full border border-primary/20 bg-secondary text-primary shadow-soft">
              <AchievementIcon icon={a.icon} className="size-7" />
            </span>
            <DialogTitle className="mt-4 text-xl font-semibold">{a.title}</DialogTitle>
            <DialogDescription className="mt-2 text-sm leading-6">{a.description}</DialogDescription>
            <p className="mt-3 rounded-full bg-surface-soft px-3 py-1 text-sm font-semibold tabular-nums text-primary">+{a.xp} XP</p>
            <Button className="mt-6 w-full" onClick={dismissUnlock}>
              Continue
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
