import { Methodology } from "@/components/eco/methodology";
import { DataFrameworkCenter } from "@/components/eco/DataFrameworkCenter";
import { SiteHeader } from "@/components/eco/site-header";

export default function MethodologyPage() {
  return (
    <main id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <DataFrameworkCenter />
      <Methodology />
    </main>
  );
}
