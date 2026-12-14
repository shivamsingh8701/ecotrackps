import { Link } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import { SiteHeader } from "@/components/eco/site-header";
import { Button } from "@/components/ui/button";
import { ReportGeneratorPanel } from "@/components/eco/ReportGeneratorPanel";

export default function ReportsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-primary">
              <FileText className="size-3.5" /> EcoTrack Reporting Engine
            </p>
            <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Transparent Environmental Reports (PDF / CSV)</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/industrial">
                <ArrowLeft /> Industrial Intelligence
              </Link>
            </Button>
          </div>
        </div>
        <ReportGeneratorPanel />
      </div>
    </main>
  );
}
