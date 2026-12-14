import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Cpu, Factory, Leaf, Menu, MoreVertical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "Calculator", to: "/#calculator" },
  { label: "Dashboard", to: "/#dashboard" },
  { label: "Virtual IoT Lab", to: "/iot-lab", icon: Cpu },
  { label: "Industrial", to: "/industrial", icon: Factory },
  { label: "Challenges", to: "/challenges" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-5 sm:px-8 lg:flex lg:px-10">
        <Link to="/" className="flex min-w-0 items-center gap-2 text-lg font-semibold" aria-label="EcoTrack home">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="size-4" />
          </span>
          <span>EcoTrack</span>
        </Link>
        <nav className="ml-auto hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {LINKS.map((l) => {
            const active = l.to === pathname;
            const Icon = "icon" in l ? l.icon : undefined;
            return (
              <Link
                key={l.label}
                to={l.to}
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                  active && "font-medium text-foreground",
                )}
              >
                {Icon && <Icon className="size-3.5 text-primary" />}
                {l.label}
              </Link>
            );
          })}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label="More options">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link to="/methodology">Methodology &amp; Data Framework</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/reports">Reports (PDF / CSV)</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/calibration">Sensor Registry &amp; Calibration</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/track">GPS Travel Tracker</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button asChild>
            <Link to="/#calculator">Start calculation</Link>
          </Button>
        </nav>
        <Button
          variant="ghost"
          size="icon"
          className="min-h-11 min-w-11 lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>
      {open && (
        <nav className="border-t border-border bg-background px-5 py-4 lg:hidden" aria-label="Mobile navigation">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {LINKS.map((l) => (
              <Link key={l.label} to={l.to} onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
                {l.label}
              </Link>
            ))}
            <Link to="/methodology" onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Methodology &amp; Data Framework
            </Link>
            <Link to="/reports" onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Reports (PDF / CSV)
            </Link>
            <Link to="/calibration" onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              Sensor Registry &amp; Calibration
            </Link>
            <Link to="/track" onClick={() => setOpen(false)} className="rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
              GPS Travel Tracker
            </Link>
            <Button className="mt-3 h-11" asChild>
              <Link to="/#calculator" onClick={() => setOpen(false)}>
                Start calculation
              </Link>
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}
