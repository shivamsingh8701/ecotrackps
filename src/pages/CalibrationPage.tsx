import { Link } from "react-router-dom";
import { ArrowLeft, Wrench } from "lucide-react";
import { SiteHeader } from "@/components/eco/site-header";
import { Button } from "@/components/ui/button";
import { CalibrationMaintenanceTab } from "@/components/industrial/CalibrationMaintenanceTab";

export default function CalibrationPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <Wrench className="size-3.5" /> Sensor Registry &amp; Calibration
            </p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Calibration &amp; Maintenance Center</h1>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/industrial">
              <ArrowLeft /> Back to Industrial Intelligence
            </Link>
          </Button>
        </div>
        <CalibrationMaintenanceTab />
      </div>
    </main>
  );
}
